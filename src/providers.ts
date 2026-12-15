import { check, Notice, secret, type Config } from "./contracts";
import { z } from "zod";
const cloud: Partial<Record<Config["provider"], string>> = {
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  Groq: "https://api.groq.com/openai/v1",
  OpenRouter: "https://openrouter.ai/api/v1",
};
export const remote = (c: Config) => !!cloud[c.provider];
export function base(c: Config) {
  const fixed = cloud[c.provider];
  if (fixed) {
    check(!c.url, "Cloud URL is fixed");
    return fixed;
  }
  check(
    /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}(?:\/v1)?$/.test(c.url) &&
      Number(c.url.split(":")[2].split("/")[0]) <= 65535,
    "Use http://127.0.0.1:PORT with optional /v1",
  );
  check(
    c.provider !== "Ollama" || !c.url.endsWith("/v1"),
    "Use the Ollama server root",
  );
  return c.url;
}
// Cloud allowlist sources and manual recheck procedure in docs/BATCH-01-RUNBOOK.md.
const modelId = /^[\w][\w./:-]{0,127}$/;
export function policy(c: Config) {
  base(c);
  check(c.verified, "Verify free-only routing in Settings");
  check(modelId.test(c.model) && !secret.test(c.model), "Set a valid model ID");
  const m = c.model;
  check(
    c.provider === "Gemini"
      ? m === "gemini-3.1-flash-lite"
      : c.provider === "Groq"
        ? m === "openai/gpt-oss-20b"
        : c.provider === "OpenRouter"
          ? /^[\w.-]+\/[\w.-]+:free$/.test(m)
          : !/cloud|:online/i.test(m),
    "Pricing unknown or paid route blocked",
  );
}
export type Turn = { role: string; content: string };
export interface Adapter {
  discover(signal: AbortSignal): Promise<string[]>;
  stream(
    messages: Turn[],
    signal: AbortSignal,
    emit: (s: string) => void,
  ): Promise<number | null>;
}
export class Limited extends Notice {
  constructor(public until: number) {
    super("Rate limited");
  }
}
const frame = z.object({
  error: z.unknown().optional(),
  message: z.object({ content: z.string() }).optional(),
  done: z.boolean().optional(),
  eval_count: z.int().nonnegative().optional(),
  prompt_eval_count: z.int().nonnegative().optional(),
  choices: z
    .array(
      z.object({
        delta: z.object({ content: z.string().nullish() }).optional(),
        finish_reason: z.string().nullish(),
      }),
    )
    .optional(),
  usage: z.object({ total_tokens: z.int().nonnegative().optional() }).nullish(),
});
async function* chunks(response: Response) {
  check(response.body, "Empty response");
  let size = 0;
  const decoder = new TextDecoder();
  for await (const part of response.body) {
    size += part.length;
    check(size <= 2097152, "Provider response too large");
    yield decoder.decode(part, { stream: true });
  }
  yield decoder.decode();
}
export function adapter(
  c: Config,
  key: string,
  transport: typeof fetch = fetch,
): Adapter {
  const ollama = c.provider === "Ollama";
  const url = base(c);
  check(!remote(c) || key, "Store an API key first");
  async function request(path: string, signal: AbortSignal, body?: unknown) {
    const res = await transport(url + path, {
      signal,
      redirect: "error",
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: "Bearer " + key } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      await res.body?.cancel();
      const retry = res.headers.get("retry-after");
      if (res.status === 429 || retry) {
        const until =
          retry && /^\d+$/.test(retry)
            ? Date.now() + Number(retry) * 1000
            : Date.parse(retry || "");
        throw new Limited(
          Math.min(8640000000000000, Math.max(Date.now() + 60000, until || 0)),
        );
      }
      throw new Notice("Provider HTTP " + res.status);
    }
    return res;
  }
  return {
    async discover(signal) {
      let json = "";
      for await (const chunk of chunks(
        await request(ollama ? "/api/tags" : "/models", signal),
      ))
        json += chunk;
      const data = JSON.parse(json);
      return z
        .array(z.record(z.string(), z.unknown()))
        .parse(ollama ? data.models : data.data)
        .map((x) => (ollama ? x.name : x.id))
        .filter(
          (m): m is string =>
            typeof m === "string" &&
            modelId.test(m) &&
            !secret.test(m) &&
            (!key || !m.includes(key)),
        )
        .map((m) => (c.provider === "Gemini" ? m.replace(/^models\//, "") : m))
        .slice(0, 500);
    },
    async stream(messages, signal, emit) {
      policy(c);
      const response = await request(
        ollama ? "/api/chat" : "/chat/completions",
        signal,
        {
          messages,
          model: c.model,
          stream: true,
          ...(ollama
            ? {
                options: { num_predict: 1024, num_ctx: 4096 },
                keep_alive: "2m",
              }
            : { max_tokens: 1024, stream_options: { include_usage: true } }),
          ...(c.provider === "OpenRouter"
            ? {
                provider: {
                  allow_fallbacks: false,
                  max_price: { prompt: 0, completion: 0 },
                },
              }
            : {}),
        },
      );
      let buffer = "",
        tokens: number | null = null,
        finished = false;
      function line(raw: string) {
        let s = raw.trim();
        if (!s || (!ollama && !s.startsWith("data:"))) return;
        if (!ollama) s = s.slice(5).trim();
        if (s === "[DONE]") {
          finished = true;
          return;
        }
        const f = frame.parse(JSON.parse(s));
        check(!f.error, "Provider stream error");
        const text = ollama
          ? f.message?.content
          : f.choices?.[0]?.delta?.content;
        if (text) emit(text);
        if (ollama && f.done) {
          finished = true;
          if (f.eval_count != null)
            tokens = f.eval_count + (f.prompt_eval_count || 0);
        }
        if (!ollama && f.usage?.total_tokens != null)
          tokens = f.usage.total_tokens;
      }
      for await (const part of chunks(response)) {
        signal.throwIfAborted();
        const lines = (buffer + part).split("\n");
        buffer = lines.pop()!;
        for (const item of lines) line(item);
      }
      line(buffer);
      check(finished, "Incomplete stream");
      return tokens;
    },
  };
}
