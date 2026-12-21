import { regions, type Region } from "./region";
import { Reports } from "./ReportPanel";
import { topics } from "./plans";
import type { Schedule } from "./schedules";
import { allowed } from "./tools";
import { agents, plans } from "./plans";
import { excerpts } from "./excerpts";
import { GooglePanel } from "./GooglePanel";
import { useEffect, useState } from "react";
import type { Action } from "./actions";
import type { Task, Board } from "./work";
const stamp = (n: number | null) => (n ? new Date(n).toLocaleString() : "—");
const local = (n: number | null) =>
  n
    ? new Date(n - new Date(n).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
export function Workspace({
  screen,
  initial,
  useText,
  draftChat,
}: {
  screen: string;
  initial: string;
  useText: (text: string) => void;
  draftChat: (text: string) => void;
}) {
  const [region, selectRegion] = useState<Region>("Display");
  const [project, rename] = useState<string | null>(null);
  const [plan, revise] = useState<Schedule>();
  const [agent, choose] = useState<(typeof agents)[number]>("Research"),
    [goal, intent] = useState(""),
    [ai, reason] = useState(false);
  const [saveReport, save] = useState(false);
  const [doc, write] = useState(initial),
    [question, ask] = useState(""),
    [url, address] = useState("");
  const [pending, busy] = useState(false);
  const [mailIds, mail] = useState<string[]>([]);
  const [output, result] = useState("");
  const [data, set] = useState<Board>(),
    [error, warn] = useState(""),
    [task, edit] = useState<Task>(),
    [search, find] = useState(""),
    [offset, page] = useState(0);
  async function load() {
    if (["Library", "Backup"].includes(screen)) return;
    const r = await window.assistant.call({
      op: "work",
      action: {
        kind: "list",
        search,
        offset,
        area: screen as Extract<Action, { kind: "list" }>["area"],
      },
    });
    if (r.ok) set(r.value as Board);
    else warn(r.error);
  }
  useEffect(() => {
    if (screen !== "Agents" && screen !== "Schedules") return;
    if (!pending && !data?.runs.some((r) => r.status === "Running")) return;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [screen, pending, offset, data?.runs[0]?.status]);
  useEffect(() => {
    const timer = setTimeout(load, search ? 180 : 0);
    return () => clearTimeout(timer);
  }, [search, offset]);
  async function run(action: Action) {
    if (pending) return false;
    busy(true);
    try {
      warn("");
      const r = await window.assistant.call({ op: "work", action });
      if (
        action.kind === "google" ||
        ["connect", "disconnect", "revoke"].includes(action.kind)
      ) {
        mail(
          r.ok &&
            action.kind === "google" &&
            action.request.operation === "mail" &&
            typeof r.value === "string"
            ? r.value
                .split("\n")
                .map(
                  (x) =>
                    /^Message ID ([a-zA-Z0-9_-]{1,200})$/.exec(x)?.[1] ?? "",
                )
                .filter(Boolean)
            : [],
        );
        result("");
      }
      if (!r.ok) warn(r.error);
      else if (["connect", "disconnect", "revoke"].includes(action.kind))
        result("");
      else if (action.kind === "restore") {
        window.location.reload();
        return true;
      } else if (typeof r.value === "string") {
        if (action.kind === "import") write(r.value);
        else result(r.value);
      }
      await load();
      return r.ok;
    } finally {
      busy(false);
    }
  }
  return (
    <>
      {pending && (
        <p role="status">
          Working… Use Stop all to cancel. Leaving this screen discards the
          displayed result.
        </p>
      )}
      {error && <p role="status">{error}</p>}
      {output && (
        <section>
          <h3>Result · treat as untrusted data</h3>
          <pre>{output}</pre>
          {mailIds.map((id) => (
            <button
              key={id}
              onClick={() =>
                run({ kind: "google", request: { operation: "open", id } })
              }
            >
              Read {id}
            </button>
          ))}
          <button
            onClick={() => {
              mail([]);
              result("");
            }}
          >
            Clear
          </button>
          {screen !== "Library" && (
            <button onClick={() => useText(output)}>Copy to Library</button>
          )}
          <button onClick={() => draftChat(output)}>
            Chat draft · first 4,000 characters
          </button>
        </section>
      )}
      {screen === "Backup" && (
        <section>
          <h2>Portable data</h2>
          <p>
            Save a private, unencrypted copy of local content. Credentials and
            integrations stay on this device. Restore replaces local content,
            pauses schedules and resets provider consent. Back up first.
          </p>
          <button onClick={() => run({ kind: "backup" })}>Create backup</button>
          <button onClick={() => run({ kind: "restore" })}>
            Preview restore
          </button>
        </section>
      )}
      {["Schedules", "Agents", "Reports"].includes(screen) && (
        <>
          <button onClick={() => load()}>Refresh</button>
          <button
            disabled={!offset}
            onClick={() => page(offset - (screen === "Reports" ? 8 : 20))}
          >
            Previous
          </button>
          <button
            disabled={
              screen === "Reports"
                ? data?.findings.length !== 8
                : data?.runs.length !== 20
            }
            onClick={() => page(offset + (screen === "Reports" ? 8 : 20))}
          >
            Next
          </button>
        </>
      )}
      {screen === "Reports" && (
        <>
          <input
            placeholder="Search reports, sources or notes"
            maxLength={120}
            value={search}
            onChange={(e) => {
              find(e.target.value);
              page(0);
            }}
          />
          <Reports items={data?.findings ?? []} run={run} useText={useText} />
        </>
      )}
      {screen === "Schedules" && (
        <>
          <section>
            <h2>Local schedules</h2>
            <p>
              Requires Atlas running and services available. Missed intervals
              combine into one check. External reads require fresh consent.
              Results are stored locally.
            </p>
            <form
              key={plan?.id ?? 0}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                if (
                  await run({
                    kind: "schedule",
                    id: plan?.id ?? null,
                    topic: f.get("topic") as Schedule["topic"],
                    goal: String(f.get("goal")),
                    url: String(f.get("url")),
                    days: Number(f.get("days")) as 1 | 7,
                    next: Date.parse(String(f.get("next"))),
                  })
                ) {
                  revise(undefined);
                  form.reset();
                }
              }}
            >
              <select name="topic" defaultValue={plan?.topic}>
                {topics.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input
                name="goal"
                required
                defaultValue={plan?.goal}
                placeholder="Title, keywords or Gmail query"
              />
              <input
                name="url"
                defaultValue={plan?.url}
                placeholder="HTTPS page for jobs or scholarships"
              />
              <select name="days" defaultValue={plan?.days}>
                <option value="1">Daily</option>
                <option value="7">Weekly</option>
              </select>
              <label>
                Next run
                <input
                  required
                  name="next"
                  type="datetime-local"
                  defaultValue={local(plan?.next ?? null)}
                />
              </label>
              <button>Save schedule</button>
              {plan && (
                <button type="button" onClick={() => revise(undefined)}>
                  Discard edits
                </button>
              )}
            </form>
          </section>
          {data?.schedules.map((x) => (
            <section key={x.id}>
              <b>
                {x.topic} · {x.goal}
              </b>{" "}
              {x.paused ? "Paused" : x.next <= Date.now() ? "Due" : "Next"} ·{" "}
              {stamp(x.next)} · every {x.days} day(s)<p>{x.url}</p>
              <button onClick={() => revise(x)}>Edit</button>
              <button onClick={() => run({ kind: "pause", id: x.id })}>
                {x.paused ? "Resume" : "Pause"}
              </button>
              <button onClick={() => run({ kind: "cancel", id: x.id })}>
                Cancel schedule
              </button>
            </section>
          ))}
          <h2>Recent runs</h2>
          <button onClick={() => run({ kind: "clearRuns" })}>
            Clear all run history
          </button>
        </>
      )}
      {screen === "Tools" && (
        <>
          <section>
            <h2>Local MCP · {data?.mcp?.name ?? "Disconnected"}</h2>
            {data?.mcp?.url}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run({
                  kind: "register",
                  name: f.get("name") as (typeof allowed)[number],
                  url: String(f.get("url")),
                });
              }}
            >
              <input
                required
                name="url"
                placeholder="http://127.0.0.1:PORT/mcp"
              />
              <select name="name">
                {allowed.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button>Register and inspect</button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  run({
                    kind: "tool",
                    args: JSON.parse(
                      String(new FormData(e.currentTarget).get("args")),
                    ),
                  });
                } catch {
                  warn("Enter JSON arguments");
                }
              }}
            >
              <textarea name="args" defaultValue="{}" />
              <button disabled={!data?.mcp}>Review call</button>
              <button type="button" onClick={() => run({ kind: "unregister" })}>
                Forget server
              </button>
            </form>
          </section>
          <section>
            Choose Computer Assistance under Agents for one local screenshot on
            a single X11 display. Mouse and keyboard injection, OCR and vision
            models are unsupported.
          </section>
        </>
      )}
      {screen === "Agents" && (
        <section>
          <h2>Run an agent</h2>
          {agent === "Computer Assistance" && (
            <label>
              Local crop after full display capture
              <select
                value={region}
                onChange={(e) => selectRegion(e.target.value as Region)}
              >
                {regions.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          <select
            value={agent}
            onChange={(e) => choose(e.target.value as typeof agent)}
          >
            {agents.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            value={goal}
            maxLength={200}
            onChange={(e) => intent(e.target.value)}
            placeholder={
              agent === "Email" ? "Gmail search query" : "Goal or keywords"
            }
          />
          {plans[agent].startsWith("Read URL") && (
            <input
              value={url}
              onChange={(e) => address(e.target.value)}
              placeholder="Public HTTPS page"
            />
          )}
          <label>
            <input
              type="checkbox"
              checked={ai}
              onChange={(e) => reason(e.target.checked)}
            />
            Request AI analysis with separate approval
          </label>
          {plans[agent].startsWith("Read URL") && (
            <label>
              <input
                type="checkbox"
                checked={saveReport}
                onChange={(e) => save(e.target.checked)}
              />
              Save source to Reports
            </label>
          )}
          <p>
            {plans[agent]}
            {ai ? " → analyze" : ""}
          </p>
          <small>Up to 3 steps · 2 minutes · goals saved locally</small>
          <button
            className="accent"
            onClick={() =>
              run({ kind: "agent", agent, goal, url, ai, region, saveReport })
            }
          >
            Run plan
          </button>
        </section>
      )}
      {["Agents", "Schedules"].includes(screen) &&
        data?.runs.map((r) => (
          <section key={r.id}>
            <b>
              {r.agent} · {r.status}
            </b>{" "}
            {stamp(r.started)}
            <p>{r.goal}</p>
            <small>{r.progress}</small>
            {r.result && <pre>{r.result}</pre>}
          </section>
        ))}
      {screen === "Library" && (
        <>
          <section>
            <h2>Public research</h2>
            <input
              type="url"
              placeholder="https://…"
              value={url}
              onChange={(e) => address(e.target.value)}
            />
            <button onClick={() => run({ kind: "research", url, question })}>
              Find passages
            </button>
            <p>
              Enter keywords for jobs, scholarships or universities, or ask
              about your document below.
            </p>
            <input
              value={question}
              placeholder="Keywords or question"
              maxLength={300}
              onChange={(e) => ask(e.target.value)}
            />
          </section>
          <section>
            <h2>Document editor</h2>
            <p>
              Unsaved work is lost on navigation. Export to a new file first.
            </p>
            <button
              disabled={!!doc}
              onClick={() => run({ kind: "import", text: "", question: "" })}
            >
              Import PDF, Office or text
            </button>
            <button
              disabled={!output}
              onClick={() => write((doc + "\n" + output).slice(0, 200000))}
            >
              Append result
            </button>
            <textarea
              rows={10}
              maxLength={200000}
              placeholder="Create or paste a document"
              value={doc}
              onChange={(e) => write(e.target.value)}
            />
            <button
              disabled={!doc}
              onClick={() => result("Summary · extracts\n" + excerpts(doc))}
            >
              Summarize locally
            </button>
            <button
              disabled={!doc || !question}
              onClick={() =>
                result("Matching passages\n" + excerpts(doc, question))
              }
            >
              Answer locally
            </button>
            <button
              disabled={!doc}
              onClick={() => run({ kind: "analyze", text: doc, question })}
            >
              Review AI request · first 3,000 characters
            </button>
            <button
              disabled={!doc}
              onClick={() => run({ kind: "export", text: doc, question: "" })}
            >
              Export
            </button>
          </section>
        </>
      )}
      {screen === "Google" && (
        <GooglePanel key={data?.google} run={run} status={data?.google} />
      )}
      {screen === "Tasks" && (
        <>
          <section>
            <h2>Projects</h2>
            <form
              key={project ?? ""}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (
                  await run({
                    kind: "project",
                    previous: project,
                    name: String(new FormData(f).get("name")),
                  })
                ) {
                  rename(null);
                  f.reset();
                }
              }}
            >
              <input
                name="name"
                required
                maxLength={80}
                placeholder="Project name"
                defaultValue={project ?? ""}
              />
              <button>{project ? "Rename" : "Create project"}</button>
              {project && (
                <button type="button" onClick={() => rename(null)}>
                  Cancel
                </button>
              )}
            </form>
            <datalist id="projects">
              {data?.projects.map((p) => (
                <option key={p.name} value={p.name} />
              ))}
            </datalist>
            {data?.projects.map((p) => (
              <div key={p.name}>
                <button
                  onClick={() => {
                    find(p.name);
                    page(0);
                  }}
                >
                  {p.name} · {p.completed}/{p.total} done
                </button>
                <button onClick={() => rename(p.name)}>Rename</button>
                <button
                  onClick={() => run({ kind: "dropProject", name: p.name })}
                >
                  Delete project
                </button>
              </div>
            ))}
          </section>
          <section>
            <h2>{task ? "Edit task" : "New task"}</h2>
            <form
              key={task?.id ?? 0}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                const time = (k: string) =>
                  Date.parse(String(f.get(k))) || null;
                if (
                  await run({
                    kind: "save",
                    id: task?.id ?? null,
                    title: String(f.get("title")),
                    project: String(f.get("project")),
                    priority: f.get("priority") as Task["priority"],
                    due: time("due"),
                    remind: time("remind"),
                  })
                ) {
                  edit(undefined);
                  form.reset();
                }
              }}
            >
              <input
                name="title"
                placeholder="Task"
                required
                maxLength={150}
                defaultValue={task?.title}
              />
              <input
                name="project"
                list="projects"
                placeholder="Project"
                maxLength={80}
                defaultValue={task?.project}
              />
              <select name="priority" defaultValue={task?.priority}>
                <option>Normal</option>
                <option>High</option>
                <option>Low</option>
              </select>
              <label>
                Deadline{" "}
                <input
                  name="due"
                  type="datetime-local"
                  defaultValue={local(task?.due ?? null)}
                />
              </label>
              <label>
                Remind me{" "}
                <input
                  name="remind"
                  type="datetime-local"
                  defaultValue={local(task?.remind ?? null)}
                />
              </label>
              <button className="accent">Save task</button>
              {task && (
                <button type="button" onClick={() => edit(undefined)}>
                  Cancel
                </button>
              )}
            </form>
          </section>
          <input
            placeholder="Search tasks or projects"
            value={search}
            maxLength={120}
            onChange={(e) => {
              find(e.target.value);
              page(0);
            }}
          />
          <button disabled={!offset} onClick={() => page(offset - 20)}>
            Previous
          </button>
          <button
            disabled={data?.tasks.length !== 20}
            onClick={() => page(offset + 20)}
          >
            Next
          </button>
          {data?.tasks.map((t) => (
            <section key={t.id}>
              <b>
                #{t.id} {t.title}
              </b>{" "}
              · {t.project} · {t.priority}
              <p>
                Due {stamp(t.due)} · {t.notified ? "Reminder due" : "Reminder"}{" "}
                {stamp(t.remind)}
              </p>
              <button onClick={() => run({ kind: "toggle", id: t.id })}>
                {t.done ? "Reopen" : "Complete"}
              </button>
              <button onClick={() => edit(t)}>Edit</button>
              <button onClick={() => run({ kind: "remove", id: t.id })}>
                Delete
              </button>
            </section>
          ))}
          <h2>Recent activity</h2>
          {data?.history.map((h, i) => (
            <p key={i}>
              {stamp(h.at)} · {h.done ? "Completed" : "Reopened"} {h.title}
            </p>
          ))}
        </>
      )}
    </>
  );
}
