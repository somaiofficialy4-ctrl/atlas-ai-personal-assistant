import { z } from "zod";
import { publicURL, excerpts } from "./research";
import { check, secret } from "./contracts";
import type { Store } from "./store";
export const provenance = z
  .array(
    z.strictObject({
      url: z
        .string()
        .max(2048)
        .refine((x) => {
          try {
            return publicURL(x).href === x;
          } catch {
            return false;
          }
        }),
      at: z.iso.datetime(),
      excerpt: z.string().min(1).max(5000),
    }),
  )
  .min(1)
  .max(3);
export type Finding = {
  id: number;
  title: string;
  notes: string;
  sources: string;
  created: number;
  updated: number;
};
export function cite(
  p: { url: string; at: string; text: string },
  goal: string,
) {
  return { url: p.url, at: p.at, excerpt: excerpts(p.text, goal) };
}
export function persist(
  s: Store,
  title: string,
  sources: z.infer<typeof provenance>,
) {
  const json = JSON.stringify(provenance.parse(sources)),
    now = Date.now();
  check(!secret.test(json), "Sensitive source blocked");
  s.run(
    "INSERT INTO findings(title,notes,sources,created,updated) VALUES(?,'',?,?,?)",
    title,
    json,
    now,
    now,
  );
}
export function format(f: Finding) {
  return [
    f.title,
    "Notes",
    f.notes,
    "Retrieved excerpts · unverified",
    ...provenance
      .parse(JSON.parse(f.sources))
      .map((p, i) => [i + 1 + ". " + p.url, p.at, p.excerpt].join("\n")),
  ].join("\n\n");
}
export function discovery(language: "en" | "so", query: string) {
  return (
    "https://" +
    language +
    ".wikipedia.org/w/api.php?" +
    new URLSearchParams({
      action: "opensearch",
      format: "json",
      limit: "5",
      search: query,
    })
  );
}
export function links(text: string, lang: string) {
  const urls = z
    .tuple([
      z.string(),
      z.array(z.string()),
      z.array(z.string()),
      z.array(z.string().max(500)).max(5),
    ])
    .parse(JSON.parse(text))[3];
  check(
    urls.every(
      (u) =>
        u.startsWith("https://" + lang + ".wikipedia.org/wiki/") &&
        publicURL(u).href === u &&
        !secret.test(u),
    ),
    "Unexpected discovery target",
  );
  return urls.join("\n") || "No matches";
}
