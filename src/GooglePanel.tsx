import type { Action } from "./actions";
export type Run = (a: Action) => Promise<boolean>;
export function GooglePanel({ run, status }: { run: Run; status?: string }) {
  const request = (request: Extract<Action, { kind: "google" }>["request"]) =>
    run({ kind: "google", request });
  return (
    <>
      <section>
        <h2>Google · {status}</h2>
        <p>
          Select only needed access. Choose a desktop client JSON file after
          approval. Disconnect removes local tokens only.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({
              kind: "connect",
              permissions: new FormData(e.currentTarget).getAll(
                "access",
              ) as Extract<Action, { kind: "connect" }>["permissions"],
            });
          }}
        >
          {[
            "Read mail",
            "Send mail",
            "Read calendar",
            "Manage events (includes read)",
            "Verify and show account email",
          ].map((label, i) => (
            <label key={i}>
              <input
                type="checkbox"
                name="access"
                value={["mail", "send", "calendar", "events", "identity"][i]}
              />
              {label}
            </label>
          ))}
          <button>Connect or switch account</button>
          <button type="button" onClick={() => run({ kind: "revoke" })}>
            Revoke remotely
          </button>
          <button type="button" onClick={() => run({ kind: "disconnect" })}>
            Disconnect
          </button>
        </form>
      </section>
      <section>
        <h2>Gmail</h2>
        <p>
          Search up to five message IDs. Use a query such as is:unread. Paste an
          ID below to read the message.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            request({
              operation: "mail",
              query: String(new FormData(e.currentTarget).get("q")),
            });
          }}
        >
          <input name="q" placeholder="Gmail query" />
          <button>Search</button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            request({
              operation: "open",
              id: String(new FormData(e.currentTarget).get("id")),
            });
          }}
        >
          <input required name="id" placeholder="Message ID" />
          <button>Read and summarize</button>
        </form>
        <h3>Draft · discarded when leaving this screen</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const get = (k: string) =>
              String(new FormData(e.currentTarget).get(k));
            request({
              operation: "send",
              to: get("to"),
              subject: get("subject"),
              body: get("body"),
            });
          }}
        >
          <input type="email" name="to" placeholder="Recipient" required />
          <input name="subject" placeholder="Subject" required />
          <textarea
            name="body"
            placeholder="Plain text"
            required
            maxLength={2000}
          />
          <button>Review send</button>
        </form>
      </section>
      <section>
        <h2>Primary calendar</h2>
        <p>
          Enter local times. Leave the event ID blank to create, or paste an
          upcoming event ID to update or delete.
        </p>
        <button onClick={() => request({ operation: "calendar" })}>
          Upcoming events
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const get = (k: string) =>
                String(new FormData(e.currentTarget).get(k)),
              id = get("id");
            if ((e.nativeEvent as SubmitEvent).submitter?.id === "delete") {
              request({ operation: "delete", id });
              return;
            }
            request({
              ...(id
                ? ({ operation: "update", id } as const)
                : ({ operation: "events" } as const)),
              subject: get("title"),
              start: new Date(get("start")).toISOString(),
              end: new Date(get("end")).toISOString(),
            });
          }}
        >
          <input placeholder="Event ID to edit or delete" name="id" />
          <input name="title" required placeholder="Event title" />
          {["start", "end"].map((k) => (
            <label key={k}>
              {k}
              <input key={k} type="datetime-local" name={k} required />
            </label>
          ))}
          <button>Review save</button>
          <button id="delete" formNoValidate>
            Review deletion
          </button>
        </form>
      </section>
    </>
  );
}
