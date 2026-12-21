import { action } from "./actions";
import { z } from "zod";
import { names } from "./names";
const provider = z.enum(names),
  id = z.int().positive(),
  offset = z.int().min(0).max(10000000);
const str = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((s) => !s.includes("\0"));
const required = (max: number) => str(max).min(1);
export const config = z.strictObject({
  provider,
  url: str(128),
  model: str(128),
  verified: z.boolean(),
  limit: z.int().min(1).max(500),
});
export type Config = z.infer<typeof config>;
export const profile = z.strictObject({
  name: str(80),
  language: z.enum(["English", "Somali"]),
  instructions: str(1500),
  about: str(500),
  personalize: z.boolean(),
});
export const query = z.strictObject({
  id: id.nullable(),
  search: str(120),
  archive: z.boolean(),
  page: offset,
  older: offset,
  memoryPage: offset,
});
export type Query = z.infer<typeof query>;
export const command = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("work"), action }),
  z.strictObject({ op: z.literal("read"), query }),
  z.strictObject({ op: z.literal("configure"), value: config }),
  z.strictObject({ op: z.literal("profile"), value: profile }),
  z.strictObject({ op: z.literal("rename"), id, title: required(100) }),
  z.strictObject({
    op: z.enum(["archive", "delete", "forget", "summarize"]),
    id,
    confirm: z.literal(true),
  }),
  z.strictObject({
    op: z.enum(["create", "stop", "discover", "key", "eraseKey", "microphone"]),
  }),
  z.strictObject({
    op: z.literal("send"),
    id,
    text: required(4000),
    retry: z.boolean(),
    consent: z.literal(true),
  }),
  z.strictObject({
    op: z.literal("remember"),
    id: id.nullable(),
    kind: z.enum(["Fact", "Preference", "Project", "Summary"]),
    body: required(800),
    approved: z.literal(true),
  }),
  z.strictObject({
    op: z.literal("listen"),
    audio: z
      .instanceof(Uint8Array)
      .refine(
        (a) => a.length >= 1000 && a.length <= 1920000 && a.length % 2 === 0,
      ),
  }),
  z.strictObject({ op: z.literal("speak"), text: required(1500) }),
]);
export type Command = z.infer<typeof command>;
export class Notice extends Error {}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Notice(message);
}
export const secret =
  /(?:sk-|gsk_|AIza|ghp_|github_pat_|Bearer\s+)[\w-]{10,}|(?:password|api[_ -]?key|secret|token)\s*[:=]\s*\S+|(?:client_secret|access_token|refresh_token|private_key)["\x27]?\s*[:=]|(?:password|api[_ -]?key|secret|token)["\x27]\s*[:=]\s*["\x27]\S+|-----BEGIN .*PRIVATE KEY/i;
