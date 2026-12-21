import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  symlinkSync,
  readFileSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { Store, migrate, migrations } from "../src/store";
import { snapshot, restore, portable } from "../src/backup";
import { Work } from "../src/work";
import { links } from "../src/reports";
import { Google } from "../src/google";
import { crop } from "../src/region";
import { command } from "../src/contracts";
import { LocalVoice } from "../src/localVoice";
const signal = new AbortController().signal,
  yes = async () => {};
function fixture() {
  const s = new Store(":memory:");
  s.run("INSERT INTO chats(title,updated) VALUES('Saved',1)");
  s.run(
    "INSERT INTO messages(chat,role,content,status,created) VALUES(1,'assistant','hello','Streaming',1)",
  );
  s.run(
    "INSERT INTO memories(kind,body,source,chat,created,updated) VALUES('Summary','hello','Chat #1',1,1,1)",
  );
  s.run(
    "INSERT INTO schedules(topic,goal,url,days,next) VALUES('Mail','query','',1,1)",
  );
  s.run(
    "INSERT INTO runs(agent,goal,started,status,progress) VALUES('Email','query',1,'Running','Starting')",
  );
  s.run(
    "INSERT INTO keys VALUES('google',?),('provider',?)",
    Buffer.from("opaque-first"),
    Buffer.from("opaque-second"),
  );
  s.set("mcp", { session: "not-portable" });
  s.set("profile", { ...s.prefs, name: "Profile", personalize: true });
  return s;
}
test("portable content round trip excludes keys and sessions, interrupts active records and pauses schedules", async () => {
  const a = fixture(),
    b = new Store(":memory:");
  const data = snapshot(a);
  assert.doesNotMatch(data.toString(), /opaque|not-portable/);
  b.set("config", { ...b.config, verified: true });
  b.run("INSERT INTO usage(status) VALUES('local')");
  b.run(
    "INSERT INTO keys VALUES('google',?),('provider',?)",
    Buffer.from("destination-google"),
    Buffer.from("destination-provider"),
  );
  b.set("googlePermissions", ["mail"]);
  b.set("mcp", { url: "http://127.0.0.1:8765/mcp", name: "add" });
  const keysBefore = b.rows("SELECT * FROM keys ORDER BY k");
  const configBefore = b.config;
  await restore(b, data, yes, signal);
  assert.equal(b.messages(1)[0].status, "Interrupted");
  assert.equal(b.prefs.name, "Profile");
  assert.equal(b.prefs.personalize, false);
  assert.equal(b.config.verified, false);
  assert.deepEqual(
    b.rows("SELECT * FROM keys ORDER BY k"),
    keysBefore,
  );
  assert.deepEqual(b.config, { ...configBefore, verified: false });
  assert.deepEqual(b.get("googlePermissions", []), ["mail"]);
  assert.deepEqual(b.get("mcp", null), {
    url: "http://127.0.0.1:8765/mcp",
    name: "add",
  });
  assert.equal(b.rows("SELECT * FROM usage").length, 1);
  const board = new Work(b, async () => false).list("", 0);
  assert.equal(board.schedules[0].paused, 1);
  assert.equal(board.runs[0].status, "Interrupted");
  a.db.close();
  b.db.close();
});
test("checksum, incompatible version, stale confirmation and insertion failure preserve original", async () => {
  const s = fixture(),
    data = snapshot(s);
  s.run("UPDATE chats SET title='Original'");
  const broken = Buffer.from(data);
  broken[broken.length - 3] ^= 1;
  for (const b of [
    broken,
    Buffer.from(data.toString().replace("Atlas-1", "Atlas-9")),
    Buffer.alloc(16777217),
  ]) {
    await assert.rejects(
      restore(s, b, async () => assert.fail("premature approval"), signal),
    );
  }
  const ctl = new AbortController();
  await assert.rejects(restore(s, data, async () => ctl.abort(), ctl.signal));
  s.db.exec(
    "CREATE TRIGGER reject_insert BEFORE INSERT ON messages BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  await assert.rejects(restore(s, data, yes, signal), /test/);
  assert.equal(
    s.db.prepare("SELECT title FROM chats").get()?.title,
    "Original",
  );
  assert.equal(s.messages(1).length, 1);
  s.db.close();
});
test("atomic publication, path restrictions, interrupted write and secret rejection", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/release-");
  t.after(() => rmSync(dir, { recursive: true }));
  const s = fixture(),
    path = dir + "/data.atlas";
  await portable(s, path, "backup", yes, signal);
  assert.equal(statSync(path).mode & 511, 384);
  const before = readFileSync(path);
  await assert.rejects(portable(s, path, "backup", yes, signal));
  assert.deepEqual(readFileSync(path), before);
  symlinkSync(path, dir + "/alias.atlas");
  symlinkSync(dir, dir + "/sub");
  for (const f of [
    dir + "/alias.atlas",
    dir + "/sub/data.atlas",
    dir + "/../bad.atlas",
  ])
    await assert.rejects(portable(s, f, "restore", yes, signal));
  const ctl = new AbortController();
  await assert.rejects(
    portable(
      s,
      dir + "/abort.atlas",
      "backup",
      async () => ctl.abort(),
      ctl.signal,
    ),
  );
  assert.throws(() => statSync(dir + "/abort.atlas"));
  await portable(s, path, "restore", yes, signal);
  s.run("UPDATE messages SET content='password=blocked'");
  assert.throws(() => snapshot(s));
  s.db.close();
});
test("each earlier SQLite version upgrades without losing chats", () => {
  for (let i = 1; i < migrations.length; i++) {
    const db = new DatabaseSync(":memory:");
    migrate(db, migrations.slice(0, i));
    db.exec("INSERT INTO chats(title) VALUES('existing')");
    migrate(db);
    assert.equal(
      db.prepare("SELECT title FROM chats").get()?.title,
      "existing",
    );
    db.close();
  }
});
test("multiple approved sources keep provenance through edit, export, restore and deletion", async () => {
  const s = new Store(":memory:"),
    w = new Work(s, async () => true);
  let n = 0;
  w.fetchPage = async (url) => ({
    url,
    at: new Date(1).toISOString(),
    text: "Remote vacancy " + ++n,
  });
  const request = {
    kind: "report",
    topic: "Remote jobs",
    title: "vacancy",
    urls: ["https://example.org/a", "https://example.org/b"],
  } as const;
  await w.execute({ ...request, urls: [...request.urls] });
  await w.execute({
    kind: "annotate",
    id: 1,
    title: "Jobs",
    notes: "follow up",
  });
  const saved = w.list("follow up", 0).findings[0];
  assert.equal(JSON.parse(saved.sources).length, 2);
  w.files = async (text) => text!;
  assert.match(
    String(await w.execute({ kind: "exportReport", id: 1 })),
    /Remote vacancy 2/,
  );
  const data = snapshot(s);
  await w.execute({ kind: "deleteReport", id: 1 });
  assert.equal(w.list("", 0).findings.length, 0);
  await restore(s, data, yes, signal);
  assert.equal(w.list("", 0).findings[0].sources, saved.sources);
  w.approve = async () => false;
  await assert.rejects(w.execute({ ...request, urls: [...request.urls] }));
  assert.equal(n, 2);
  assert.throws(() =>
    links(JSON.stringify(["q", [], [], ["https://example.org"]]), "en"),
  );
  assert.match(
    links(
      JSON.stringify(["q", [], [], ["https://so.wikipedia.org/wiki/Tijaabo"]]),
      "so",
    ),
    /Tijaabo/,
  );
  s.db.close();
});
test("verified Google identity, account switching, permission isolation and explicit revocation", async () => {
  const s = new Store(":memory:");
  let scope = "",
    identity = "one@example.org",
    revoked = false;
  const g = new Google(
    s,
    {
      available: () => true,
      encryptString: (v) => Buffer.from(v),
      decryptString: (v) => v.toString(),
    },
    async (url) => {
      if (String(url).endsWith("userinfo"))
        return Response.json({ email: identity, verified_email: true });
      if (String(url).endsWith("revoke")) {
        revoked = true;
        return new Response(null);
      }
      return Response.json({
        scope,
        refresh_token: "mock-refresh",
        access_token: "mock-access",
        expires_in: 3600,
      });
    },
  );
  const connect = () =>
    g.connect(
      {
        client_id: "mock.apps.googleusercontent.com",
        client_secret: "mock-only",
      },
      ["identity", "mail"],
      signal,
      async (_, value) => {
        scope = value;
        return { code: "mock" };
      },
    );
  await connect();
  assert.match(g.status(), /one@example.org/);
  s.run("INSERT INTO schedules(topic) VALUES('Mail')");
  identity = "two@example.org";
  await connect();
  assert.match(g.status(), /two@example.org/);
  assert.equal(s.db.prepare("SELECT paused FROM schedules").get()?.paused, 1);
  await assert.rejects(
    g.call({ operation: "delete", id: "abc" }, signal),
    /permission/,
  );
  const w = new Work(s, async () => false, g);
  await assert.rejects(w.execute({ kind: "revoke" }));
  assert.equal(revoked, false);
  w.approve = async () => true;
  await w.execute({ kind: "revoke" });
  assert.ok(revoked);
  assert.equal(g.status(), "Disconnected");
  s.db.close();
});
test("capture bounds, voice availability and forged file or consent arguments", async () => {
  assert.deepEqual(crop({ width: 101, height: 60 }, "Right half"), {
    x: 50,
    y: 0,
    width: 51,
    height: 60,
  });
  const v = new LocalVoice(
    { voices: ["en"], vosk: false, tkinter: false },
    ".",
  );
  assert.equal(v.status("Somali").synthesis, false);
  await assert.rejects(v.recognize(new Uint8Array(1000), "Somali"));
  for (const action of [
    { kind: "restore", path: "bad" },
    { kind: "backup", approve: true },
    {
      kind: "agent",
      agent: "Computer Assistance",
      region: "other",
      ai: false,
      url: "",
      goal: "test",
    },
  ])
    assert.equal(command.safeParse({ op: "work", action }).success, false);
});
test("discovery is explicit, rate limited and restricted to the selected edition", async () => {
  const s = new Store(":memory:"),
    w = new Work(s, async () => true);
  let calls = 0;
  w.fetchPage = async (url, _signal, _dns, _request, contact) => {
    calls++;
    assert.equal(contact, "operator@example.org");
    assert.equal(new URL(url).hostname, "so.wikipedia.org");
    return {
      url,
      at: "fixture",
      text: JSON.stringify([
        "q",
        [],
        [],
        ["https://so.wikipedia.org/wiki/Tijaabo"],
      ]),
    };
  };
  const action = {
    kind: "lookup",
    contact: "operator@example.org",
    language: "so",
    query: "q",
  } as const;
  assert.match(String(await w.execute(action)), /Tijaabo/);
  await assert.rejects(w.execute(action), /Wait/);
  assert.equal(calls, 1);
  s.db.close();
});
