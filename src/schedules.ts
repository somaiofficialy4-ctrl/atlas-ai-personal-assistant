import { schedule, type Action } from "./actions";
import { logged, type Allow } from "./agents";
import { check } from "./contracts";
import { publicURL, excerpts } from "./research";
import type { Work } from "./work";
export type Schedule = Omit<
  Extract<Action, { kind: "schedule" }>,
  "kind" | "id"
> & { id: number; paused: number };
export function save(w: Work, a: Extract<Action, { kind: "schedule" }>) {
  if (a.topic === "Jobs" || a.topic === "Scholarships") publicURL(a.url);
  const args = [a.topic, a.goal, a.url, a.days, a.next];
  if (a.id)
    check(
      w.s.run(
        "UPDATE schedules SET topic=?,goal=?,url=?,days=?,next=? WHERE id=?",
        ...args,
        a.id,
      ).changes,
      "Missing schedule",
    );
  else {
    check(
      w.s.rows("SELECT 1 FROM schedules LIMIT 50").length < 50,
      "Schedule limit reached",
    );
    w.s.run(
      "INSERT INTO schedules(topic,goal,url,days,next) VALUES(?,?,?,?,?)",
      ...args,
    );
  }
}
export async function due(
  w: Work,
  now: number,
  allow: Allow,
  signal: AbortSignal,
) {
  const s = w.s;
  const row = s.rows<Schedule>(
    "SELECT * FROM schedules WHERE paused=0 AND next<=? ORDER BY next,id LIMIT 1",
    now,
  )[0];
  if (!row) return;
  const { paused, ...fields } = row;
  const a = schedule.parse({ kind: "schedule", ...fields });
  const interval = a.days * 86400000;
  const next = a.next + (1 + Math.floor((now - a.next) / interval)) * interval;
  const claim = () => {
    check(
      !paused &&
        s.run(
          "UPDATE schedules SET next=? WHERE id=? AND next=? AND paused=0",
          next,
          row.id,
          a.next,
        ).changes,
      "Schedule changed",
    );
  };
  return logged(
    s,
    (a.days === 1 ? "Daily " : "Weekly ") + a.topic,
    a.goal,
    signal,
    async (step) => {
      step("Check " + a.topic);
      if (a.topic === "Jobs" || a.topic === "Scholarships") {
        await allow(
          "Scheduled web read · save excerpts locally?",
          JSON.stringify(a),
        );
        const p = await w.fetchPage(a.url, signal);
        step("Match passages");
        return [
          p.at,
          p.url,
          excerpts(
            p.text,
            a.goal +
              " " +
              (a.topic === "Jobs"
                ? "remote vacancy apply"
                : "scholarship deadline eligibility"),
          ),
        ].join("\n");
      }
      if (a.topic === "Mail") {
        check(w.google, "Connect Google");
        await allow(
          "Scheduled Gmail search · save matching IDs locally? " +
            w.google.status(),
          JSON.stringify(a),
        );
        return w.google.call({ operation: "mail", query: a.goal }, signal);
      }
      const counts = w.counts(now);
      const completed = s.rows<{ n: number }>(
        "SELECT count(*) n FROM completions WHERE done=1 AND at>? AND at<=?",
        now - interval,
        now,
      )[0].n;
      const tasks = s.rows<{ title: string; due: number }>(
        "SELECT title,due FROM tasks WHERE done=0 AND due<=? ORDER BY due LIMIT 15",
        now + interval,
      );
      return [
        a.topic === "Report"
          ? counts.open +
            " open · " +
            completed +
            " completions · " +
            counts.late +
            " overdue"
          : "Deadlines",
        ...tasks.map((t) => new Date(t.due).toLocaleString() + " · " + t.title),
      ].join("\n");
    },
    row.id,
    claim,
  );
}
