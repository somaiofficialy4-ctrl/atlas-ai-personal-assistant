import type { Region } from "./region";
import {
  cite,
  persist,
  format,
  discovery,
  links,
  type Finding,
} from "./reports";
import { save, due, type Schedule } from "./schedules";
import { MCP } from "./mcp";
import { agentRun, type Allow, type Row } from "./agents";
import { publicURL, retrieve, excerpts } from "./research";
import type { Service } from "./service";
import { policy } from "./providers";
import type { Google } from "./google";
import { check, secret } from "./contracts";
import type { Action } from "./actions";
import { Store, transaction } from "./store";
export type Task = Omit<Extract<Action, { kind: "save" }>, "kind" | "id"> & {
  id: number;
  done: number;
  notified: number;
};
export type Approve = (
  title: string,
  detail: string,
  signal: AbortSignal,
) => Promise<boolean>;
export class Work {
  capture?: (
    allow: Allow,
    signal: AbortSignal,
    region?: Region,
  ) => Promise<string>;
  lastLookup = 0;
  portable?: (
    mode: "backup" | "restore",
    allow: Allow,
    signal: AbortSignal,
  ) => Promise<string>;
  timeout = 120000;
  active?: AbortController;
  service?: Service;
  files?: (input: string | null, signal: AbortSignal) => Promise<string>;
  fetchPage = retrieve;
  constructor(
    public s: Store,
    public approve: Approve,
    public google?: Google,
    public connect?: (
      permissions: Extract<Action, { kind: "connect" }>["permissions"],
      signal: AbortSignal,
    ) => Promise<void>,
  ) {}
  counts(now = Date.now()) {
    return this.s.rows<{ open: number; late: number }>(
      "SELECT count(*) open,count(CASE WHEN due<=? THEN 1 END) late FROM tasks WHERE done=0",
      now,
    )[0];
  }
  reminders(now = Date.now(), mark = true) {
    return transaction(this.s.db, () => {
      const rows = this.s.rows<Task>(
        "SELECT * FROM tasks WHERE done=0 AND notified=0 AND remind<=? ORDER BY remind LIMIT 10",
        now,
      );
      if (mark) for (const t of rows) this.markReminder(t.id);
      return rows;
    });
  }
  markReminder(id: number) {
    this.s.run("UPDATE tasks SET notified=1 WHERE id=?", id);
  }
  list(search: string, offset: number, area?: string) {
    const show = (name: string) => !area || name === area;
    return {
      findings: !show("Reports")
        ? []
        : this.s.rows<Finding>(
            "SELECT * FROM findings WHERE instr(lower(title||' '||notes||' '||sources),lower(?)) ORDER BY updated DESC,id DESC LIMIT 8 OFFSET ?",
            search,
            offset,
          ),
      projects: !show("Tasks")
        ? []
        : this.s.rows<{ name: string; total: number; completed: number }>(
            "SELECT name,count(id) total,coalesce(sum(done),0) completed FROM projects LEFT JOIN tasks ON project=name WHERE instr(lower(name),lower(?)) GROUP BY name ORDER BY name LIMIT 50",
            search,
          ),
      schedules: !show("Schedules")
        ? []
        : this.s.rows<Schedule>(
            "SELECT * FROM schedules ORDER BY next LIMIT 50",
          ),
      mcp: !show("Tools") ? null : new MCP(this.s).status(),
      runs:
        !show("Agents") && !show("Schedules")
          ? []
          : this.s.rows<Row>(
              "SELECT * FROM runs ORDER BY id DESC LIMIT 20 OFFSET ?",
              offset,
            ),
      google: !show("Google") ? undefined : this.google?.status(),
      tasks: !show("Tasks")
        ? []
        : this.s.rows<Task>(
            "SELECT * FROM tasks WHERE instr(lower(title||' '||project),lower(?)) ORDER BY done,due IS NULL,due,id DESC LIMIT 20 OFFSET ?",
            search,
            offset,
          ),
      history: !show("Tasks")
        ? []
        : this.s.rows<{ title: string; at: number; done: number }>(
            "SELECT title,at,c.done FROM completions c JOIN tasks t ON t.id=c.task ORDER BY c.id DESC LIMIT 20",
          ),
    };
  }
  async execute(a: Action | { kind: "tick"; now: number }) {
    const s = this.s;
    if (a.kind === "halt") {
      this.active?.abort();
      return;
    }
    if (a.kind === "list") return this.list(a.search, a.offset, a.area);
    check(!this.active, "Finish or stop the active operation");
    check(!secret.test(JSON.stringify(a)), "Possible secret blocked");
    const ctl = (this.active = new AbortController());
    const signal = AbortSignal.any([
      ctl.signal,
      AbortSignal.timeout(this.timeout),
    ]);
    const allow = async (title: string, detail: string) => {
      signal.throwIfAborted();
      check(await this.approve(title, detail, signal), "Declined");
      signal.throwIfAborted();
    };
    const analyze = async (question: string, content: string) => {
      const core = this.service;
      check(core, "Unavailable");
      const c = s.config;
      policy(c);
      const text = JSON.stringify({
        question: question || "Summarize",
        data: content.slice(0, 3000),
      });
      await allow(
        "Send to verified free route? " +
          c.provider +
          " " +
          c.model +
          " " +
          c.url,
        text,
      );
      check(
        JSON.stringify(c) === JSON.stringify(s.config) && !core.active,
        "Route changed or busy",
      );
      const result = core.execute({ op: "analysis", text });
      const active = core.active as AbortController | undefined;
      const stop = () => active?.abort();
      signal.addEventListener("abort", stop, { once: true });
      try {
        if (signal.aborted) stop();
        const output = await result;
        signal.throwIfAborted();
        return "AI analysis · verify against source\n" + String(output);
      } finally {
        signal.removeEventListener("abort", stop);
      }
    };
    try {
      switch (a.kind) {
        case "backup":
        case "restore":
          check(this.portable, "Backup unavailable");
          return await this.portable(a.kind, allow, signal);
        case "lookup": {
          const url = discovery(a.language, a.query);
          await allow(
            "Search Wikipedia titles? Send query and contact header",
            url + " · " + a.contact,
          );
          check(
            Date.now() - this.lastLookup >= 5000,
            "Wait five seconds between searches",
          );
          this.lastLookup = Date.now();
          return links(
            (await this.fetchPage(url, signal, undefined, undefined, a.contact))
              .text,
            a.language,
          );
        }
        case "report": {
          const extra = {
            General: "",
            "Remote jobs": " remote vacancy hiring apply salary",
            Scholarships: " scholarship funding eligibility deadline",
            Universities: " university admissions fees deadline",
          }[a.topic];
          const sources = [];
          for (const url of new Set(a.urls.map((x) => publicURL(x).href))) {
            await allow("Retrieve and store excerpts locally?", url);
            sources.push(
              cite(await this.fetchPage(url, signal), a.title + extra),
            );
          }
          signal.throwIfAborted();
          persist(s, a.title, sources);
          return "Saved report · " + a.title;
        }
        case "annotate":
          check(
            s.run(
              "UPDATE findings SET title=?,notes=?,updated=? WHERE id=?",
              a.title,
              a.notes,
              Date.now(),
              a.id,
            ).changes,
            "Missing report",
          );
          break;
        case "exportReport":
        case "deleteReport": {
          const f = s.rows<Finding>(
            "SELECT * FROM findings WHERE id=?",
            a.id,
          )[0];
          check(f, "Missing report");
          if (a.kind === "exportReport") {
            check(this.files, "Export unavailable");
            return await this.files(format(f), signal);
          }
          await allow(
            "Delete this report and its sources?",
            f.id + " · " + f.title,
          );
          s.run("DELETE FROM findings WHERE id=?", f.id);
          break;
        }
        case "clearRuns":
          await allow(
            "Clear agent and automation history?",
            "Includes saved reports and monitoring results.",
          );
          s.run("DELETE FROM runs");
          break;
        case "project":
          transaction(s.db, () => {
            if (a.previous) {
              check(
                s.run(
                  "UPDATE projects SET name=? WHERE name=?",
                  a.name,
                  a.previous,
                ).changes,
                "Project missing",
              );
              s.run(
                "UPDATE tasks SET project=? WHERE project=?",
                a.name,
                a.previous,
              );
            } else s.run("INSERT INTO projects(name) VALUES(?)", a.name);
          });
          break;
        case "dropProject":
          await allow("Delete project and ungroup its tasks?", a.name);
          transaction(s.db, () => {
            s.run("UPDATE tasks SET project='' WHERE project=?", a.name);
            s.run("DELETE FROM projects WHERE name=?", a.name);
          });
          break;
        case "tick":
          return await due(this, a.now, allow, signal);
        case "schedule":
          save(this, a);
          break;
        case "pause":
          check(
            s.run("UPDATE schedules SET paused=1-paused WHERE id=?", a.id)
              .changes,
            "Missing schedule",
          );
          break;
        case "cancel": {
          const row = s.rows("SELECT * FROM schedules WHERE id=?", a.id)[0];
          check(row, "Missing schedule");
          await allow("Cancel this schedule?", JSON.stringify(row));
          check(
            s.run("DELETE FROM schedules WHERE id=?", a.id).changes,
            "Missing schedule",
          );
          break;
        }
        case "register":
          return await new MCP(s).run(
            { url: a.url, name: a.name },
            {},
            allow,
            signal,
          );
        case "tool":
          return await new MCP(s).run(null, a.args, allow, signal);
        case "unregister":
          await allow(
            "Forget MCP server?",
            JSON.stringify(new MCP(s).status()),
          );
          s.set("mcp", null);
          break;
        case "import":
        case "export":
          check(this.files, "File access unavailable");
          return await this.files(a.kind === "import" ? null : a.text, signal);
        case "research": {
          await allow("Fetch public page?", publicURL(a.url).href);
          const p = await this.fetchPage(a.url, signal);
          return [
            p.url,
            p.at,
            "Source excerpts",
            excerpts(p.text, a.question),
          ].join("\n");
        }
        case "analyze":
          return await analyze(a.question, a.text);
        case "agent":
          return await agentRun(s, a, signal, {
            analyze,
            page: async (url) => {
              await allow(
                a.saveReport
                  ? "Read and save excerpts locally?"
                  : "Read public page?",
                publicURL(url).href,
              );
              return this.fetchPage(url, signal);
            },
            document: async () => {
              check(this.files, "File access unavailable");
              return this.files(null, signal);
            },
            mail: async (query, id) => {
              check(this.google, "Connect Google");
              const req = id
                ? { operation: "open" as const, id }
                : { operation: "mail" as const, query };
              await allow(
                "Read Gmail? " + this.google.status(),
                JSON.stringify(req),
              );
              return this.google.call(req, signal);
            },
            screen: async () => {
              check(this.capture, "Screen capture unavailable");
              return this.capture(allow, signal, a.region);
            },
          });
        case "connect":
          check(this.connect, "Unavailable");
          await allow(
            "Connect or replace Google account?",
            a.permissions.join(", ") + " · Only use a free, unbilled account",
          );
          await this.connect(a.permissions, signal);
          break;
        case "revoke":
          check(this.google, "Connect Google");
          await allow(
            "Revoke this Google grant remotely and disconnect?",
            this.google.status() + " · may affect all grants for this project",
          );
          await this.google.revoke(signal);
          break;
        case "disconnect":
          await allow(
            "Remove local Google access?",
            "Revoke the app separately in your Google account.",
          );
          this.google?.disconnect();
          break;
        case "google": {
          check(this.google, "Unavailable");
          const r = a.request;
          if ("start" in r)
            check(
              Date.parse(r.end) > Date.parse(r.start),
              "Invalid event time",
            );
          await allow(
            "Google · " +
              {
                send: "Send email",
                events: "Create primary calendar event",
                delete: "Delete primary calendar event",
                update: "Edit primary calendar event",
                mail: "Search Gmail",
                open: "Read Gmail message",
                calendar: "List primary calendar",
              }[r.operation] +
              " · " +
              this.google.status(),
            JSON.stringify(r),
          );
          return await this.google.call(r, signal);
        }
        case "save": {
          transaction(s.db, () => {
            if (a.id)
              check(
                s.rows("SELECT 1 FROM tasks WHERE id=?", a.id).length,
                "Missing task",
              );
            if (a.project)
              s.run(
                "INSERT OR IGNORE INTO projects(name) VALUES(?)",
                a.project,
              );
            const args = [a.title, a.project, a.priority, a.due, a.remind];
            if (a.id)
              s.run(
                "UPDATE tasks SET title=?,project=?,priority=?,due=?,notified=CASE WHEN remind IS ? THEN notified ELSE 0 END,remind=? WHERE id=?",
                ...args,
                a.remind,
                a.id,
              );
            else
              s.run(
                "INSERT INTO tasks(title,project,priority,due,remind) VALUES(?,?,?,?,?)",
                ...args,
              );
          });
          break;
        }
        case "toggle":
          transaction(s.db, () => {
            check(
              s.run("UPDATE tasks SET done=1-done WHERE id=?", a.id).changes,
              "Missing task",
            );
            s.run(
              "INSERT INTO completions(task,at,done) SELECT id,?,done FROM tasks WHERE id=?",
              Date.now(),
              a.id,
            );
          });
          break;
        case "remove": {
          const task = s.rows<Task>("SELECT * FROM tasks WHERE id=?", a.id)[0];
          check(task, "Missing task");
          await allow(
            "Delete task and completion history?",
            JSON.stringify(task),
          );
          s.run("DELETE FROM tasks WHERE id=?", a.id);
          break;
        }
      }
    } finally {
      this.active = undefined;
    }
  }
}
export type Board = ReturnType<Work["list"]>;
