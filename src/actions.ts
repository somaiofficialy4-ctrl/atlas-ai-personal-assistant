import { regions } from "./region";
import { allowed } from "./tools";
import { z } from "zod";
export const line = (n: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u);
const id = z.int().positive(),
  time = z.int().positive().max(8640000000000000);
const remoteId = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
  event = {
    subject: line(150),
    start: z.iso.datetime(),
    end: z.iso.datetime(),
  };
const google = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("mail"), query: z.string().max(200) }),
  z.strictObject({ operation: z.enum(["open", "delete"]), id: remoteId }),
  z.strictObject({ operation: z.literal("calendar") }),
  z.strictObject({
    operation: z.literal("send"),
    to: z.email().max(254),
    subject: line(150),
    body: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .regex(/^[^\p{Cf}\x00]+$/u),
  }),
  z.strictObject({ operation: z.literal("events"), ...event }),
  z.strictObject({ operation: z.literal("update"), id: remoteId, ...event }),
]);
import { agents, topics } from "./plans";
export { agents, topics, plans } from "./plans";
export const schedule = z.strictObject({
  kind: z.literal("schedule"),
  id: id.nullable(),
  topic: z.enum(topics),
  goal: line(180),
  url: z.string().max(500),
  days: z.union([z.literal(1), z.literal(7)]),
  next: time.max(4102444800000),
});
export const action = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("report"),
    title: line(150),
    urls: z.array(line(500)).min(1).max(3),
    topic: z.enum(["General", "Remote jobs", "Scholarships", "Universities"]),
  }),
  z.strictObject({
    kind: z.literal("annotate"),
    id,
    title: line(150),
    notes: z.string().max(8000).refine((s) => !s.includes("\0")),
  }),
  z.strictObject({ kind: z.enum(["deleteReport", "exportReport"]), id }),
  z.strictObject({
    kind: z.literal("lookup"),
    contact: z.email().max(150),
    language: z.enum(["en", "so"]),
    query: line(100),
  }),
  z.strictObject({ kind: z.enum(["backup", "restore", "revoke"]) }),
  schedule,
  z.strictObject({
    kind: z.literal("project"),
    name: line(80),
    previous: line(80).nullable(),
  }),
  z.strictObject({ kind: z.literal("dropProject"), name: line(80) }),
  z.strictObject({ kind: z.literal("clearRuns") }),
  z.strictObject({ kind: z.enum(["pause", "cancel"]), id }),
  z.strictObject({
    kind: z.literal("register"),
    url: line(100),
    name: z.enum(allowed),
  }),
  z.strictObject({
    kind: z.literal("tool"),
    args: z
      .record(z.string().max(32), z.union([line(200), z.number(), z.boolean()]))
      .refine((v) => Object.keys(v).length <= 8),
  }),
  z.strictObject({ kind: z.literal("unregister") }),
  z.strictObject({
    kind: z.literal("agent"),
    saveReport: z.boolean().optional(),
    region: z.enum(regions).optional(),
    agent: z.enum(agents),
    goal: line(200),
    url: z.string().max(500),
    ai: z.boolean(),
  }),
  z.strictObject({
    kind: z.enum(["import", "export", "analyze"]),
    text: z.string().max(200000),
    question: z.string().max(400),
  }),
  z.strictObject({
    kind: z.literal("research"),
    url: line(500),
    question: line(300),
  }),
  z.strictObject({ kind: z.literal("google"), request: google }),
  z.strictObject({
    kind: z.literal("connect"),
    permissions: z
      .array(z.enum(["mail", "send", "calendar", "events", "identity"]))
      .min(1)
      .max(5),
  }),
  z.strictObject({ kind: z.literal("disconnect") }),
  z.strictObject({
    kind: z.literal("list"),
    area: z
      .enum(["Tasks", "Reports", "Agents", "Tools", "Google", "Schedules"])
      .optional(),
    search: z.string().max(120),
    offset: z.int().nonnegative(),
  }),
  z.strictObject({
    kind: z.literal("save"),
    id: id.nullable(),
    title: line(150),
    project: line(80).or(z.literal("")),
    priority: z.enum(["Normal", "High", "Low"]),
    due: time.nullable(),
    remind: time.nullable(),
  }),
  z.strictObject({ kind: z.enum(["toggle", "remove"]), id }),
  z.strictObject({ kind: z.literal("halt") }),
]);
export type Action = z.infer<typeof action>;
