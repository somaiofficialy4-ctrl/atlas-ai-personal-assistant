import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { command, type Config } from "../src/contracts";
import { Store, migrate, migrations } from "../src/store";
import { Service } from "../src/service";
import { adapter, base, policy, type Turn } from "../src/providers";
const query = {
  id: null,
  page: 0,
  older: 0,
  search: "",
  memoryPage: 0,
  archive: false,
};
const vault = {
  available: () => false,
  encryptString: () => Buffer.alloc(0),
  decryptString: () => "",
};
const local: Config = {
  provider: "Local",
  url: "http://127.0.0.1:8080/v1",
  verified: true,
  model: "fixture",
  limit: 20,
};
const signal = new AbortController().signal;
const send = {
  op: "send",
  id: 1,
  text: "sample prompt",
  consent: true,
  retry: false,
} as const;
function fixture(
  transport: typeof fetch = async () =>
    new Response(
      'data: {"choices":[{"delta":{"content":"Reply"}}]}\ndata: [DONE]\n',
    ),
) {
  const s = new Store(":memory:");
  s.set("config", local);
  s.run("INSERT INTO chats(title) VALUES('New chat')");
  return new Service(s, vault, (c, k) => adapter(c, k, transport));
}
test("fresh migration, repeat, rollback, reject downgrade", () => {
  const db = new DatabaseSync(":memory:");
  migrate(db);
  migrate(db);
  assert.throws(() =>
    migrate(db, [...migrations, "CREATE TABLE partial(k); INVALID SQL"]),
  );
  assert.throws(() => db.prepare("SELECT * FROM partial"));
  assert.equal(
    db.prepare("PRAGMA user_version").get()?.user_version,
    migrations.length,
  );
  assert.throws(() => migrate(db, []));
  db.close();
});
test("persistent conversation, profile, memory and interrupted state recovery", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.sqlite");
  let s = new Store(path);
  const core = new Service(s, vault);
  assert.equal(await core.execute({ op: "create" }), 1);
  await core.execute({
    op: "profile",
    value: { ...s.prefs, language: "Somali" },
  });
  await core.execute({
    op: "remember",
    kind: "Project",
    body: "house plans",
    approved: true,
    id: null,
  });
  s.run(
    "INSERT INTO messages(chat,content,status) VALUES(1,'partial','Streaming')",
  );
  s.run("INSERT INTO usage(status) VALUES('Streaming')");
  s.db.close();
  s = new Store(path);
  assert.equal(s.messages(1)[0].status, "Interrupted");
  assert.equal(s.snapshot(query).usage[0].status, "Interrupted");
  assert.equal(s.relevant("House", 1)[0].body, "house plans");
  assert.equal(s.prefs.language, "Somali");
  s.db.close();
});
test("search body, literal SQL title, archive, summary cascade, profile opt-in", async () => {
  let turns: Turn[] = [];
  const core = fixture(async (_, options) => {
    turns = JSON.parse(String(options?.body)).messages;
    return new Response(
      'data: {"choices":[{"delta":{"content":"Yes"}}]}\ndata: [DONE]',
    );
  });
  const s = core.store;
  await core.execute({
    op: "remember",
    kind: "Fact",
    body: "sample memory",
    approved: true,
    id: null,
  });
  assert.equal(s.relevant("unrelated", 1).length, 0);
  await core.execute(send);
  assert.doesNotMatch(turns[0].content, /memory/);
  await core.execute({
    op: "profile",
    value: { ...s.prefs, personalize: true },
  });
  s.run("UPDATE usage SET started=0");
  await core.execute({ ...send, retry: true });
  assert.match(turns[0].content, /sample memory/);
  assert.equal(s.messages(1).length, 2);
  await core.execute({ op: "summarize", id: 1, confirm: true });
  assert.equal(s.relevant("other", 1)[0].source, "Chat #1");
  await core.execute({ op: "rename", id: 1, title: "';DROP TABLE chats;--" });
  assert.equal(s.snapshot({ ...query, search: "prompt" }).chats.length, 1);
  await core.execute({ op: "archive", id: 1, confirm: true });
  assert.equal(s.snapshot(query).chats.length, 0);
  await core.execute({ op: "delete", id: 1, confirm: true });
  assert.equal(s.messages(1).length, 0);
  assert.equal(s.snapshot(query).memories.length, 1);
  await core.execute({ op: "forget", id: 1, confirm: true });
  assert.equal(s.relevant("sample", 1).length, 0);
});
test("fail closed storage, opaque key scope and snapshot", async () => {
  const core = fixture();
  assert.throws(() => core.key("synthetic-key"));
  core.vault = {
    available: () => true,
    encryptString: () => Buffer.from("cipher"),
    decryptString: (b) => {
      assert.equal(String(b), "cipher");
      return "synthetic-key";
    },
  };
  core.key("synthetic-key");
  assert.equal(core.key(), "synthetic-key");
  assert.doesNotMatch(
    JSON.stringify(core.store.snapshot(query)),
    /synthetic-key|cipher/,
  );
  await core.execute({
    op: "configure",
    value: { ...local, url: "http://127.0.0.1:8000" },
  });
  assert.equal(core.key(), "");
  await core.execute({ op: "configure", value: local });
  await core.execute({ op: "eraseKey" });
  assert.equal(core.key(), "");
});
test("IPC rejects unknown operations, extra fields, consent bypass, invalid voice data", () => {
  for (const a of [
    { op: "exec" },
    { op: "create", cmd: "x" },
    { ...send, consent: false },
    { ...send, id: -1 },
    { op: "delete", id: 1 },
    { op: "listen", audio: "audio" },
    { op: "listen", audio: new Uint8Array(1001) },
    { op: "listen", audio: new Uint8Array(1920002) },
    { op: "speak", text: "x".repeat(1501) },
  ])
    assert.equal(command.safeParse(a).success, false);
  assert.ok(
    command.safeParse({ op: "listen", audio: new Uint8Array(1000) }).success,
  );
});
test("loopback URL boundaries and free policy", () => {
  for (const url of [
    "https://example.com",
    "http://localhost:80",
    "http://127.0.0.1:99999",
    "http://127.0.0.1:80@evil",
    "http://127.0.0.1:80/v1?x",
    "http://127.0.0.1:80/../",
  ])
    assert.throws(() => base({ ...local, url }));
  for (const provider of ["Gemini", "Groq", "OpenRouter"] as const)
    assert.throws(() => policy({ ...local, provider, url: "" }));
  assert.throws(() => policy({ ...local, verified: false }));
  assert.throws(() => policy({ ...local, model: "model:cloud" }));
  assert.throws(() => adapter({ ...local, provider: "Gemini", url: "" }, ""));
});
for (const [provider, model] of Object.entries({
  Gemini: "gemini-3.1-flash-lite",
  Groq: "openai/gpt-oss-20b",
  OpenRouter: "vendor/model:free",
  Local: "fixture",
  LiteLLM: "fixture",
  Ollama: "fixture",
})) {
  test(
    provider + " discovery, fragmented UTF-8 streaming and usage",
    async () => {
      const ollama = provider === "Ollama";
      const c = {
        ...local,
        provider: provider as Config["provider"],
        model,
        url: ollama
          ? "http://127.0.0.1:11434"
          : ["Local", "LiteLLM"].includes(provider)
            ? local.url
            : "",
      };
      const client = adapter(c, "synthetic", async (url, options) => {
        assert.equal(options?.redirect, "error");
        if (options?.method === "GET")
          return Response.json(
            ollama ? { models: [{ name: model }] } : { data: [{ id: model }] },
          );
        assert.equal(JSON.parse(String(options?.body)).model, model);
        assert.ok(
          String(url).endsWith(ollama ? "/api/chat" : "/chat/completions"),
        );
        const body = ollama
          ? '{"message":{"content":"é"},"done":true,"eval_count":3}\n'
          : ': ping\r\ndata: {"choices":[{"delta":{"content":"é"}}],"usage":{"total_tokens":3}}\r\ndata: [DONE]';
        return new Response(
          new ReadableStream({
            start(controller) {
              for (const n of Buffer.from(body))
                controller.enqueue(Uint8Array.of(n));
              controller.close();
            },
          }),
        );
      });
      assert.deepEqual(await client.discover(signal), [model]);
      let output = "";
      assert.equal(await client.stream([], signal, (s) => (output += s)), 3);
      assert.equal(output, "é");
    },
  );
}
test("no implicit retries or leaked HTTP errors; retry-after persists", async () => {
  let calls = 0;
  const core = fixture(async () => {
    calls++;
    return new Response("sensitive", {
      status: 429,
      headers: { "Retry-After": "120" },
    });
  });
  await assert.rejects(core.execute(send), /Rate limited/);
  assert.ok(core.store.snapshot(query).usage[0].cool > Date.now() + 110000);
  await assert.rejects(core.execute(send), /cooldown/);
  assert.equal(calls, 1);
  assert.doesNotMatch(JSON.stringify(core.store.snapshot(query)), /sensitive/);
});
test("manual stop aborts request, blocks concurrency and records outcome", async () => {
  const core = fixture(
    async (_, opts) =>
      new Promise((_, reject) =>
        opts?.signal?.addEventListener("abort", () => reject(Error("private"))),
      ),
  );
  const pending = core.execute(send);
  await assert.rejects(core.execute(send), /active/);
  await core.execute({ op: "stop" });
  await assert.rejects(pending, /Stopped/);
  assert.equal(core.store.messages(1)[1].status, "Stopped");
  assert.equal(core.active, undefined);
});
test("reject secret prompt, redact streamed secrets and enforce rolling budget", async () => {
  const core = fixture(
    async () =>
      new Response(
        'data: {"choices":[{"delta":{"content":"password=private"}}]}\ndata: [DONE]',
      ),
  );
  await assert.rejects(
    core.execute({ ...send, text: "password=example" }),
    /secret/,
  );
  await assert.rejects(core.execute(send), /Sensitive/);
  assert.equal(core.store.messages(1)[1].content, "[redacted]");
  core.store.set("config", { ...local, limit: 1 });
  core.store.run("UPDATE usage SET started=?", Date.now() - 5000);
  await assert.rejects(core.execute(send), /limit/);
});
test("truncated stream and malformed JSON are recoverable", async () => {
  for (const data of ["data: {}", "data: private"]) {
    const core = fixture(async () => new Response(data));
    await assert.rejects(
      core.execute(send),
      /Incomplete stream|response error/,
    );
    assert.equal(core.active, undefined);
    assert.doesNotMatch(JSON.stringify(core.store.snapshot(query)), /private/);
  }
});
test("bounded recent context, bounded output and throttled streaming", async () => {
  const core = fixture();
  for (let i = 0; i < 40; i++)
    core.store.run(
      "INSERT INTO messages(chat,role,content,status) VALUES(1,'user',?,'Complete')",
      String(i).padEnd(1000, "x"),
    );
  assert.equal(core.store.messages(1).length, 30);
  assert.equal(core.store.messages(1, 30).length, 10);
  const seen: string[] = [];
  let history = 0;
  const service = new Service(core.store, vault, () => ({
    discover: async () => [],
    stream: async (turns, _, emit) => {
      history = turns.slice(1, -1).reduce((n, m) => n + m.content.length, 0);
      emit("first fragment for visible streaming");
      emit("x".repeat(16000));
      return null;
    },
  }));
  await assert.rejects(
    service.execute(send, (value) => seen.push(value)),
    /Output limit/,
  );
  assert.ok(seen.some((x) => x.startsWith("first")));
  assert.equal(history, 6000);
  assert.ok(core.store.messages(1).at(-1)!.content.length < 16000);
});
test("unverified configuration, paid cloud models and unknown pricing never call transport", async () => {
  const core = fixture(async () => {
    throw Error("unexpected network");
  });
  for (const c of [
    { ...local, verified: false },
    {
      ...local,
      provider: "OpenRouter" as const,
      url: "",
      model: "vendor/model",
    },
  ]) {
    await core.execute({ op: "configure", value: c });
    await assert.rejects(core.execute(send), /Verify free|Pricing unknown/);
  }
  assert.equal(core.store.snapshot(query).usage.length, 0);
});
test("linked summaries stay local to the correct chat and edits retain provenance", async () => {
  const core = fixture();
  await core.execute(send);
  await core.execute({ op: "summarize", id: 1, confirm: true });
  await core.execute({
    op: "remember",
    id: 1,
    body: "new summary",
    kind: "Summary",
    approved: true,
  });
  assert.equal(core.store.relevant("summary", 2).length, 0);
  assert.equal(core.store.relevant("summary", 1)[0].source, "Chat #1");
});
test("voice adapters fail closed without dependencies", async () => {
  const { LocalVoice } = await import("../src/localVoice");
  const v = new LocalVoice(
    { voices: ["en"], vosk: false, tkinter: false },
    "/nonexistent",
  );
  assert.equal(v.status("Somali").synthesis, false);
  assert.equal(v.status("English").synthesis, true);
  await assert.rejects(v.synthesize("test", "Somali"), /unavailable/);
  await assert.rejects(
    v.recognize(new Uint8Array(16000), "English"),
    /missing/,
  );
});
test("discovery and generation share request limits", async () => {
  const core = fixture(async () =>
    Response.json({ data: [{ id: "fixture" }] }),
  );
  assert.deepEqual(await core.execute({ op: "discover" }), ["fixture"]);
  await assert.rejects(core.execute(send), /cooldown/);
  assert.equal(core.store.snapshot(query).usage[0].model, "(discovery)");
});

test("retry preserves original response on failure or cancellation", async () => {
  let mode = "success";
  const core = fixture(async (_, opts) => {
    if (mode === "failure") return new Response("failure", { status: 500 });

    if (mode === "cancel")
      return new Promise<Response>((_, reject) => {
        opts?.signal?.addEventListener("abort", () => reject(Error("aborted")));
      });

    return new Response(
      'data: {"choices":[{"delta":{"content":"Original reply"}}]}\ndata: [DONE]\n',
    );
  });

  await core.execute(send);
  const original = core.store.messages(1);

  mode = "failure";
  core.store.run("UPDATE usage SET started=0");
  await assert.rejects(core.execute({ ...send, retry: true }));
  assert.deepEqual(core.store.messages(1), original);

  mode = "cancel";
  core.store.run("UPDATE usage SET started=0");
  const pending = core.execute({ ...send, retry: true });
  await core.execute({ op: "stop" });
  await assert.rejects(pending, /Stopped/);
  assert.deepEqual(core.store.messages(1), original);
});

test("successful retry replaces response without duplicates", async () => {
  let calls = 0;
  const core = fixture(async () => {
    calls++;
    return new Response(
      "data: " +
        JSON.stringify({
          choices: [{ delta: { content: "Reply " + calls } }],
        }) +
        "\ndata: [DONE]\n",
    );
  });

  await core.execute(send);
  const original = core.store.messages(1);
  core.store.run("UPDATE usage SET started=0");

  await core.execute({ ...send, retry: true });

  const messages = core.store.messages(1);
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0], original[0]);
  assert.equal(messages[1].id, original[1].id);
  assert.equal(messages[1].content, "Reply 2");
  assert.equal(messages[1].status, "Complete");
});

test("unverified discovery never calls transport", async () => {
  let calls = 0;
  const core = fixture(async () => {
    calls++;
    return Response.json({ data: [] });
  });

  await core.execute({
    op: "configure",
    value: { ...local, verified: false },
  });

  await assert.rejects(
    core.execute({ op: "discover" }),
    /Verify free-only route/,
  );

  assert.equal(calls, 0);
  assert.equal(core.store.snapshot(query).usage.length, 0);
});
test("crash snapshot during retry contains only the original exchange", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "retry-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const core = fixture();
  await core.execute(send);
  const original = core.store.messages(1);
  core.store.run("UPDATE usage SET started=0");
  const pending = core.execute({ ...send, retry: true });
  const path = join(dir, "snapshot.sqlite");
  core.store.run("VACUUM INTO ?", path);
  await pending;
  const reopened = new Store(path);
  assert.deepEqual(reopened.messages(1), original);
  assert.equal(reopened.snapshot(query).usage[0].status, "Interrupted");
  reopened.db.close();
  core.store.db.close();
});
