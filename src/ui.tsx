import { Workspace } from "./Workspace";
import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import type { State } from "./bridge";
import type { Query, Command } from "./contracts";
import type { Memory } from "./store";
import { Profile, Settings } from "./Settings";
import { Voice } from "./Voice";
import "./ui.css";
const Markdown = lazy(() => import("react-markdown"));
const screens = [
  "Dashboard",
  "Tasks",
  "Google",
  "Reports",
  "Backup",
  "Library",
  "Agents",
  "Tools",
  "Schedules",
  "Chat",
  "History",
  "Memory",
  "Voice",
  "Profile",
  "Settings",
  "API Usage",
  "System Health",
];
const initial: Query = {
  id: null,
  search: "",
  archive: false,
  page: 0,
  older: 0,
  memoryPage: 0,
};
const date = (n: number) => new Date(n).toLocaleString();
import { Diagnostics } from "./Diagnostics";
function App() {
  const [copy, transfer] = useState("");
  const [screen, show] = useState("Dashboard"),
    [s, set] = useState<State>(),
    [q, query] = useState(initial),
    [error, warn] = useState(""),
    [draft, write] = useState(""),
    [delta, stream] = useState(""),
    [busy, lock] = useState(false),
    [edit, change] = useState<{
      id: number | null;
      body: string;
      kind: Memory["kind"];
    }>({ id: null, body: "", kind: "Fact" }),
    [rename, title] = useState<{ id: number; title: string }>(),
    [speech, say] = useState(""),
    [search, filter] = useState("");
  const current = useRef(q),
    serial = useRef(0),
    end = useRef<HTMLDivElement>(null);
  async function refresh(next = current.current) {
    current.current = next;
    query(next);
    const n = ++serial.current;
    const r = await window.assistant.call({ op: "read", query: next });
    if (n !== serial.current) return;
    if (r.ok) set(r.value as State);
    else warn(r.error);
  }
  useEffect(() => {
    void refresh();
    return window.assistant.subscribe((value) => {
      if (!value) void refresh();
      stream(value);
    });
  }, []);
  useEffect(() => {
    if (screen === "Chat" && !q.older) end.current?.scrollIntoView();
  }, [screen, s?.messages, delta, q.older]);
  async function call(cmd: Command) {
    warn("");
    const r = await window.assistant.call(cmd);
    if (!r.ok) warn(r.error);
    else if (
      [
        "configure",
        "profile",
        "remember",
        "key",
        "eraseKey",
        "summarize",
        "discover",
      ].includes(cmd.op)
    )
      warn(cmd.op === "discover" ? "Discovery finished" : "Saved locally");
    await refresh();
    if (r.ok) return r.value;
  }
  function go(name: string, id = q.id) {
    if (name !== "Library") transfer("");
    show(name);
    warn("");
    filter("");
    title(undefined);
    void refresh({ ...initial, id });
  }
  async function create() {
    const id = await call({ op: "create" });
    if (typeof id === "number") {
      write("");
      go("Chat", id);
    }
  }
  if (!s) return <main>{error || "Opening workspace…"}</main>;
  const { config: c, prefs: p } = s;
  const last = s.messages.at(-1),
    previous = s.messages.at(-2);
  async function send(text: string, retry = false) {
    if (!text.trim() || busy) return;

    lock(true);
    warn("");
    stream("");
    try {
      const id = q.id ?? (await call({ op: "create" }));
      if (typeof id !== "number") return;
      const next = { ...initial, id };
      current.current = next;
      const pending = window.assistant.call({
        op: "send",
        id,
        text,
        retry,
        consent: true,
      });
      await refresh(next);
      const outcome = await pending;
      if (!outcome.ok) warn(outcome.error);
      else if (!retry) write("");
      await refresh(next);
    } finally {
      lock(false);
      stream("");
    }
  }
  function pager(field: "page" | "older" | "memoryPage", length: number) {
    const step = field === "older" ? 30 : 20;
    return (
      <div className="row">
        <button
          disabled={!q[field]}
          onClick={() => refresh({ ...q, [field]: q[field] - step })}
        >
          Previous
        </button>
        Page {1 + q[field] / step}
        <button
          disabled={length < step}
          onClick={() => refresh({ ...q, [field]: q[field] + step })}
        >
          Next
        </button>
      </div>
    );
  }
  const find = (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        void refresh({ ...q, search, page: 0, memoryPage: 0 });
      }}
    >
      <input
        placeholder={"Search " + screen.toLowerCase()}
        maxLength={120}
        value={search}
        onChange={(e) => filter(e.target.value)}
      />
      <button>Search</button>
    </form>
  );
  return (
    <>
      <aside>
        <strong>◈ &nbsp; Atlas</strong>
        <button className="accent" disabled={busy} onClick={create}>
          ＋ New chat
        </button>
        {screens.map((n) => (
          <button
            className={screen === n ? "selected" : ""}
            disabled={busy}
            key={n}
            onClick={() => go(n)}
          >
            {n}
          </button>
        ))}
        <footer>
          ● Strict Free Mode
          <br />
          <small>Local workspace</small>
        </footer>
      </aside>
      <main>
        <header>
          <h1>{screen}</h1>
          <button
            onClick={() => {
              window.dispatchEvent(new Event("atlas-stop"));
              void window.assistant.call({
                op: "work",
                action: { kind: "halt" },
              });
              void window.assistant.call({ op: "stop" });
            }}
          >
            Stop all
          </button>
          <button disabled={busy} onClick={() => go("Settings")}>
            {c.provider} · {c.model || "Configure model"} ↗
          </button>
        </header>
        {error && <div role="status">{error}</div>}
        {[
          "Tasks",
          "Google",
          "Reports",
          "Backup",
          "Library",
          "Agents",
          "Tools",
          "Schedules",
        ].includes(screen) && (
          <Workspace
            key={screen}
            screen={screen}
            initial={copy}
            useText={(text) => {
              transfer(text);
              go("Library");
            }}
            draftChat={(text) => {
              write(text.slice(0, 4000));
              go("Chat", null);
            }}
          />
        )}
        {screen === "Dashboard" && (
          <>
            <section className="hero">
              <small>{p.language.toUpperCase()} / PERSONAL WORKSPACE</small>
              <h1>
                {p.language === "Somali" ? "Soo dhawoow" : "Welcome"}
                {p.name ? ", " + p.name : ""}
              </h1>
              <p>
                {c.verified && c.model
                  ? "Your saved history is available offline."
                  : "Choose a free model in Settings to start chatting."}
              </p>
              <button className="accent" onClick={create}>
                Start a conversation
              </button>{" "}
              <button onClick={() => go("Voice")}>Open voice</button>
            </section>
            <div className="grid">
              {[
                ["History", s.counts.chats],
                ["Memory", s.counts.memories],
                ["API Usage", s.totals.reduce((n, t) => n + t.n, 0)],
              ].map(([n, v]) => (
                <button key={n} onClick={() => go(String(n))}>
                  {n}
                  {n === "API Usage" ? " · 24h" : ""}
                  <h2>{v}</h2>
                </button>
              ))}
            </div>
            <button onClick={() => go("Tasks")}>
              {s.productivity.open} open tasks · {s.productivity.late} overdue
            </button>
            <h2>Recent conversations</h2>
            {!s.chats.length && (
              <p>Your saved conversations will appear here.</p>
            )}
            {s.chats.slice(0, 5).map((t) => (
              <button
                className="wide"
                key={t.id}
                onClick={() => go("Chat", t.id)}
              >
                {t.title} <small>{date(t.updated)}</small>
              </button>
            ))}
          </>
        )}
        {screen === "Chat" && (
          <div className="chat">
            <div className="scroll">
              {pager("older", s.messages.length)}
              {!s.messages.length && (
                <section>
                  <h2>What’s on your mind?</h2>
                  <p>
                    Write in English or Somali. Avoid sharing credentials. Chats
                    are saved locally.
                  </p>
                </section>
              )}
              {s.messages.map((m) => (
                <article key={m.id} className={m.role}>
                  <small>
                    {m.role === "user" ? "YOU" : "ASSISTANT"} ·{" "}
                    {date(m.created)} · {m.status}
                  </small>
                  {m.role === "user" ? (
                    <p className="plain">{m.content}</p>
                  ) : m.status === "Streaming" ? (
                    <pre>{delta || "Thinking…"}</pre>
                  ) : (
                    <>
                      <Suspense fallback={m.content}>
                        <Markdown
                          skipHtml
                          disallowedElements={["img", "a"]}
                          unwrapDisallowed
                        >
                          {m.content}
                        </Markdown>
                      </Suspense>
                      <button
                        onClick={() =>
                          navigator.clipboard
                            .writeText(m.content)
                            .catch(() => warn("Clipboard unavailable"))
                        }
                      >
                        Copy
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          say(m.content);
                          go("Voice");
                        }}
                      >
                        Listen
                      </button>
                    </>
                  )}
                </article>
              ))}
              <div ref={end} />
            </div>
            <section className="composer">
              <textarea
                disabled={busy}
                maxLength={4000}
                value={draft}
                onChange={(e) => write(e.target.value)}
                placeholder="Message Atlas…   Ctrl + Enter to send"
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key === "Enter") void send(draft);
                }}
              />
              {busy ? (
                <button onClick={() => call({ op: "stop" })}>Stop</button>
              ) : (
                <>
                  <button
                    className="accent"
                    disabled={!draft.trim()}
                    onClick={() => send(draft)}
                  >
                    Send
                  </button>
                  {!q.older &&
                    last?.role === "assistant" &&
                    previous?.role === "user" && (
                      <button onClick={() => send(previous.content, true)}>
                        Retry
                      </button>
                    )}
                  {q.id && (
                    <button
                      onClick={() =>
                        q.id &&
                        confirm(
                          "Approve saving a local extract of the last six turns, including sensitive details, replacing the previous summary?",
                        ) &&
                        call({ op: "summarize", id: q.id, confirm: true })
                      }
                    >
                      Save summary
                    </button>
                  )}
                  <small>{p.personalize ? "Memory on" : "Memory off"}</small>
                </>
              )}
            </section>
          </div>
        )}
        {screen === "History" && (
          <>
            {find}
            <label>
              <input
                type="checkbox"
                checked={q.archive}
                onChange={() => refresh({ ...q, archive: !q.archive, page: 0 })}
              />{" "}
              Archived
            </label>
            {!s.chats.length && <p>No matching chats.</p>}
            {s.chats.map((t) => (
              <section key={t.id}>
                {rename?.id === t.id ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await call({ op: "rename", ...rename });
                      title(undefined);
                    }}
                  >
                    <input
                      maxLength={100}
                      value={rename.title}
                      onChange={(e) =>
                        title({ ...rename, title: e.target.value })
                      }
                    />
                    <button>Save</button>
                  </form>
                ) : (
                  <h2>{t.title}</h2>
                )}
                <small>{date(t.updated)}</small>
                <div>
                  <button
                    onClick={() => {
                      write("");
                      go("Chat", t.id);
                    }}
                  >
                    Open
                  </button>
                  <button onClick={() => title({ id: t.id, title: t.title })}>
                    Rename
                  </button>
                  <button
                    onClick={() =>
                      confirm("Change archive status?") &&
                      call({ op: "archive", id: t.id, confirm: true })
                    }
                  >
                    {q.archive ? "Restore" : "Archive"}
                  </button>
                  <button
                    onClick={async () => {
                      if (
                        confirm(
                          "Delete conversation, messages and linked summary?",
                        )
                      ) {
                        await call({ op: "delete", id: t.id, confirm: true });
                        if (t.id === q.id) void refresh({ ...q, id: null });
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </section>
            ))}
            {pager("page", s.chats.length)}
          </>
        )}
        {screen === "Memory" && (
          <>
            {find}
            <section>
              <h2>{edit.id ? "Edit memory" : "New memory"}</h2>
              <select
                value={edit.kind}
                onChange={(e) =>
                  change({ ...edit, kind: e.target.value as Memory["kind"] })
                }
              >
                {["Fact", "Preference", "Project", "Summary"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              <textarea
                value={edit.body}
                maxLength={800}
                onChange={(e) => change({ ...edit, body: e.target.value })}
                placeholder="Write a fact, preference or project context"
              />
              <button
                className="accent"
                onClick={async () => {
                  if (
                    confirm(
                      "Approve local storage, including any sensitive information? Relevant entries can be sent if personalization is on.",
                    )
                  ) {
                    const r = await window.assistant.call({
                      op: "remember",
                      ...edit,
                      approved: true,
                    });
                    if (r.ok) {
                      change({ id: null, kind: "Fact", body: "" });
                      await refresh();
                      warn("Saved locally");
                    } else warn(r.error);
                  }
                }}
              >
                Approve and save
              </button>
              <button
                onClick={() => change({ id: null, kind: "Fact", body: "" })}
              >
                Clear editor
              </button>
            </section>
            {s.memories.map((m) => (
              <section key={m.id}>
                <b>
                  {m.kind} · {m.source}
                </b>
                <p className="plain">{m.body}</p>
                <small>
                  Created {date(m.created)} · Updated {date(m.updated)}
                </small>
                <div>
                  <button
                    onClick={() => {
                      change({ id: m.id, kind: m.kind, body: m.body });
                      window.scrollTo(0, 0);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete memory?")) {
                        change({ id: null, kind: "Fact", body: "" });
                        void call({ op: "forget", id: m.id, confirm: true });
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </section>
            ))}
            {pager("memoryPage", s.memories.length)}
          </>
        )}
        {screen === "Settings" && (
          <Settings key={JSON.stringify(c)} state={s} call={call} />
        )}
        {screen === "Profile" && (
          <Profile key={JSON.stringify(p)} state={s} call={call} />
        )}
        {screen === "Voice" && (
          <Voice
            state={s}
            call={call}
            draft={speech || draft}
            chat={(t) => {
              write(t);
              say("");
              go("Chat");
            }}
          />
        )}
        {(screen === "API Usage" || screen === "System Health") && (
          <Diagnostics screen={screen} s={s} refresh={refresh} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
