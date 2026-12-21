import { persist, cite } from "./reports";
import { plans, type Action } from "./actions";
import { check, Notice } from "./contracts";
import { excerpts } from "./excerpts";
import { transaction, type Store } from "./store";
type Agent = Extract<Action, { kind: "agent" }>;
export type Row = {
  id: number;
  agent: string;
  goal: string;
  started: number;
  status: string;
  progress: string;
  result: string;
  schedule: number | null;
};
export async function logged(
  s: Store,
  name: string,
  goal: string,
  signal: AbortSignal,
  run: (step: (label: string) => void) => Promise<string>,
  schedule: number | null = null,
  claim?: () => void,
) {
  const id = transaction(s.db, () => {
    claim?.();
    return s.run(
      "INSERT INTO runs(agent,goal,started,status,progress,schedule) VALUES(?,?,?,'Running','Starting',?)",
      name,
      goal,
      Date.now(),
      schedule,
    ).lastInsertRowid;
  });
  let n = 0;
  const step = (label: string) => {
    signal.throwIfAborted();
    check(++n <= 3, "Step limit");
    s.run(
      "UPDATE runs SET progress=progress||? WHERE id=?",
      " → " + n + ". " + label,
      id,
    );
  };
  try {
    const out = await run(step);
    signal.throwIfAborted();
    s.run(
      "UPDATE runs SET status='Complete',result=? WHERE id=?",
      schedule ? out.slice(0, 4000) : "",
      id,
    );
    return out;
  } catch (e) {
    const status = signal.aborted
      ? signal.reason?.name === "TimeoutError"
        ? "Timed out"
        : "Stopped"
      : e instanceof Notice
        ? e.message
        : "Failed";
    s.run("UPDATE runs SET status=? WHERE id=?", status, id);
    throw new Notice(status);
  } finally {
    s.run("DELETE FROM runs WHERE id<=?", Number(id) - 200);
  }
}
export type Allow = (title: string, detail: string) => Promise<void>;
export interface Tools {
  page: (url: string) => Promise<{ url: string; text: string; at: string }>;
  mail: (query: string, id?: string) => Promise<string>;
  document: () => Promise<string>;
  screen: () => Promise<string>;
  analyze: (question: string, text: string) => Promise<string>;
}
export function agentRun(
  s: Store,
  a: Agent,
  signal: AbortSignal,
  tools: Tools,
) {
  const { agent, goal } = a;
  return logged(s, agent, goal, signal, async (step) => {
    const [first, second] = plans[agent].split(" → ");
    step(first);
    let source: string;
    switch (agent) {
      case "Email": {
        const list = await tools.mail(goal);
        step(second);
        const id = /^Message ID ([\w-]{1,200})$/.exec(list.split("\n")[0])?.[1];
        source = id ? await tools.mail(goal, id) : "No matches";
        break;
      }
      case "Document": {
        const doc = await tools.document();
        step(second);
        source = excerpts(doc, goal);
        break;
      }
      case "Productivity": {
        const tasks = s.rows<{
          title: string;
          project: string;
          due: number | null;
          priority: string;
        }>(
          "SELECT * FROM tasks WHERE done=0 ORDER BY due IS NULL,due,priority='High' DESC LIMIT 40",
        );
        step(second);
        source =
          tasks
            .map((t) =>
              [
                t.priority,
                t.title,
                t.project,
                t.due ? new Date(t.due).toISOString() : "No deadline",
              ].join(" · "),
            )
            .join("\n") || "No open tasks";
        break;
      }
      case "Computer Assistance":
        source = await tools.screen();
        step(second);
        break;
      default: {
        const p = await tools.page(a.url);
        step(second);
        const terms =
          agent === "Job Search"
            ? " job remote apply salary vacancy"
            : agent === "Scholarship"
              ? " scholarship funding eligibility deadline tuition"
              : "";
        if (a.saveReport) {
          signal.throwIfAborted();
          persist(s, goal, [cite(p, goal + terms)]);
        }
        source = [
          p.url,
          p.at,
          "Source excerpts",
          excerpts(p.text, goal + terms),
        ].join("\n");
      }
    }
    if (!a.ai) return source;
    step("Review AI analysis");
    return source + "\n\n" + (await tools.analyze(goal, source));
  });
}
