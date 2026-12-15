import type { State } from "./bridge";
const date = (n: number) => new Date(n).toLocaleString();
const bytes = (n: number) => (n / 1048576).toFixed(1) + " MB";
export function Diagnostics({
  screen,
  s,
  refresh,
}: {
  screen: string;
  s: State;
  refresh: () => Promise<void>;
}) {
  const c = s.config;
  return (
    <>
      {screen === "API Usage" && (
        <>
          <p>
            Rolling 24 hours · {c.limit} requests per provider · 2 seconds
            between calls. Missing token counts are excluded.
          </p>
          {s.totals.map((t) => (
            <section key={t.provider}>
              <b>{t.provider}</b> · {t.n} requests · {t.tokens} reported tokens
              · {t.errors} incomplete{" "}
              {t.cool > Date.now() && "· Cooldown until " + date(t.cool)}
            </section>
          ))}
          <h2>Latest 50 requests</h2>
          {!s.usage.length && <p>No requests yet.</p>}
          {s.usage.map((u, i) => (
            <section key={i}>
              {u.provider} / {u.model} · {u.status} · {u.tokens ?? "Unknown"}{" "}
              tokens
              <br />
              <small>{date(u.started)}</small>
            </section>
          ))}
        </>
      )}
      {screen === "System Health" && (
        <>
          <button onClick={() => refresh()}>Refresh</button>
          {Object.entries({
            Database: "SQLite online · " + bytes(s.size),
            "Free disk": bytes(s.free),
            "Main process RAM": bytes(s.rss),
            "Credential encryption": s.secure
              ? "Keyring available"
              : "Locked · no plaintext fallback",
            "Native key entry": s.voice.tkinter ? "Tk detected" : "Missing",
            "Voice output": s.voice.voices.join(", ") || "Unavailable",
            Recognition: s.voice.recognition
              ? "Vosk files detected"
              : "Missing library or model",
            Provider:
              (c.verified ? "Attested" : "Unverified") +
              " · use Settings to discover models",
            Network: "No automatic provider probes",
          }).map(([k, v]) => (
            <section key={k}>
              <b>{k}</b> · {v}
            </section>
          ))}
        </>
      )}
    </>
  );
}
