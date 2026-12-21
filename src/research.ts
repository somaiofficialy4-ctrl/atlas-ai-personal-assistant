import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { isIPv4 } from "node:net";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { check, Notice, secret } from "./contracts";
export function extract(
  kind: string,
  data: Buffer,
  signal: AbortSignal,
): Promise<string> {
  check(
    ["html", "txt", "md", "pdf", "docx", "xlsx", "pptx"].includes(kind),
    "Unsupported document type",
  );
  check(data.length <= 5 * 1024 * 1024, "File too large");
  return new Promise((resolve, reject) => {
    const child = execFile(
      "/usr/bin/python3",
      ["-I", join(__dirname, "../src/extract.py"), kind],
      {
        signal,
        timeout: 8000,
        maxBuffer: 1024 * 1024,
        env: { LANG: "C.UTF-8" },
      },
      (err, out) => {
        const value = out.trim();
        if (
          err ||
          !value ||
          value.length > 200000 ||
          secret.test(value) ||
          value.includes("\0")
        )
          reject(
            new Notice(
              "Unreadable, oversized, sensitive or unsupported content",
            ),
          );
        else resolve(value);
      },
    );
    child.stdin?.on("error", () => {}).end(data);
  });
}
export function publicIP(ip: string) {
  if (!isIPv4(ip)) return false;
  const [a, b, c] = ip.split(".").map(Number);
  return !(
    [0, 10, 127].includes(a) ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && ([0, 168].includes(b) || (b === 88 && c === 99))) ||
    (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}
export function publicURL(raw: string) {
  const u = new URL(raw);
  check(
    u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) &&
      !/(^|\.)(localhost|local|internal|home|lan|onion|test|invalid)$/i.test(
        u.hostname,
      ),
    "Use a public HTTPS hostname",
  );
  u.hash = "";
  return u;
}
export async function retrieve(
  raw: string,
  parent: AbortSignal,
  resolveHost: (name: string) => Promise<{ address: string }[]> = (name) =>
    lookup(name, { family: 4, all: true }),
  request: typeof get = get,
  contact = "",
) {
  const json = !!contact;
  parent.throwIfAborted();
  const u = publicURL(raw),
    signal = AbortSignal.any([parent, AbortSignal.timeout(15000)]);
  let stopDNS: (() => void) | undefined;
  const stopped = new Promise<never>((_, reject) => {
    stopDNS = () => reject(new Notice("DNS lookup stopped"));
    signal.addEventListener("abort", stopDNS, { once: true });
  });
  const ips = await Promise.race([
    Promise.resolve().then(() => resolveHost(u.hostname + ".")),
    stopped,
  ]).finally(() => {
    if (stopDNS) signal.removeEventListener("abort", stopDNS);
  });
  signal.throwIfAborted();
  check(
    ips.length && ips.every((i) => publicIP(i.address)),
    "Private or reserved network blocked",
  );
  let kind = "html";
  const body = await new Promise<Buffer>((resolve, reject) => {
    const req = request(
      u,
      {
        agent: false,
        family: 4,
        lookup: (_h, _o, cb) => cb(null, ips[0].address, 4),
        signal,
        headers: {
          Accept: json ? "application/json" : "text/html,text/plain",
          "User-Agent":
            "AtlasPersonalAssistant/0.1" + (json ? " (" + contact + ")" : ""),
          "Accept-Encoding": "identity",
        },
      },
      (res) => {
        if (
          res.statusCode !== 200 ||
          !(
            json ? /^application\/json(;|$)/i : /^text\/(html|plain)(;|$)/i
          ).test(res.headers["content-type"] ?? "") ||
          res.headers["content-encoding"]
        ) {
          res.destroy();
          reject(new Notice("Redirect or unsupported page blocked"));
          return;
        }
        kind = /^text\/plain(;|$)/i.test(res.headers["content-type"] ?? "")
          ? "txt"
          : "html";
        const parts: Buffer[] = [];
        let size = 0;
        res.on("data", (b: Buffer) => {
          size += b.length;
          if (size > 512000) res.destroy(new Notice("Page too large"));
          else parts.push(b);
        });
        res.on("error", reject).on("end", () => resolve(Buffer.concat(parts)));
      },
    );
    req.on("error", reject);
  });
  return {
    url: u.href,
    at: new Date().toISOString(),
    text: json ? body.toString() : await extract(kind, body, signal),
  };
}
export { excerpts } from "./excerpts";
