import { HIDDEN_TESTS, TICKETS, TICKET_BY_ID, type Ticket, type TicketId } from "./content/tickets";
import { DAYS, type Task } from "./content/program";
import { GUIDE_BY_TICKET, type Check, type GuideStep } from "./content/guides";
import { INCIDENT } from "./content/logs";
import type { Files } from "./content/repo";
import { applySnapshot, totalDays, versionOf, type PR, type State } from "./store";
import { changedPaths, hasConflictMarkers } from "./lib/diff";
import { planFor } from "./days";

export const isMine = (pr: PR) => pr.author === "intern" || pr.helper === "intern";

export function ticketsFor(state: State): Ticket[] {
  return TICKETS.filter(t => t.day <= state.day);
}

export function prFor(state: State, ticket: TicketId): PR | undefined {
  return [...state.prs].reverse().find(p => p.ticket === ticket && (isMine(p) || p.number === 70));
}

export function investigated(state: State, ticket: TicketId) {
  return state.notes.some(n => n.ticket === ticket) || asked(state, ticket) || (state.chats[ticket]?.some(m => m.role === "intern") ?? false);
}
export function asked(state: State, ticket: TicketId) {
  return state.messages.some(m => m.from === "intern" && m.request?.ticket === ticket);
}

export type TicketStatus = "todo" | "doing" | "review" | "done";
export function ticketStatus(state: State, id: TicketId): TicketStatus {
  if (id === "BAL-140") return state.prs.some(p => p.number === 61 && p.status === "merged") ? "done" : state.repo.branch?.ticket === "BAL-140" ? "doing" : "todo";
  if (id === "PR-57") {
    const pr = state.prs.find(p => p.number === 57);
    if (pr?.reviews.some(r => r.author === "intern")) return "done";
    return state.seenPrs.includes(57) ? "doing" : "todo";
  }
  const pr = prFor(state, id);
  if (pr?.status === "merged" && (isMine(pr))) return "done";
  if (pr && pr.status === "open" && isMine(pr)) return "review";
  if (state.repo.branch?.ticket === id || investigated(state, id)) return "doing";
  return "todo";
}

export const branchChanges = (state: State) => (state.repo.branch ? changedPaths(state.repo.branch.base, state.repo.work) : []);
export const mainMoved = (state: State) => (state.repo.branch ? changedPaths(state.repo.branch.base, state.repo.main) : []);

// What CI runs for a pull request: the merge preview (main plus the pull request's changes),
// the repo's tests, the ticket's acceptance suite and every suite already shipped by the intern.
export function ciFiles(state: State, pr: PR): { files: Files; suites: string[] } {
  const ids = new Set<TicketId>();
  if (pr.ticket && HIDDEN_TESTS[pr.ticket]) ids.add(pr.ticket);
  for (const p of state.prs) if (p.status === "merged" && p.ticket && HIDDEN_TESTS[p.ticket] && isMine(p)) ids.add(p.ticket);
  const hidden = Object.fromEntries([...ids].map(id => [HIDDEN_TESTS[id]!.path, HIDDEN_TESTS[id]!.code]));
  return { files: { ...applySnapshot(state.repo.main, pr.head), ...hidden }, suites: Object.keys(hidden) };
}

export const headVersion = (pr: PR) => versionOf(pr.head);
export const ciCurrent = (pr: PR) => Boolean(pr.ci && pr.ci.head === headVersion(pr) && pr.ci.status !== "running");
export const approvedNow = (pr: PR) => {
  const head = headVersion(pr);
  const latest = new Map<string, PR["reviews"][number]>();
  for (const r of pr.reviews) if (r.author !== pr.author) latest.set(r.author, r);
  return [...latest.values()].some(r => r.verdict === "approve" && r.head === head) && ![...latest.values()].some(r => r.verdict === "changes");
};
export const openBlocking = (pr: PR) => pr.threads.filter(t => !t.draft && t.kind === "blocking" && !t.resolved);

// Files this pull request changes that main has changed too since the branch started.
export function conflicts(state: State, pr: PR): string[] {
  return Object.keys(pr.head).filter(p => (state.repo.main[p] ?? null) !== (pr.base[p] ?? null) && (state.repo.main[p] ?? null) !== (pr.head[p] ?? null));
}

export function mergeBlockers(state: State, pr: PR): string[] {
  const out: string[] = [];
  if (pr.draft) out.push("It's still a draft.");
  const markers = Object.entries(pr.head).filter(([, c]) => c && hasConflictMarkers(c)).map(([p]) => p);
  if (markers.length) out.push(`Conflict markers left in ${markers.join(", ")}.`);
  const clash = conflicts(state, pr);
  if (clash.length) out.push(`Main changed ${clash.join(", ")} since your branch started. Pull main into your branch, then push.`);
  if (!pr.ci || pr.ci.head !== headVersion(pr)) out.push("CI hasn't run on the latest changes.");
  else if (pr.ci.status === "running") out.push("CI is still running.");
  else if (pr.ci.status === "failed") out.push("CI is red.");
  if (!approvedNow(pr)) out.push("It needs an approval from a reviewer.");
  const blocking = openBlocking(pr);
  if (blocking.length) out.push(`${blocking.length} blocking comment${blocking.length > 1 ? "s are" : " is"} not resolved.`);
  return out;
}

export function taskDone(state: State, task: Task, day: number): boolean {
  const r = task.rule;
  switch (r.kind) {
    case "film": return Boolean(state.films[r.film]);
    case "cards": return Boolean(state.cards);
    case "coffee": return state.coffee.length >= r.min;
    case "merged": return state.prs.some(p => p.ticket === r.ticket && p.status === "merged" && isMine(p));
    case "investigated": return investigated(state, r.ticket);
    case "asked": return asked(state, r.ticket);
    case "notes": return state.notes.filter(n => n.ticket === r.ticket).length >= r.min;
    case "reviewed": return state.prs.find(p => p.number === r.pr)?.reviews.some(v => v.author === "intern") ?? false;
    case "replied": {
      const pr = state.prs.find(p => p.number === r.pr);
      return pr?.threads.some(t => {
        const theirs = t.replies.findIndex(x => x.author !== "intern");
        return theirs >= 0 && (t.resolved || t.replies.slice(theirs + 1).some(x => x.author === "intern"));
      }) ?? false;
    }
    case "opened": return state.seenPrs.includes(r.pr);
    case "doc": {
      const d = state.docs[r.doc];
      return r.state === "submitted" ? Boolean(d?.submittedAt) : r.state === "approved" ? Boolean(d?.approvedAt) : Boolean(d?.signedAt);
    }
    case "eod": return Boolean(state.eod[day]);
    case "company": return (state.company?.tasks ?? []).some(t => t.id === r.id && t.doneDay != null);
  }
}

export function dayProgress(state: State, day: number) {
  const plan = planFor(state, day);
  const done = plan.tasks.filter(t => taskDone(state, t, day)).length;
  return { done, total: plan.tasks.length, minutes: plan.tasks.reduce((s, t) => s + t.minutes, 0) };
}

export function canStartNext(state: State, now: number) {
  if (state.day >= totalDays(state) || !state.clockedOut[state.day]) return false;
  if (state.pacing === "self") return true;
  const out = new Date(state.clockedOut[state.day]);
  const next = new Date(out.getFullYear(), out.getMonth(), out.getDate() + 1, 6, 0, 0);
  return now >= next.getTime();
}

// The incident clock: 09:40 when the intern first opens Observability on day 7, then real
// minutes, stopping at 11:00. From day 8 the morning is over and the whole window shows.
export function simNow(state: State, now: number) {
  if (state.day > 7) return INCIDENT.to;
  if (!state.incident.openedAt) return INCIDENT.open;
  return Math.min(INCIDENT.cap, INCIDENT.open + Math.floor((now - state.incident.openedAt) / 1000));
}

export const unlockedObserve = (state: State) => state.day >= 7;

// ── unfinished work
// Deliverables carry over to the next day when they aren't done: merged tickets and
// documents. A review can be missed (the pull request merged without it), and the incident
// fix can be handed to Qais. Nothing is ever failed; the record shows when things landed.
export type CarryItem = { task: Task; day: number; status: "open" | "missed" | "handed" };
const CARRIES = new Set(["merged", "doc", "reviewed"]);

export function carryOver(state: State): CarryItem[] {
  const out: CarryItem[] = [];
  for (const plan of DAYS.slice(0, Math.max(0, state.day - 1))) {
    for (const task of plan.tasks) {
      if (!CARRIES.has(task.rule.kind) || taskDone(state, task, plan.day)) continue;
      const r = task.rule;
      if (r.kind === "reviewed" && state.prs.find(p => p.number === r.pr)?.status === "merged") out.push({ task, day: plan.day, status: "missed" });
      else if (r.kind === "merged" && r.ticket === "INC-7" && state.incident.fixedBy === "swais") out.push({ task, day: plan.day, status: "handed" });
      else out.push({ task, day: plan.day, status: "open" });
    }
  }
  return out;
}

// The day a ticket was meant to merge, from the plan.
export function plannedDay(ticket: TicketId): number {
  const plan = DAYS.find(d => d.tasks.some(t => t.rule.kind === "merged" && t.rule.ticket === ticket));
  return plan?.day ?? TICKET_BY_ID[ticket].day;
}

export function isCarried(state: State, ticket: TicketId) {
  return carryOver(state).some(c => c.status === "open" && c.task.rule.kind === "merged" && c.task.rule.ticket === ticket);
}
export const daysLate = (state: State, ticket: TicketId) => (isCarried(state, ticket) ? state.day - plannedDay(ticket) : 0);

// Where an unfinished ticket stands, in words a manager would use.
export function stage(state: State, ticket: TicketId): string {
  const pr = prFor(state, ticket);
  const help = state.help[ticket];
  if (pr?.status === "open") {
    if (pr.ci?.status === "failed" && pr.ci.head === headVersion(pr)) return "pull request open, CI red";
    if (pr.reviews.some(r => r.author === "mentor" && r.verdict === "changes" && r.head === headVersion(pr))) return "pull request open, your mentor asked for changes";
    if (approvedNow(pr)) return "approved, ready to merge";
    return "pull request open, waiting for review";
  }
  if (help?.green) return "tests green, no pull request yet";
  if (help?.red) return "a failing test written, fix not done yet";
  if (state.repo.branch?.ticket === ticket) return branchChanges(state).length ? "changing code on the branch" : "branch started, no changes yet";
  if (investigated(state, ticket)) return "investigating, no branch yet";
  return "not started";
}

// ── The mentor's plan
// The ticket in hand: the branch's; then an incident today, because production can't wait;
// then the oldest ticket carried over from an earlier day; then today's. Reviews and the
// worked example are left out (they have no branch).
export function focusTicket(state: State): TicketId | null {
  if (state.repo.branch?.ticket) return state.repo.branch.ticket;
  const open = ticketsFor(state).filter(t => t.id !== "BAL-140" && t.id !== "PR-57" && ticketStatus(state, t.id) !== "done" && !(t.id === "INC-7" && state.incident.fixedBy === "swais"));
  const incident = open.find(t => t.kind === "incident" && t.day === state.day);
  if (incident) return incident.id;
  const carried = carryOver(state).filter(c => c.status === "open" && c.task.rule.kind === "merged").map(c => (c.task.rule as { ticket: TicketId }).ticket).find(t => open.some(o => o.id === t));
  if (carried) return carried;
  return (open.find(t => t.day === state.day) ?? open[open.length - 1])?.id ?? null;
}

// Which plan to show next to the code: the ticket in hand, when it has one.
export function guideTicket(state: State): TicketId | null {
  const t = focusTicket(state);
  return t && GUIDE_BY_TICKET[t] ? t : null;
}

// How much of the plan is open by default: all of it on the first ticket and on anything
// that carried over, the current step in week one, a button in week two.
export function guideMode(state: State, ticket: TicketId): "full" | "line" | "pill" {
  const chosen = state.help[ticket]?.open;
  if (chosen) return chosen;
  if (ticket === "BAL-141" || isCarried(state, ticket)) return "full";
  return TICKET_BY_ID[ticket].day <= 5 ? "line" : "pill";
}

// The mentor shows a fix only after the intern has tried (two test runs with changes), or when
// the ticket has carried over a day.
export const canShowFix = (state: State, ticket: TicketId) => isCarried(state, ticket) || (state.help[ticket]?.runs ?? 0) >= 2;

function seenMatch(state: State, pattern: string) {
  if (pattern.endsWith("*")) { const prefix = pattern.slice(0, -1); return state.seen.some(k => k.startsWith(prefix)); }
  return state.seen.includes(pattern);
}

// The code a ticket's checks look at: the branch while it's being worked on, else its pull
// request, else main.
export function filesFor(state: State, ticket: TicketId): Files {
  if (state.repo.branch?.ticket === ticket) return state.repo.work;
  const pr = prFor(state, ticket);
  return pr ? applySnapshot(state.repo.main, pr.head) : state.repo.main;
}

export function checkDone(state: State, ticket: TicketId, check: Check): boolean {
  switch (check.kind) {
    case "seen": return check.any.some(k => seenMatch(state, k));
    case "branch": return state.repo.branch?.ticket === ticket || Boolean(prFor(state, ticket));
    case "red": return Boolean(state.help[ticket]?.red);
    case "green": return Boolean(state.help[ticket]?.green);
    case "contains": { try { return new RegExp(check.pattern).test(filesFor(state, ticket)[check.path] ?? ""); } catch { return false; } }
    case "pr": return Boolean(prFor(state, ticket));
    case "merged": return ticketStatus(state, ticket) === "done";
    case "asked": return asked(state, ticket);
    case "notes": return state.notes.filter(n => n.ticket === ticket).length >= check.min;
    case "doc": { const d = state.docs[check.doc]; return check.state === "submitted" ? Boolean(d?.submittedAt) : check.state === "approved" ? Boolean(d?.approvedAt) : Boolean(d?.signedAt); }
    case "prSeen": return state.seenPrs.includes(check.pr);
    case "commented": return state.prs.find(p => p.number === check.pr)?.threads.some(t => t.author === "intern") ?? false;
    case "reviewed": return state.prs.find(p => p.number === check.pr)?.reviews.some(r => r.author === "intern") ?? false;
    case "replied": return taskDone(state, { id: "", title: "", detail: "", minutes: 0, open: { name: "today" }, rule: { kind: "replied", pr: check.pr } }, state.day);
    case "checkedOut": return state.repo.branch?.pr === check.pr || state.prs.some(p => p.number === check.pr && p.helper === "intern");
  }
}

export type StepState = { step: GuideStep; done: boolean; skipped: boolean };

// Every step's state. A step left behind while later ones are done counts as skipped, so the
// plan points at what's next rather than nagging; a finished ticket finishes its plan.
export function guideProgress(state: State, ticket: TicketId): { steps: StepState[]; current: number; done: number } {
  const guide = GUIDE_BY_TICKET[ticket];
  if (!guide) return { steps: [], current: -1, done: 0 };
  const finished = ticketStatus(state, ticket) === "done";
  const raw = guide.steps.map(step => finished || checkDone(state, ticket, step.check));
  const last = raw.lastIndexOf(true);
  const steps = guide.steps.map((step, i) => ({ step, done: raw[i], skipped: !raw[i] && i < last }));
  const current = steps.findIndex((x, i) => !x.done && i > last);
  return { steps, current, done: raw.filter(Boolean).length };
}
