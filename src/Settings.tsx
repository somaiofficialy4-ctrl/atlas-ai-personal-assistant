import { useState } from "react";
import type { State } from "./bridge";
import { names } from "./names";
import type { Config } from "./contracts";
import type { Call } from "./Voice";
export function Settings({ state: s, call }: { state: State; call: Call }) {
  const [c, set] = useState(s.config),
    [models, list] = useState<string[]>([]);
  const local = ["Ollama", "LiteLLM", "Local"].includes(c.provider);
  const saved = JSON.stringify(c) === JSON.stringify(s.config);
  return (
    <section>
      <h2>Model connection</h2>
      <p>
        One active configuration. Changes take effect after saving. Keys stay
        linked to the saved endpoint.
      </p>
      <label>
        Provider
        <select
          value={c.provider}
          onChange={(e) => {
            const provider = e.target.value as Config["provider"];
            list([]);
            set({
              ...c,
              provider,
              url: provider === "Ollama" ? "http://127.0.0.1:11434" : "",
              verified: false,
              model: "",
            });
          }}
        >
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      {local && (
        <label>
          Loopback base URL · include /v1 for compatible servers when required
          <input
            value={c.url}
            placeholder="http://127.0.0.1:PORT/v1"
            onChange={(e) =>
              set({ ...c, url: e.target.value, verified: false })
            }
          />
        </label>
      )}
      <label>
        Model ID
        <input
          list="models"
          value={c.model}
          onChange={(e) =>
            set({ ...c, model: e.target.value, verified: false })
          }
        />
      </label>
      <datalist id="models">
        {models.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </datalist>
      <p>
        {local
          ? "Local inference only. Verify that the server cannot use cloud models or paid fallbacks."
          : c.provider === "Gemini"
            ? "Allowed on free tier · gemini-3.1-flash-lite"
            : c.provider === "Groq"
              ? "Allowed on free plan · openai/gpt-oss-20b"
              : "Only explicit vendor/model:free IDs"}
      </p>
      <label>
        Local request cap per provider in 24 hours · includes discovery
        <input
          type="number"
          min={1}
          max={500}
          value={c.limit}
          onChange={(e) => set({ ...c, limit: +e.target.value })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={c.verified}
          onChange={(e) => set({ ...c, verified: e.target.checked })}
        />{" "}
        I verified this exact route is free, with billing and paid fallback
        disabled.
      </label>
      <button
        className="accent"
        onClick={() => call({ op: "configure", value: c })}
      >
        Save configuration
      </button>
      <button
        disabled={!saved}
        onClick={async () => {
          const result = await call({ op: "discover" });
          if (Array.isArray(result)) list(result);
        }}
      >
        Discover models
      </button>
      {models.length > 0 && (
        <select
          value=""
          onChange={(e) =>
            set({ ...c, model: e.target.value, verified: false })
          }
        >
          <option value="">
            Choose from {models.length} results · pricing still checked
          </option>
          {models.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      )}
      <h2>Credentials</h2>
      <p>
        {s.hasKey ? "Encrypted key stored" : "No saved key"} ·{" "}
        {s.secure && s.voice.tkinter
          ? "Native entry available"
          : "Secure keyring or Tk missing"}
      </p>
      <button
        disabled={!saved || !s.secure || !s.voice.tkinter}
        onClick={() => call({ op: "key" })}
      >
        Enter or replace key
      </button>
      <button
        disabled={!saved || !s.hasKey}
        onClick={() => confirm("Erase this key?") && call({ op: "eraseKey" })}
      >
        Erase key
      </button>
    </section>
  );
}
export function Profile({ state: s, call }: { state: State; call: Call }) {
  const [p, set] = useState(s.prefs);
  return (
    <section>
      <h2>Personal preferences</h2>
      <label>
        Name
        <input
          maxLength={80}
          value={p.name}
          onChange={(e) => set({ ...p, name: e.target.value })}
        />
      </label>
      <label>
        Language
        <select
          value={p.language}
          onChange={(e) =>
            set({ ...p, language: e.target.value as typeof p.language })
          }
        >
          <option>English</option>
          <option>Somali</option>
        </select>
      </label>
      <label>
        About me
        <textarea
          maxLength={500}
          value={p.about}
          onChange={(e) => set({ ...p, about: e.target.value })}
        />
      </label>
      <label>
        System instructions · always sent with chat
        <textarea
          maxLength={1500}
          value={p.instructions}
          onChange={(e) => set({ ...p, instructions: e.target.value })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={p.personalize}
          onChange={(e) => set({ ...p, personalize: e.target.checked })}
        />{" "}
        Include my name, profile and relevant memories in requests
      </label>
      <button
        className="accent"
        onClick={() => call({ op: "profile", value: p })}
      >
        Save profile
      </button>
      <button
        onClick={() =>
          confirm("Clear profile and instructions?") &&
          call({
            op: "profile",
            value: {
              name: "",
              about: "",
              instructions: "",
              language: "English",
              personalize: false,
            },
          })
        }
      >
        Clear profile
      </button>
    </section>
  );
}
