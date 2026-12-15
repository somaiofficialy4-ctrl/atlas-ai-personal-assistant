import { topics } from "./actions";
import type { Schedule } from "./schedules";
import { allowed } from "./tools";
import { agents, plans } from "./actions";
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
export function Workspace({ screen }: { screen: string }) {
  const [project, rename] = useState<string | null>(null);
  const [plan, revise] = useState<Schedule>();
  const [agent, choose] = useState<(typeof agents)[number]>("Research"),
    [goal, intent] = useState(""),
    [ai, reason] = useState(false);
  const [doc, write] = useState(""),
    [question, ask] = useState(""),
    [url, address] = useState("");
  const [pending, busy] = useState(false);
  const [output, result] = useState("");
  const [data, set] = useState<Board>(),
    [error, warn] = useState(""),
    [task, edit] = useState<Task>(),
    [search, find] = useState(""),
    [offset, page] = useState(0);
  async function load() {
    const r = await window.assistant.call({
      op: "work",
      action: { kind: "list", search, offset },
    });
    if (r.ok) set(r.value as Board);
    else warn(r.error);
  }
  useEffect(() => {
    if (screen !== "Agents" && screen !== "Schedules") return;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [screen]);
  useEffect(() => {
    void load();
  }, [search, offset]);
  async function run(action: Action) {
    if (pending) return false;
    busy(true);
    try {
      warn("");
      const r = await window.assistant.call({ op: "work", action });
      if (!r.ok) warn(r.error);
      else if (typeof r.value === "string") {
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
          <button onClick={() => result("")}>Clear</button>
        </section>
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
          <p>
            {plans[agent]}
            {ai ? " → analyze" : ""}
          </p>
          <small>Up to 3 steps · 2 minutes · goals saved locally</small>
          <button
            className="accent"
            onClick={() => run({ kind: "agent", agent, goal, url, ai })}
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
      {screen === "Google" && <GooglePanel run={run} status={data?.google} />}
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
