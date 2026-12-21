import { randomBytes, createHash } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { z } from "zod";
import type { Vault } from "./service";
import { transaction, Store } from "./store";
import { check, Notice, secret } from "./contracts";
import type { Action } from "./actions";
export const scopes = {
  identity: "userinfo.email",
  mail: "gmail.readonly",
  send: "gmail.send",
  calendar: "calendar.events.readonly",
  events: "calendar.events",
};
const credentials = z.object({
  client_id: z.string().regex(/^[\w.-]+\.apps\.googleusercontent\.com$/),
  client_secret: z.string().min(1).max(256),
});
const token = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().optional(),
  scope: z.string().optional(),
});
const stored = credentials.extend({
  identity: z.email().optional(),
  access: z.string(),
  refresh: z.string(),
  expires: z.number(),
  permissions: z.array(z.enum(Object.keys(scopes) as (keyof typeof scopes)[])),
});
type Account = z.infer<typeof stored>;
const endpoint = "https://oauth2.googleapis.com/token";
const random = () => randomBytes(32).toString("base64url");
export async function authorize(
  client: string,
  scope: string,
  signal: AbortSignal,
  open: (url: string) => Promise<void>,
) {
  signal.throwIfAborted();
  const state = random(),
    code_verifier = random();
  const server = createServer();
  let stopAuthorization: (() => void) | undefined;
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening", { signal });
    signal.throwIfAborted();
    const address = server.address();
    check(address && typeof address === "object", "Loopback unavailable");
    const redirect_uri = "http://127.0.0.1:" + address.port + "/";
    const params = new URLSearchParams({
      client_id: client,
      scope,
      state,
      redirect_uri,
      code_challenge: createHash("sha256")
        .update(code_verifier)
        .digest("base64url"),
      code_challenge_method: "S256",
      access_type: "offline",
      prompt: "select_account consent",
      response_type: "code",
    });
    const code = await new Promise<string>((resolve, reject) => {
      stopAuthorization = () =>
        reject(new Notice("Authorization expired"));
      signal.addEventListener("abort", stopAuthorization, {
        once: true,
      });
      if (signal.aborted) {
        stopAuthorization();
        return;
      }
      server.on("request", (req, res) => {
        const u = new URL(
          "http://localhost" +
            (req.url?.startsWith("/") ? req.url : "/invalid"),
        );
        if (
          req.method !== "GET" ||
          req.headers.host !== "127.0.0.1:" + address.port ||
          u.pathname !== "/" ||
          u.searchParams.get("state") !== state
        ) {
          res.writeHead(400).end();
          return;
        }
        res.setHeader("Referrer-Policy", "no-referrer");
        res.end("Return to Atlas.");
        const value = u.searchParams.get("code");
        if (value) resolve(value);
        else reject(new Notice("Access declined"));
      });
      open("https://accounts.google.com/o/oauth2/v2/auth?" + params).catch(
        reject,
      );
    });
    return {
      code,
      redirect_uri,
      code_verifier,
      grant_type: "authorization_code",
    };
  } finally {
    if (stopAuthorization)
      signal.removeEventListener("abort", stopAuthorization);
    server.close();
    server.closeAllConnections();
  }
}
export async function bounded(
  response: Response,
  signal: AbortSignal,
  max = 512000,
) {
  const reader = response.body?.getReader();
  check(reader, "Empty response");
  const chunks: Buffer[] = [];
  let n = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      check(n <= max, "Response too large");
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).toString();
}
const part = z.object({
  mimeType: z.string().optional(),
  body: z.object({ data: z.string().optional() }).optional(),
  headers: z
    .array(z.object({ name: z.string(), value: z.string() }))
    .optional(),
  parts: z.array(z.unknown()).optional(),
});
function plain(input: unknown, depth = 0): string {
  const p = part.parse(input);
  if (p.mimeType === "text/plain" && p.body?.data)
    return Buffer.from(p.body.data, "base64url").toString().slice(0, 10000);
  return depth < 4
    ? (p.parts
        ?.slice(0, 8)
        .map((x) => plain(x, depth + 1))
        .join("")
        .slice(0, 10000) ?? "")
    : "";
}
export function encodeSubject(subject: string) {
  const words: string[] = [];
  let chunk = "";
  for (const char of subject) {
    if (Buffer.byteLength(chunk + char) > 42) {
      words.push("=?UTF-8?B?" + Buffer.from(chunk).toString("base64") + "?=");
      chunk = "";
    }
    chunk += char;
  }
  if (chunk)
    words.push("=?UTF-8?B?" + Buffer.from(chunk).toString("base64") + "?=");
  return words.join("\r\n ");
}

export class Google {
  constructor(
    public s: Store,
    private vault: Vault,
    private request: typeof fetch = fetch,
  ) {}
  disconnect() {
    transaction(this.s.db, () => {
      this.s.run("UPDATE schedules SET paused=1 WHERE topic='Mail'");
      this.s.run("DELETE FROM keys WHERE k='google'");
      this.s.run("DELETE FROM settings WHERE k='googlePermissions'");
    });
  }
  status() {
    if (!this.s.rows("SELECT 1 FROM keys WHERE k='google'").length)
      return "Disconnected";
    try {
      return this.vault.available()
        ? "Saved locally · " +
            this.s.get<string[]>("googlePermissions", []).join(", ") +
            " · " +
            (this.account().identity ?? "identity unverified")
        : "Locked";
    } catch {
      return "Locked";
    }
  }
  private account() {
    const row = this.s.rows<{ v: Uint8Array }>(
      "SELECT v FROM keys WHERE k='google'",
    )[0];
    check(
      row && this.vault.available(),
      "Connect Google with an unlocked keyring",
    );
    return stored.parse(
      JSON.parse(this.vault.decryptString(Buffer.from(row.v))),
    );
  }
  private save(a: Account) {
    check(this.vault.available(), "Keyring unavailable");
    this.s.run(
      "INSERT OR REPLACE INTO keys VALUES('google',?)",
      this.vault.encryptString(JSON.stringify(a)),
    );
  }
  private async exchange(params: Record<string, string>, signal: AbortSignal) {
    const r = await this.request(endpoint, {
      method: "POST",
      body: new URLSearchParams(params),
      redirect: "error",
      signal,
    });
    if (!r.ok) {
      if (r.status === 400 && params.refresh_token) {
        const error = await bounded(r, signal, 16384)
          .then((body) => JSON.parse(body))
          .catch(() => null);
        signal.throwIfAborted();
        if (error?.error === "invalid_grant") this.disconnect();
      }
      throw new Notice(
        "Google authorization failed. Check access and reconnect.",
      );
    }
    return token.parse(JSON.parse(await bounded(r, signal, 16384)));
  }
  async connect(
    input: unknown,
    permissions: Account["permissions"],
    signal: AbortSignal,
    flow: (
      client: string,
      scope: string,
      signal: AbortSignal,
    ) => Promise<Record<string, string>>,
  ) {
    check(this.vault.available(), "Keyring unavailable");
    signal.throwIfAborted();
    const client = credentials.parse(input);
    if (permissions.includes("events"))
      permissions = permissions.filter((x) => x !== "calendar");
    const requested = permissions.map(
      (p) => "https://www.googleapis.com/auth/" + scopes[p],
    );
    const grant = await flow(client.client_id, requested.join(" "), signal);
    const t = await this.exchange({ ...client, ...grant }, signal);
    signal.throwIfAborted();
    check(
      t.refresh_token &&
        requested.every((x) => t.scope?.split(" ").includes(x)),
      "Missing permissions or refresh token",
    );
    let identity: string | undefined;
    if (permissions.includes("identity")) {
      const response = await this.request(
        "https://www.googleapis.com/oauth2/v2/userinfo",
        {
          headers: { Authorization: "Bearer " + t.access_token },
          signal,
          redirect: "error",
        },
      );
      check(response.ok, "Identity lookup failed");
      identity = z
        .object({ email: z.email().max(254), verified_email: z.literal(true) })
        .parse(JSON.parse(await bounded(response, signal, 16384))).email;
      signal.throwIfAborted();
    }
    const refresh = t.refresh_token;
    transaction(this.s.db, () => {
      this.s.run("UPDATE schedules SET paused=1 WHERE topic='Mail'");
      this.s.set("googlePermissions", permissions);
      this.save({
        ...client,
        identity,
        permissions,
        access: t.access_token,
        refresh,
        expires: Date.now() + 1000 * t.expires_in,
      });
    });
  }
  async revoke(signal: AbortSignal) {
    const { refresh } = this.account();
    const r = await this.request("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      body: new URLSearchParams({ token: refresh }),
      redirect: "error",
      signal,
    });
    await r.body?.cancel();
    check(r.ok, "Revocation not confirmed. Review Google account access.");
    this.disconnect();
  }
  async call(
    a: Extract<Action, { kind: "google" }>["request"],
    signal: AbortSignal,
  ) {
    const account = this.account(),
      p = a.operation;
    const permission =
      p === "open" ? "mail" : p === "update" || p === "delete" ? "events" : p;
    check(
      account.permissions.includes(permission) ||
        (permission === "calendar" && account.permissions.includes("events")),
      "Reconnect with required permission",
    );
    if (account.expires < Date.now() + 60000) {
      const t = await this.exchange(
        {
          client_id: account.client_id,
          client_secret: account.client_secret,
          refresh_token: account.refresh,
          grant_type: "refresh_token",
        },
        signal,
      );
      signal.throwIfAborted();
      if (t.scope !== undefined) {
        const granted = new Set(t.scope.split(/\s+/));
        check(
          account.permissions.every((permission) =>
            granted.has(
              "https://www.googleapis.com/auth/" + scopes[permission],
            ),
          ),
          "Google permissions changed. Reconnect with required access",
        );
      }
      account.access = t.access_token;
      account.expires = Date.now() + t.expires_in * 1000;
      account.refresh = t.refresh_token ?? account.refresh;
      this.save(account);
    }
    const gmail = "https://gmail.googleapis.com/gmail/v1/users/me/messages",
      calendar =
        "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    let url = gmail,
      method = "GET",
      body: string | undefined;
    switch (p) {
      case "mail":
        url += "?maxResults=5&q=" + encodeURIComponent(a.query);
        break;
      case "open":
        url += "/" + a.id + "?format=full";
        break;
      case "send": {
        url += "/send";
        method = "POST";
        const raw = [
          "To: " + a.to,
          "Subject: " + encodeSubject(a.subject),
          "MIME-Version: 1.0",
          "Content-Type: text/plain; charset=UTF-8",
          "Content-Transfer-Encoding: base64",
          "",
          Buffer.from(a.body)
            .toString("base64")
            .match(/.{1,76}/g)
            ?.join("\r\n"),
        ].join("\r\n");
        body = JSON.stringify({ raw: Buffer.from(raw).toString("base64url") });
        break;
      }
      case "calendar":
        url =
          calendar +
          "?singleEvents=true&orderBy=startTime&maxResults=15&timeMin=" +
          encodeURIComponent(new Date().toISOString());
        break;
      case "delete":
        url = calendar + "/" + a.id;
        method = "DELETE";
        break;
      default:
        url = calendar + (p === "update" ? "/" + a.id : "");
        method = p === "update" ? "PATCH" : "POST";
        body = JSON.stringify({
          summary: a.subject,
          start: { dateTime: a.start },
          end: { dateTime: a.end },
        });
    }
    signal.throwIfAborted();
    const r = await this.request(url, {
      method,
      body,
      headers: {
        Authorization: "Bearer " + account.access,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal,
    });
    if (r.status === 401) this.disconnect();
    check(
      r.ok,
      "Google request failed. Check permissions and verify remote state before retrying.",
    );
    if (method !== "GET") {
      await r.body?.cancel();
      return "Google accepted the change.";
    }
    const value = JSON.parse(await bounded(r, signal));
    let result = "";
    if (p === "calendar") {
      const date = z.object({
        date: z.string().optional(),
        dateTime: z.string().optional(),
      });
      result = z
        .object({
          items: z.array(
            z.object({
              summary: z.string().optional(),
              id: z.string(),
              start: date,
              end: date,
            }),
          ),
        })
        .parse(value)
        .items.map((e) =>
          [
            e.id,
            e.summary,
            e.start.dateTime ?? e.start.date,
            e.end.dateTime ?? e.end.date,
          ].join(" · "),
        )
        .join("\n");
    } else if (p === "mail") {
      result =
        z
          .object({
            messages: z.array(z.object({ id: z.string() })).optional(),
          })
          .parse(value)
          .messages?.slice(0, 5)
          .map((m) => "Message ID " + m.id)
          .join("\n") ?? "";
    } else {
      const m = z.object({ payload: part, snippet: z.string() }).parse(value);
      const headers = m.payload.headers
        ?.filter((h) => /^(subject|from|date)$/i.test(h.name))
        .map((h) => h.name + " · " + h.value)
        .join("\n");
      result = [
        headers,
        "Summary (extract)",
        m.snippet,
        plain(m.payload) || "No inline plain text",
      ].join("\n");
    }
    check(
      !secret.test(result) &&
        ![account.refresh, account.access, account.client_secret].some((x) =>
          result.includes(x),
        ),
      "Sensitive response blocked",
    );
    return result.slice(0, 16000) || "No matches";
  }
}
