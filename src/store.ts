import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { check, type Config, type Query, profile, config } from "./contracts";
import type { z } from "zod";
export const migrations = [
  `
CREATE TABLE settings(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE keys(k TEXT PRIMARY KEY,v BLOB NOT NULL);
CREATE TABLE chats(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,archived INTEGER DEFAULT 0,updated INTEGER);
CREATE TABLE messages(id INTEGER PRIMARY KEY,chat INTEGER REFERENCES chats ON DELETE CASCADE,role TEXT,content TEXT,status TEXT,created INTEGER);
CREATE INDEX thread ON messages(chat,id);
CREATE TABLE memories(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,body TEXT,source TEXT,chat INTEGER REFERENCES chats ON DELETE CASCADE,created INTEGER,updated INTEGER);
CREATE TABLE usage(id INTEGER PRIMARY KEY,provider TEXT,model TEXT,started INTEGER,status TEXT,tokens INTEGER,cool INTEGER DEFAULT 0);
CREATE INDEX recent ON usage(provider,started);`,
  `CREATE TABLE tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,project TEXT,priority TEXT,due INTEGER,remind INTEGER,done INTEGER DEFAULT 0,notified INTEGER DEFAULT 0);
CREATE INDEX alerts ON tasks(done,notified,remind);
CREATE TABLE completions(id INTEGER PRIMARY KEY,task INTEGER REFERENCES tasks ON DELETE CASCADE,at INTEGER,done INTEGER);`,
  `CREATE TABLE runs(id INTEGER PRIMARY KEY AUTOINCREMENT,agent TEXT,goal TEXT,started INTEGER,status TEXT,progress TEXT,result TEXT DEFAULT '',schedule INTEGER);`,
  `CREATE TABLE schedules(id INTEGER PRIMARY KEY AUTOINCREMENT,topic TEXT,goal TEXT,url TEXT,days INTEGER,next INTEGER,paused INTEGER DEFAULT 0);CREATE INDEX pending ON schedules(paused,next);`,
  `CREATE TABLE projects(name TEXT PRIMARY KEY NOT NULL);INSERT INTO projects SELECT DISTINCT project FROM tasks WHERE project<>'';CREATE INDEX task_projects ON tasks(project,done);`,
  `CREATE TABLE findings(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,notes TEXT NOT NULL,sources TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);CREATE INDEX findings_recent ON findings(updated DESC);CREATE INDEX history_updated ON chats(archived,updated DESC,id DESC);CREATE INDEX memories_recent ON memories(updated DESC);CREATE INDEX deadlines ON tasks(done,due);CREATE INDEX completed_at ON completions(done,at);`,
];
export function transaction<T>(db: DatabaseSync, f: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = f();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function migrate(db: DatabaseSync, steps = migrations) {
  transaction(db, () => {
    const version = Number(
      db.prepare("PRAGMA user_version").get()?.user_version,
    );
    check(version <= steps.length, "Database requires a newer app");
    for (let i = version; i < steps.length; i++) {
      db.exec(steps[i]);
      db.exec("PRAGMA user_version=" + (i + 1));
    }
  });
}
export type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  status: string;
  created: number;
};
export type Memory = {
  id: number;
  kind: "Fact" | "Preference" | "Project" | "Summary";
  body: string;
  source: string;
  created: number;
  updated: number;
};
export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(
      "PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=2000",
    );
    migrate(this.db);
    transaction(this.db, () => {
      this.run("UPDATE runs SET status='Interrupted' WHERE status='Running'");
      for (const table of ["usage", "messages"])
        this.run(
          "UPDATE " +
            table +
            " SET status='Interrupted' WHERE status='Streaming'",
        );
    });
  }
  run(sql: string, ...args: SQLInputValue[]) {
    return this.db.prepare(sql).run(...args);
  }
  rows<T>(sql: string, ...args: SQLInputValue[]) {
    return this.db.prepare(sql).all(...args) as T[];
  }
  get<T>(k: string, fallback: T): T {
    const row = this.db.prepare("SELECT v FROM settings WHERE k=?").get(k);
    return row ? JSON.parse(String(row.v)) : fallback;
  }
  set(k: string, value: unknown) {
    this.run(
      "INSERT OR REPLACE INTO settings VALUES(?,?)",
      k,
      JSON.stringify(value),
    );
  }
  get config() {
    return config.parse(
      this.get<Config>("config", {
        provider: "Ollama",
        url: "http://127.0.0.1:11434",
        model: "",
        verified: false,
        limit: 30,
      }),
    );
  }
  get prefs() {
    return profile.parse(
      this.get<z.infer<typeof profile>>("profile", {
        name: "",
        about: "",
        instructions: "",
        language: "English",
        personalize: false,
      }),
    );
  }
  messages(id: number, older = 0) {
    return this.rows<Message>(
      "SELECT * FROM messages WHERE chat=? ORDER BY id DESC LIMIT 30 OFFSET ?",
      id,
      older,
    ).reverse();
  }
  relevant(prompt: string, id: number) {
    const words = [
      ...new Set(prompt.toLowerCase().match(/[\p{L}\d]{3,}/gu)),
    ].slice(0, 10);
    const score = words.map(() => " (instr(lower(body),?)>0)").join("+") || "0";
    return this.rows<Memory>(
      `SELECT *,(${score}) AS score FROM memories WHERE (chat=? OR (chat IS NULL AND (${score})>0)) ORDER BY chat IS NOT NULL DESC,score DESC,updated DESC LIMIT 4`,
      ...words,
      id,
      ...words,
    );
  }
  snapshot(q: Query) {
    const c = this.config;
    return {
      config: c,
      prefs: this.prefs,
      hasKey: !!this.db.prepare("SELECT 1 FROM keys WHERE k=?").get(scope(c)),
      chats: this.rows<{
        id: number;
        title: string;
        updated: number;
        archived: number;
      }>(
        `SELECT * FROM chats WHERE archived=? AND (instr(lower(title),lower(?)) OR EXISTS(SELECT 1 FROM messages WHERE chat=chats.id AND instr(lower(content),lower(?)))) ORDER BY updated DESC,id DESC LIMIT 20 OFFSET ?`,
        +q.archive,
        q.search,
        q.search,
        q.page,
      ),
      messages: q.id ? this.messages(q.id, q.older) : [],
      memories: this.rows<Memory>(
        "SELECT * FROM memories WHERE instr(lower(body||kind),lower(?)) ORDER BY updated DESC LIMIT 20 OFFSET ?",
        q.search,
        q.memoryPage,
      ),
      usage: this.rows<{
        provider: string;
        model: string;
        started: number;
        status: string;
        tokens: number | null;
        cool: number;
      }>("SELECT * FROM usage ORDER BY id DESC LIMIT 50"),
      totals: this.rows<{
        provider: string;
        n: number;
        errors: number;
        tokens: number;
        cool: number;
      }>(
        "SELECT provider,count(*) n,sum(status!='Complete' AND status!='Streaming') errors,coalesce(sum(tokens),0) tokens,max(cool) cool FROM usage WHERE started>? OR cool>? GROUP BY provider",
        Date.now() - 86400000,
        Date.now(),
      ),
      counts: this.rows<{ chats: number; memories: number }>(
        "SELECT (SELECT count(*) FROM chats) chats,(SELECT count(*) FROM memories) memories",
      )[0],
    };
  }
}
export function scope(c: Config) {
  return c.provider + "|" + c.url;
}
