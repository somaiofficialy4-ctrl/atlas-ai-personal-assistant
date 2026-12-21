import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { open, link, unlink } from "node:fs/promises";
import { z } from "zod";
import { Store, transaction, migrations } from "./store";
import { check, profile, secret, Notice } from "./contracts";
import { line, schedule } from "./actions";
import { provenance } from "./reports";
import { publicURL } from "./research";
import type { Allow } from "./agents";
const limit = 16 * 1024 * 1024;
const id = z.int().positive().max(9007199254740000),
  time = z.int().nonnegative().max(8640000000000000),
  flag = z.union([z.literal(0), z.literal(1)]);
const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !s.includes("\0") && !secret.test(s));
const tables = {
  chats: z.strictObject({
    id,
    title: text(100),
    archived: flag,
    updated: time,
  }),
  messages: z.strictObject({
    id,
    chat: id,
    role: z.enum(["user", "assistant"]),
    content: text(16000),
    status: text(200),
    created: time,
  }),
  memories: z.strictObject({
    id,
    kind: z.enum(["Project", "Summary", "Fact", "Preference"]),
    body: text(800),
    source: text(150),
    chat: id.nullable(),
    created: time,
    updated: time,
  }),
  projects: z.strictObject({ name: line(80) }),
  tasks: z.strictObject({
    id,
    title: line(150),
    project: text(80),
    priority: z.enum(["High", "Low", "Normal"]),
    due: time.nullable(),
    remind: time.nullable(),
    done: flag,
    notified: flag,
  }),
  completions: z.strictObject({ id, task: id, at: time, done: flag }),
  schedules: schedule.omit({ kind: true }).extend({ id, paused: flag }),
  runs: z.strictObject({
    id,
    agent: line(80),
    goal: line(200),
    started: time,
    status: text(200),
    progress: text(500),
    result: text(4000),
    schedule: id.nullable(),
  }),
  findings: z.strictObject({
    id,
    title: line(200),
    notes: text(8000),
    sources: text(48000),
    created: time,
    updated: time,
  }),
};
type Table = keyof typeof tables;
const names = Object.keys(tables) as Table[];
const manifest = z.strictObject({
  format: z.literal("Atlas-1"),
  schema: z.literal(migrations.length),
  created: time,
  count: z.int().min(0).max(50000),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
function validated(table: Table, row: unknown) {
  const data = tables[table].parse(row);
  check(
    !Object.values(data).some((x) => typeof x === "string" && secret.test(x)),
    "Possible secret in portable content",
  );
  if ("sources" in data) provenance.parse(JSON.parse(data.sources));
  if ("topic" in data && ["Jobs", "Scholarships"].includes(data.topic))
    publicURL(data.url);
  return data;
}
export function snapshot(s: Store) {
  return transaction(s.db, () => {
    const lines = [JSON.stringify(s.prefs)];
    let bytes = Buffer.byteLength(lines[0]);
    for (const name of names) {
      for (const row of s.db.prepare("SELECT * FROM " + name).iterate()) {
        const raw = JSON.stringify([name, validated(name, row)]);
        bytes += Buffer.byteLength(raw) + 1;
        check(
          bytes < limit - 512 && lines.length <= 50000,
          "Backup exceeds 16 MiB or 50,000 records",
        );
        lines.push(raw);
      }
    }
    const body = lines.join("\n");
    check(!secret.test(lines[0]), "Sensitive profile blocked");
    const meta = {
      format: "Atlas-1",
      schema: migrations.length,
      created: Date.now(),
      count: lines.length - 1,
    };
    return Buffer.from(
      JSON.stringify({
        ...meta,
        sha256: digest(JSON.stringify(meta) + "\n" + body),
      }) +
        "\n" +
        body,
    );
  });
}
function writer(s: Store, name: Table) {
  const columns = Object.keys(tables[name].shape);
  const stmt = s.db.prepare(
    "INSERT INTO " +
      name +
      "(" +
      columns.join(",") +
      ") VALUES(" +
      columns.map(() => "?").join(",") +
      ")",
  );
  return (row: Record<string, string | number | null>) =>
    stmt.run(...columns.map((k) => row[k]));
}
function integrity(s: Store) {
  check(
    !s.rows("PRAGMA foreign_key_check").length &&
      s.db.prepare("PRAGMA quick_check").get()?.quick_check === "ok",
    "Integrity check failed",
  );
  check(
    !s.rows(
      "SELECT 1 FROM tasks WHERE project<>'' AND project NOT IN (SELECT name FROM projects) LIMIT 1",
    ).length,
    "Invalid project links",
  );
  check(
    s.rows("SELECT 1 FROM schedules LIMIT 51").length <= 50 &&
      s.rows("SELECT 1 FROM runs LIMIT 201").length <= 200,
    "Too many schedules or runs",
  );
}
export async function restore(
  s: Store,
  bytes: Buffer,
  allow: Allow,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  check(bytes.length <= limit, "Backup too large");
  const stage = new Store(":memory:");
  try {
    const raw = new TextDecoder("utf8", { fatal: true }).decode(bytes),
      index = raw.indexOf("\n");
    check(index > 0 && index < 512, "Invalid manifest");
    const { sha256, ...meta } = manifest.parse(JSON.parse(raw.slice(0, index)));
    const body = raw.slice(index + 1);
    check(
      digest(JSON.stringify(meta) + "\n" + body) === sha256,
      "Backup checksum failed",
    );
    const rows = body.split("\n", meta.count + 2);
    check(
      rows.length === meta.count + 1 && !secret.test(rows[0]),
      "Invalid record count or sensitive profile",
    );
    const prefs = profile.parse(JSON.parse(rows[0]));
    check(
      !Object.values(prefs).some(
        (x) => typeof x === "string" && secret.test(x),
      ),
      "Sensitive profile blocked",
    );
    const writers = new Map(names.map((n) => [n, writer(stage, n)]));
    transaction(stage.db, () => {
      for (let i = 1; i < rows.length; i++) {
        check(rows[i].length <= 100000, "Record too large");
        const entry: unknown = JSON.parse(rows[i]);
        check(
          Array.isArray(entry) &&
            entry.length === 2 &&
            names.includes(entry[0]),
          "Unknown backup record",
        );
        const name: Table = entry[0];
        writers.get(name)!(validated(name, entry[1]));
      }
      stage.run("UPDATE schedules SET paused=1");
      stage.run(
        "UPDATE tasks SET notified=1 WHERE remind IS NOT NULL AND remind<=?",
        Date.now(),
      );
      stage.run("UPDATE runs SET status='Interrupted' WHERE status='Running'");
      stage.run(
        "UPDATE messages SET status='Interrupted' WHERE status='Streaming'",
      );
      integrity(stage);
    });
    const counts = names
      .map(
        (n) =>
          n + " " + stage.db.prepare("SELECT count(*) n FROM " + n).get()?.n,
      )
      .join(", ");
    await allow(
      "Replace local content with this backup?",
      new Date(meta.created).toISOString() +
        "\n" +
        counts +
        "\nSHA256 " +
        sha256 +
        "\nLocal credentials, routing and usage remain. Schedules pause. Review restored profile and instructions before chat. Personalization and free-route consent reset.\nRestored instructions (untrusted) · " +
        JSON.stringify(prefs.instructions),
    );
    signal.throwIfAborted();
    transaction(s.db, () => {
      for (const n of [...names].reverse()) s.run("DELETE FROM " + n);
      for (const n of names) {
        const insert = writer(s, n);
        for (const row of stage.db.prepare("SELECT * FROM " + n).iterate())
          insert(row as Record<string, string | number | null>);
      }
      s.set("profile", { ...prefs, personalize: false });
      s.set("config", { ...s.config, verified: false });
      integrity(s);
    });
  } finally {
    stage.db.close();
  }
}
// Walk each directory through an open descriptor so a renamed parent cannot redirect publication.
export async function portable(
  s: Store,
  path: string,
  mode: "backup" | "restore",
  allow: Allow,
  signal: AbortSignal,
) {
  const parts = path.split("/");
  check(
    parts.shift() === "" &&
      parts.every((p) => p && p !== "." && p !== "..") &&
      path.endsWith(".atlas"),
    "Choose an absolute .atlas path",
  );
  const file = parts.pop();
  const flags =
    constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW;
  let dir = await open("/", flags);
  const at = (name: string) => "/proc/self/fd/" + dir.fd + "/" + name;
  try {
    for (const part of parts) {
      const next = await open(at(part), flags);
      await dir.close();
      dir = next;
    }
    signal.throwIfAborted();
    if (mode === "backup") {
      await allow(
        "Save unencrypted personal data?",
        path +
          "\nIncludes profile, chats, memories, tasks, reports, schedules and run history. Protect this file.",
      );
      signal.throwIfAborted();
      const bytes = snapshot(s);
      const temp = at(".atlas-" + randomUUID() + ".partial");
      const handle = await open(temp, "wx", 0o600);
      try {
        await handle.writeFile(bytes, { signal });
        await handle.sync();
        signal.throwIfAborted();
        await link(temp, at(file!));
        await dir.sync();
      } finally {
        await handle.close();
        await unlink(temp);
      }
      return "Backup saved · " + bytes.length + " bytes";
    }
    const handle = await open(
      at(file!),
      constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW,
    );
    let bytes: Buffer;
    try {
      const stat = await handle.stat();
      check(
        stat.isFile() && stat.size > 0 && stat.size <= limit,
        "Invalid backup file",
      );
      bytes = Buffer.alloc(stat.size);
      let offset = 0;
      while (offset < bytes.length) {
        signal.throwIfAborted();
        const { bytesRead } = await handle.read(
          bytes,
          offset,
          bytes.length - offset,
          offset,
        );
        check(bytesRead, "Incomplete backup");
        offset += bytesRead;
      }
    } finally {
      await handle.close();
    }
    await restore(s, bytes, allow, signal);
    return "Restored";
  } catch (e) {
    if (e instanceof Notice) throw e;
    throw new Notice(
      "Backup operation failed. Check format, size, permissions and destination. Existing files cannot be overwritten.",
    );
  } finally {
    await dir.close();
  }
}
