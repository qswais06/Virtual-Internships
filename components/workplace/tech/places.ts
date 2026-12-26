import { type Film, type Task, type View } from "./content/program";
import { PEOPLE } from "./content/people";
import { TICKET_BY_ID, type TicketId } from "./content/tickets";
import { guideProgress, guideTicket, isMine, taskDone, ticketStatus, ticketsFor, carryOver } from "./selectors";
import type { State } from "./store";
import { planFor } from "./days";

// The five places of the workspace. Every older view belongs to one of them, so links from
// walkthroughs, the help agent and saved work still land somewhere sensible.
export type Place = "today" | "board" | "code" | "team" | "mywork";
export const PLACES: { id: Place; label: string; short: string; view: View }[] = [
  { id: "today", label: "Today", short: "Today", view: { name: "today" } },
  { id: "board", label: "Board", short: "Board", view: { name: "tickets" } },
  { id: "code", label: "Code", short: "Code", view: { name: "code" } },
  { id: "team", label: "Team room", short: "Team", view: { name: "messages" } },
  { id: "mywork", label: "My work", short: "My work", view: { name: "mywork" } },
];

export function placeOf(view: View): Place {
  switch (view.name) {
    case "today": return "today";
    case "tickets": case "observe": case "docs": return "board";
    case "code": case "pulls": return "code";
    case "messages": return "team";
    case "mywork": case "handbook": return "mywork";
  }
}

// Where a task's button goes.
export type Target = View | { name: "film"; film: Film } | { name: "eod" } | { name: "cards" } | { name: "company"; id: string };

// The one next step, for the Continue button: the ticket's plan if there is one, else the
// first open task of the day, else the standup.
export function nextStep(state: State): { label: string; target: Target } | null {
  const plan = planFor(state, state.day);
  if (state.eod[state.day]) return null;
  const guided = guideTicket(state);
  if (guided && ticketStatus(state, guided) !== "done") {
    const g = guideProgress(state, guided);
    if (g.current >= 0) return { label: `Continue ${guided}, step ${g.current + 1} of ${g.steps.length}`, target: { name: "code" } };
  }
  const carried = carryOver(state).find(c => c.status === "open");
  if (carried) return { label: `Continue: ${carried.task.title}`, target: carried.task.open };
  const open = plan.tasks.find(t => t.rule.kind !== "eod" && !taskDone(state, t, state.day));
  if (open) return { label: `Continue: ${open.title}`, target: open.open };
  return { label: "Send your standup", target: { name: "eod" } };
}

export function firstOpenTask(state: State): Task | null {
  return planFor(state, state.day).tasks.find(t => !taskDone(state, t, state.day)) ?? null;
}

export type BellItem = { id: string; at: number; title: string; body: string; go: View };

// Everything new, newest first: messages, reviews on the intern's pull requests, tickets that
// arrived today and the manager's reply to yesterday's standup.
export function bellItems(state: State): BellItem[] {
  const out: BellItem[] = [];
  for (const m of state.messages) {
    if (m.from === "intern") continue;
    const who = m.thread === "manager" ? "Your manager" : m.thread === "mentor" ? "Your mentor" : PEOPLE[m.thread].name;
    out.push({ id: `m:${m.id}`, at: m.at, title: `${who} sent you a message`, body: m.text, go: { name: "messages", thread: m.thread } });
  }
  for (const pr of state.prs) {
    if (!isMine(pr) && pr.number !== 70) continue;
    for (const r of pr.reviews) {
      if (r.author === "intern") continue;
      const who = r.author === "mentor" ? "Your mentor" : r.author in PEOPLE ? PEOPLE[r.author as keyof typeof PEOPLE].name : "A reviewer";
      out.push({ id: `r:${r.id}`, at: r.at, title: `${who} ${r.verdict === "approve" ? "approved" : r.verdict === "changes" ? "asked for changes on" : "commented on"} #${pr.number}`, body: r.body, go: { name: "pulls", pr: pr.number } });
    }
  }
  for (const t of ticketsFor(state)) {
    if (t.day !== state.day) continue;
    out.push({ id: `t:${t.id}`, at: state.started[t.day] ?? 0, title: `${t.id} is yours${t.priority === "Urgent" ? ", marked urgent" : ""}`, body: `${t.title}. Reported by ${PEOPLE[t.from].name}.`, go: { name: "tickets", ticket: t.id as TicketId } });
  }
  const reply = state.eod[state.day - 1]?.reply;
  if (reply) out.push({ id: `e:${state.day - 1}`, at: reply.at, title: "Your manager replied to yesterday's standup", body: reply.text, go: { name: "today" } });
  return out.sort((x, y) => y.at - x.at).slice(0, 12);
}

export const unreadBell = (state: State) => bellItems(state).filter(b => b.at > (state.room?.bellRead ?? 0)).length;

export const ticketTitle = (id: TicketId) => TICKET_BY_ID[id].title;
