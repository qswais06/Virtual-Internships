import type { ConsoleState, HelpEvent, Intern, ItemFacts, Permission, Role, WorkItem } from "./types";
import { PROGRAM_DAYS, PROGRAM_ITEMS } from "./program";

// Every number on the console comes from here. The rule from the measurement concept holds:
// several plain measures side by side, never one overall score, and nothing presented as a
// prediction of how someone will do in a job.

const DAY_MS = 86_400_000;

// ── Roles
export const ROLES: { id: Role; label: string; line: string }[] = [
  { id: "owner", label: "Owner", line: "Everything, including changing admins and the owner." },
  { id: "admin", label: "Admin", line: "Runs the program: interns, tasks, team and reports." },
  { id: "reviewer", label: "Reviewer", line: "Reviews work, messages interns and writes reports." },
  { id: "viewer", label: "Viewer", line: "Sees the dashboard and reports. Changes nothing." },
];
export const PERMISSIONS: { id: Permission; label: string; roles: Role[] }[] = [
  { id: "interns", label: "Add interns", roles: ["owner", "admin"] },
  { id: "tasks", label: "Add and remove tasks", roles: ["owner", "admin"] },
  { id: "message", label: "Message interns", roles: ["owner", "admin", "reviewer"] },
  { id: "review", label: "Mark work done and write reports", roles: ["owner", "admin", "reviewer"] },
  { id: "team", label: "Invite teammates and set roles", roles: ["owner", "admin"] },
];
export const roleLabel = (r: Role) => ROLES.find(x => x.id === r)!.label;

export function viewerOf(state: ConsoleState) { return state.members.find(m => m.id === state.viewer) ?? state.members[0]; }
export function can(state: ConsoleState, p: Permission) {
  const v = viewerOf(state);
  return Boolean(v) && PERMISSIONS.find(x => x.id === p)!.roles.includes(v.role);
}
export const NO_PERMISSION: Record<Permission, string> = {
  interns: "Only owners and admins can add interns.",
  tasks: "Only owners and admins can add or remove tasks.",
  message: "Viewers can read messages but not send them.",
  review: "Viewers can read reports but not change them.",
  team: "Only owners and admins can change the team.",
};

// ── Work items
export function allItems(state: ConsoleState): WorkItem[] {
  return [...PROGRAM_ITEMS, ...state.tasks].sort((a, b) => a.day - b.day || (a.source === b.source ? 0 : a.source === "program" ? -1 : 1));
}
export const assignedTo = (item: WorkItem, intern: Intern) => item.assigned === "all" || item.assigned.includes(intern.id);
export function itemsFor(state: ConsoleState, intern: Intern) { return allItems(state).filter(i => assignedTo(i, intern)); }
// The ticket number people use in conversation, or the title when the work has none.
export const itemCode = (item: WorkItem) => (item.source === "program" && !item.id.startsWith("DOC-") ? item.id : "");
export const itemName = (item: WorkItem) => itemCode(item) || item.title;

export type ItemStatus = "on_time" | "late" | "today" | "overdue" | "missed" | "handed" | "upcoming";
export const STATUS_LABEL: Record<ItemStatus, string> = { on_time: "On time", late: "Late", today: "Due today", overdue: "Overdue", missed: "Missed", handed: "Handed over", upcoming: "Not due yet" };

// The day an intern is measured against. Sample interns follow the cohort calendar. Real
// interns move at their own pace (a new day opens when they clock out), so their work is
// measured against the day they have reached, and falling behind the calendar is its own flag.
export const refDay = (state: ConsoleState, intern: Intern) => (intern.source === "sample" ? state.today : Math.max(1, intern.day));

export function factsFor(state: ConsoleState, intern: Intern, item: WorkItem): ItemFacts {
  if (item.source === "custom") {
    const day = state.done[item.id]?.[intern.id];
    return day ? { doneDay: day, evidence: "Marked done by a reviewer" } : {};
  }
  return intern.items[item.id] ?? {};
}

export function itemStatus(state: ConsoleState, intern: Intern, item: WorkItem): ItemStatus {
  const f = factsFor(state, intern, item);
  if (f.missed) return "missed";
  if (f.handed) return "handed";
  if (f.doneDay) return f.doneDay <= item.day ? "on_time" : "late";
  const ref = refDay(state, intern);
  if (item.day < ref) return "overdue";
  return item.day === ref ? "today" : "upcoming";
}

// ── How someone uses the mentor
export type HelpStyle = "independent" | "hints" | "asks" | "shown";
export const HELP_STYLE: Record<HelpStyle, { label: string; line: string }> = {
  independent: { label: "Mostly works it out", line: "Used the mentor rarely for the work delivered." },
  hints: { label: "Takes a hint, then does it", line: "Opens hints, then finishes the step on their own." },
  asks: { label: "Asks, then builds", line: "Asks the mentor questions and turns the answers into their own work." },
  shown: { label: "Leans on shown steps", line: "Often lets the mentor show the step. Check they can do it alone." },
};
export const HELP_KIND_LABEL: Record<HelpEvent["kind"], string> = { hint: "Hints opened", shown: "Steps shown", asked: "Questions asked", declared: "Outside AI declared" };

export function helpCounts(intern: Intern) {
  const c = { hint: 0, shown: 0, asked: 0, declared: 0 };
  for (const e of intern.help) c[e.kind]++;
  return c;
}

export function helpStyle(intern: Intern, worked: number): HelpStyle {
  const c = helpCounts(intern);
  const total = c.hint + c.shown + c.asked;
  if (total === 0 || total / Math.max(1, worked) < 0.8) return "independent";
  if (c.shown / total >= 0.4) return "shown";
  if (c.asked / total >= 0.5) return "asks";
  return "hints";
}

// ── One intern
export type InternStats = {
  items: { item: WorkItem; status: ItemStatus; facts: ItemFacts }[];
  delivered: number;
  due: number;
  onTime: number;
  late: number;
  overdue: number;
  missed: number;
  prs: number;
  firstTime: number;
  helpTotal: number;
  style: HelpStyle;
  standupsSent: number;
  standupsDue: number;
  idleDays: number;
  reasons: string[];
  state: "invited" | "finished" | "attention" | "on_track";
};

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function internStats(state: ConsoleState, intern: Intern, now = Date.now()): InternStats {
  const items = itemsFor(state, intern).map(item => ({ item, status: itemStatus(state, intern, item), facts: factsFor(state, intern, item) }));
  const count = (s: ItemStatus) => items.filter(x => x.status === s).length;
  const onTime = count("on_time"), late = count("late"), overdue = count("overdue"), missed = count("missed") + count("handed");
  const delivered = onTime + late;
  const due = items.filter(x => x.status !== "upcoming" && x.status !== "today").length + items.filter(x => x.status === "today" && x.facts.doneDay).length;
  const reviewed = items.filter(x => x.facts.reviewRounds !== undefined);
  const firstTime = reviewed.filter(x => x.facts.reviewRounds === 1).length;
  const ref = refDay(state, intern);
  const standupsDue = Math.max(0, ref - 1);
  const standupsSent = intern.standups.filter(s => s.day < ref).length;
  const idleDays = intern.lastActive ? (now - intern.lastActive) / DAY_MS : 0;
  const worked = delivered + overdue + items.filter(x => x.status === "today" && x.facts.stage && x.facts.stage !== "not started").length;
  const style = helpStyle(intern, worked);

  const reasons: string[] = [];
  if (intern.status === "invited") {
    const waited = Math.floor((now - intern.addedAt) / DAY_MS);
    if (waited >= 2) reasons.push(`Invited ${plural(waited, "day")} ago and not started`);
  } else if (intern.status === "active") {
    const late = items.filter(x => x.status === "overdue");
    if (late.length) reasons.push(`Overdue: ${late.map(x => `${itemName(x.item)} (${plural(ref - x.item.day, "day")})`).join(", ")}`);
    if (intern.source === "server" && state.today - ref >= 2) reasons.push(`On day ${ref} while the cohort calendar is on day ${state.today}`);
    if (idleDays >= 2) reasons.push(`No activity for ${plural(Math.floor(idleDays), "day")}`);
    if (standupsDue - standupsSent >= 2) reasons.push(`Missed ${standupsDue - standupsSent} daily updates`);
    const shownBy = new Map<string, number>();
    for (const e of intern.help) if (e.kind === "shown" && e.item) shownBy.set(e.item, (shownBy.get(e.item) ?? 0) + 1);
    for (const [id, n] of shownBy) {
      const it = items.find(x => x.item.id === id)?.item;
      if (n >= 3) reasons.push(`The mentor showed ${n} steps on ${it ? itemName(it) : id}`);
    }
  }
  const status = intern.status === "invited" ? "invited" : intern.status === "finished" ? "finished" : reasons.length ? "attention" : "on_track";
  return {
    items, delivered, due, onTime, late, overdue, missed, prs: reviewed.length, firstTime,
    helpTotal: intern.help.length, style, standupsSent, standupsDue, idleDays, reasons, state: status,
  };
}

export const sentence = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);
export const ratio = (n: number, d: number) => (d ? `${n} of ${d}` : "None yet");

// ── Seven skills: what the work shows. Reviewers give the rating; the console gives evidence.
export const SKILLS = [
  { id: "framing", label: "Framing the problem" },
  { id: "evidence", label: "Evidence and data" },
  { id: "ai", label: "Judgment with AI" },
  { id: "quality", label: "Quality" },
  { id: "communication", label: "Communication" },
  { id: "feedback", label: "Improving after feedback" },
  { id: "ownership", label: "Ownership" },
] as const;

export function skillEvidence(intern: Intern, s: InternStats): Record<string, string> {
  const c = helpCounts(intern);
  return {
    framing: intern.requests ? `Asked teammates for missing facts, with a reason, ${plural(intern.requests, "time")}.` : "Has not asked teammates for missing facts yet.",
    evidence: intern.notes ? `Pinned ${plural(intern.notes, "note")} from code, logs and tests to tickets.` : "No notes pinned to tickets yet.",
    ai: `${HELP_STYLE[s.style].label}: ${plural(c.hint, "hint")}, ${plural(c.shown, "shown step")}, ${plural(c.asked, "question")}${c.declared ? `, ${c.declared} outside AI declared` : ""}.`,
    quality: s.prs ? `${s.firstTime} of ${plural(s.prs, "pull request")} approved without changes.` : "No pull requests reviewed yet.",
    communication: s.standupsDue ? `Sent ${s.standupsSent} of ${s.standupsDue} daily updates.` : "No daily updates due yet.",
    feedback: intern.threads.received ? `Answered ${intern.threads.answered} of ${plural(intern.threads.received, "review comment")}.` : "No review comments received yet.",
    ownership: s.late + s.overdue + s.missed === 0 ? (s.delivered ? "Everything delivered on time so far." : "Nothing due yet.") : [s.late && `${s.late} delivered late`, s.overdue && `${s.overdue} overdue`, s.missed && `${s.missed} missed or handed over`].filter(Boolean).join(", ") + ".",
  };
}

// A plain summary for the report, written from the numbers only.
export function summaryLine(intern: Intern, s: InternStats) {
  const first = intern.name.split(" ")[0];
  if (intern.status === "invited") return `${first} has not started the internship yet.`;
  const parts = [`${first} delivered ${s.delivered} of ${plural(s.due, "piece")} of work due so far, ${s.onTime} on time.`];
  if (s.prs) parts.push(`${s.firstTime} of ${plural(s.prs, "pull request")} were approved without changes.`);
  parts.push(`With the mentor: ${HELP_STYLE[s.style].label.toLowerCase()}.`);
  if (s.overdue) parts.push(`${plural(s.overdue, "item")} ${s.overdue === 1 ? "is" : "are"} overdue.`);
  return parts.join(" ");
}

// ── The cohort
export function cohortStats(state: ConsoleState, interns: Intern[], now = Date.now()) {
  const rows = interns.map(i => ({ intern: i, stats: internStats(state, i, now) }));
  const working = rows.filter(r => r.intern.status !== "invited");
  const sum = (f: (s: InternStats) => number) => working.reduce((a, r) => a + f(r.stats), 0);
  const styles: Record<HelpStyle, number> = { independent: 0, hints: 0, asks: 0, shown: 0 };
  for (const r of working) styles[r.stats.style]++;
  return {
    rows,
    total: interns.length,
    working: working.length,
    invited: rows.length - working.length,
    onTrack: working.filter(r => r.stats.state === "on_track" || r.stats.state === "finished").length,
    attention: rows.filter(r => r.stats.state === "attention" || (r.stats.state === "invited" && r.stats.reasons.length)),
    onTime: sum(s => s.onTime),
    delivered: sum(s => s.delivered),
    firstTime: sum(s => s.firstTime),
    prs: sum(s => s.prs),
    styles,
  };
}

export function itemBreakdown(state: ConsoleState, interns: Intern[], item: WorkItem) {
  const counts: Record<ItemStatus, number> = { on_time: 0, late: 0, today: 0, overdue: 0, missed: 0, handed: 0, upcoming: 0 };
  const people = interns.filter(i => i.status !== "invited" && assignedTo(item, i));
  for (const i of people) counts[itemStatus(state, i, item)]++;
  return { counts, total: people.length };
}

export const dayLabel = (state: ConsoleState, day: number) => {
  const d = new Date(state.startedAt);
  let n = 1;
  while (n < day) { d.setDate(d.getDate() + 1); if (d.getDay() !== 5 && d.getDay() !== 6) n++; }
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

export const ago = (at: number, now = Date.now()) => {
  if (!at) return "Never";
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 2) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(m / 1440);
  return d <= 1 ? "Yesterday" : `${d} days ago`;
};

export { PROGRAM_DAYS };

// How many days this cohort runs: the program's ten, plus any extra day a company added.
export const daysOf = (state: ConsoleState) => Math.max(state.days ?? PROGRAM_DAYS, PROGRAM_DAYS);
export const MAX_DAYS = 30;
