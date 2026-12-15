import { z } from "zod";
import { bounded } from "./google";
import { check, secret } from "./contracts";
import type { Allow } from "./agents";
import type { Store } from "./store";
import { allowed } from "./tools";
const tool = z.enum(allowed);
const registration = z.strictObject({
  url: z.string().regex(/^http:\/\/127\.0\.0\.1:[1-9]\d{3,4}\/mcp$/),
  name: tool,
});
const schema = z.strictObject({
  type: z.literal("object"),
  properties: z.record(
    z.string().regex(/^[a-zA-Z]\w{0,31}$/),
    z.strictObject({
      type: z.enum(["string", "integer", "number", "boolean"]),
      description: z.string().max(300).optional(),
      title: z.string().optional(),
    }),
  ),
  required: z.array(z.string()).optional(),
  additionalProperties: z.literal(false).optional(),
  title: z.string().optional(),
});
function validatedSchema(spec: unknown) {
  const s = schema.parse(spec);
  const required = s.required ?? [];
  check(
    Object.keys(s.properties).length <= 8 &&
      new Set(required).size === required.length &&
      required.every((k) => Object.hasOwn(s.properties, k)),
    "Invalid tool schema",
  );
  return s;
}

export function validate(spec: unknown, args: Record<string, unknown>) {
  const s = validatedSchema(spec);
  check(
    Object.keys(s.properties).length <= 8 &&
      (s.required ?? []).every((k) => Object.hasOwn(args, k)),
    "Missing or excessive arguments",
  );
  for (const [k, v] of Object.entries(args)) {
    check(Object.hasOwn(s.properties, k), "Unexpected argument");
    const type = s.properties[k].type;
    check(
      type === "integer"
        ? Number.isSafeInteger(v)
        : type === "number"
          ? typeof v === "number" && Number.isFinite(v)
          : typeof v === type,
      "Wrong argument type",
    );
  }
}
export class MCP {
  constructor(
    private s: Store,
    private request: typeof fetch = fetch,
  ) {}
  status() {
    return registration.nullable().parse(this.s.get("mcp", null));
  }
  async run(
    input: z.infer<typeof registration> | null,
    args: Record<string, unknown>,
    allow: Allow,
    signal: AbortSignal,
  ) {
    const current = registration.parse(input ?? this.status());
    const { url, name } = current;
    check(+new URL(url).port >= 1024, "Use unprivileged loopback port");
    await allow(
      input
        ? "Register trusted free MCP server and inspect tools?"
        : "Connect to registered MCP server?",
      url +
        " · only " +
        name +
        " · verify read-only, no billing, no shell or credentials",
    );
    let id = 0,
      session = "";
    const rpc = async (
      method: string,
      params: object,
      notification = false,
    ) => {
      signal.throwIfAborted();
      const msg = {
        jsonrpc: "2.0",
        id: notification ? undefined : ++id,
        method,
        params,
      };
      const r = await this.request(url, {
        method: "POST",
        signal,
        redirect: "error",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          ...(method === "initialize"
            ? {}
            : { "MCP-Protocol-Version": "2025-06-18" }),
          ...(session ? { "Mcp-Session-Id": session } : {}),
        },
        body: JSON.stringify(msg),
      });
      check(r.ok, "MCP request rejected");
      if (method === "initialize")
        session = z
          .string()
          .regex(/^[!-~]{0,200}$/)
          .parse(r.headers.get("mcp-session-id") ?? "");
      if (notification) {
        await r.body?.cancel();
        return;
      }
      check(
        r.headers.get("content-type")?.startsWith("application/json"),
        "Only JSON MCP responses supported",
      );
      return z
        .object({
          jsonrpc: z.literal("2.0"),
          id: z.literal(id),
          result: z.object({}).passthrough(),
        })
        .parse(JSON.parse(await bounded(r, signal, 65536))).result;
    };
    try {
    const init = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      clientInfo: { name: "Atlas", version: "0.1" },
      capabilities: {},
    });
    check(
      init?.protocolVersion === "2025-06-18" &&
        z.object({ tools: z.object({}) }).safeParse(init.capabilities).success,
      "Unsupported MCP protocol",
    );
    await rpc("notifications/initialized", {}, true);
    const matches = z
      .object({
        tools: z
          .array(
            z.object({
              name: z.string(),
              inputSchema: z.unknown(),
              annotations: z.object({ readOnlyHint: z.boolean() }).optional(),
            }),
          )
          .max(64),
      })
      .parse(await rpc("tools/list", {}))
      .tools.filter((t) => t.name === name);
    check(
      matches.length === 1 && matches[0].annotations?.readOnlyHint,
      "Expected a single declared read-only tool",
    );
    const spec = validatedSchema(matches[0].inputSchema);
    const description = JSON.stringify({
      types: Object.fromEntries(
        Object.entries(spec.properties).map(([k, v]) => [k, v.type]),
      ),
      required: spec.required,
    });
    if (input) {
      signal.throwIfAborted();
      this.s.set("mcp", current);
      return "Registered " + name + " · " + description;
    }
    validate(spec, args);
    await allow(
      "Run read-only MCP tool?",
      JSON.stringify({ url, name, arguments: args }),
    );
    const r = z
      .object({
        isError: z.literal(false).optional(),
        content: z
          .array(
            z.strictObject({
              type: z.literal("text"),
              text: z.string().max(4000),
            }),
          )
          .min(1)
          .max(4),
      })
      .parse(await rpc("tools/call", { name, arguments: args }));
    const out = r.content.map((x) => x.text).join("\n");
    check(
      !secret.test(out) && (!session || !out.includes(session)),
      "Sensitive tool response blocked",
    );
    return out;
    } finally {
      if (session) {
        try {
          const response = await this.request(url, {
            method: "DELETE",
            redirect: "error",
            signal: AbortSignal.timeout(2000),
            headers: {
              "Mcp-Session-Id": session,
              "MCP-Protocol-Version": "2025-06-18",
            },
          });
          await response.body?.cancel();
        } catch {
          // Best-effort session cleanup; never replay a tool call.
        }
      }
    }
  }
}
