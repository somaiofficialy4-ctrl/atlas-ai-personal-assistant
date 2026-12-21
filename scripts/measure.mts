import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { performance } from "node:perf_hooks";
import { Store, transaction } from "../src/store";
import { snapshot, restore } from "../src/backup";
import { Work } from "../src/work";
import assert from "node:assert/strict";
const dir = mkdtempSync(tmpdir() + "/atlas-load-"),
  file = dir + "/data.sqlite",
  s = new Store(file);
try {
  const w = new Work(s, async () => false);
  const cpu = process.cpuUsage(),
    start = performance.now();
  transaction(s.db, () => {
    const chat = s.db.prepare("INSERT INTO chats(title,updated) VALUES(?,?)");
    const message = s.db.prepare(
      "INSERT INTO messages(chat,role,content,status,created) VALUES(?,'user',?,'Complete',?)",
    );
    const task = s.db.prepare(
      "INSERT INTO tasks(title,project,priority,due) VALUES(?,'','High',?)",
    );
    for (let i = 1; i <= 500; i++) {
      chat.run("Thread " + i, i);
      for (let j = 0; j < 20; j++)
        message.run(i, "Synthetic message " + j + " example".repeat(24), i);
    }
    for (let i = 0; i < 2000; i++) task.run("Task " + i, i + 1);
  });
  const seeded = performance.now();
  const times = [];
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    s.snapshot({
      id: 1,
      archive: false,
      search: "message 17",
      page: 0,
      older: 0,
      memoryPage: 0,
    });
    w.list("Task", 0, "Tasks");
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const t = performance.now(),
    data = snapshot(s),
    u = performance.now();
  await restore(s, data, async () => {}, new AbortController().signal);
  const end = performance.now(),
    delta = process.cpuUsage(cpu);
  assert.equal(s.rows("SELECT 1 FROM messages").length, 10000);
  console.log({
    node: process.version,
    seedMs: seeded - start,
    medianMs: times[14],
    p95Ms: times[28],
    snapshotMs: u - t,
    restoreMs: end - u,
    backupBytes: data.length,
    databaseBytes: statSync(file).size,
    peakRSSKiB: process.resourceUsage().maxRSS,
    cpuMs: (delta.user + delta.system) / 1000,
  });
} finally {
  s.db.close();
  rmSync(dir, { recursive: true });
}
