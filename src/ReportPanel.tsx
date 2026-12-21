import type { Run } from "./GooglePanel";
import type { Finding } from "./reports";
import type { Action } from "./actions";
import { useState } from "react";
export function Reports({
  run,
  items,
  useText,
}: {
  run: Run;
  items: Finding[];
  useText: (value: string) => void;
}) {
  const [contact, email] = useState("");
  const [lang, set] = useState<"en" | "so">("en"),
    [title, name] = useState(""),
    [urls, change] = useState(""),
    [topic, choose] =
      useState<Extract<Action, { kind: "report" }>["topic"]>("General");
  return (
    <>
      <section>
        <h2>Collect sources</h2>
        <input
          value={title}
          placeholder="Report title and keywords"
          maxLength={150}
          onChange={(e) => name(e.target.value)}
        />
        <select
          value={topic}
          onChange={(e) => choose(e.target.value as typeof topic)}
        >
          {["General", "Remote jobs", "Scholarships", "Universities"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
        <textarea
          value={urls}
          placeholder="Up to three public HTTPS pages, one per line"
          onChange={(e) => change(e.target.value)}
        />
        <button
          className="accent"
          disabled={!title || !urls}
          onClick={() =>
            run({
              kind: "report",
              title,
              topic,
              urls: urls
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            })
          }
        >
          Review sources and save
        </button>
        <details>
          <summary>Optional Wikipedia title search</summary>
          <p>
            Search using the report title, then copy selected links from the
            result. No web-wide search.
          </p>
          <label>
            Operator contact sent in Wikipedia request header only
            <input
              type="email"
              placeholder="Contact email"
              value={contact}
              onChange={(e) => email(e.target.value)}
            />
          </label>
          <select
            value={lang}
            onChange={(e) => set(e.target.value as typeof lang)}
          >
            <option value="en">English</option>
            <option value="so">Somali</option>
          </select>
          <button
            disabled={!contact || !title || title.length > 100}
            onClick={() =>
              run({ kind: "lookup", contact, language: lang, query: title })
            }
          >
            Review search
          </button>
        </details>
      </section>
      {items.map((f) => (
        <section key={f.id}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run({
                kind: "annotate",
                id: f.id,
                title: String(data.get("title")),
                notes: String(data.get("notes")),
              });
            }}
          >
            <input
              name="title"
              required
              defaultValue={f.title}
              maxLength={150}
            />
            <small>
              Saved {new Date(f.created).toLocaleString()} · unverified extracts
            </small>
            {(
              JSON.parse(f.sources) as {
                url: string;
                at: string;
                excerpt: string;
              }[]
            ).map((p, i) => (
              <blockquote key={i}>
                {p.url}
                <br />
                <small>{p.at}</small>
                <pre>{p.excerpt}</pre>
              </blockquote>
            ))}
            <textarea
              name="notes"
              defaultValue={f.notes}
              placeholder="Your notes"
              maxLength={8000}
            />
            <button>Save edits</button>
          </form>
          <button onClick={() => run({ kind: "exportReport", id: f.id })}>
            Export saved version
          </button>
          <button
            onClick={() => useText(f.title + "\n" + f.notes + "\n" + f.sources)}
          >
            Open saved copy in Library
          </button>
          <button onClick={() => run({ kind: "deleteReport", id: f.id })}>
            Delete
          </button>
        </section>
      ))}
    </>
  );
}
