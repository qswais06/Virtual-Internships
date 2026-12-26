"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import { HISTORY, INITIAL_MAIN, type Commit, type Files } from "./content/repo";
import { AUTHORED_PRS, INC7_HANDOFF, PR57_FOLLOW_UP, type AuthoredPR } from "./content/prs";
import type { PersonId } from "./content/people";
import type { TicketId } from "./content/tickets";
import { DAYS, type DocKind, type Film } from "./content/program";
import { DAY_MESSAGES, HANDOFF_MESSAGE, WELCOME_MESSAGES } from "./content/events";
import { INCIDENT } from "./content/logs";
import { changedPaths, merge3 } from "./lib/diff";
import type { TestResult } from "./runtime/sandbox";

// Browser state for the engineering internship. Like the SWAT internship there are two
// stores: the intern's persisted workspace, and an in memory sandbox that narrated
// walkthroughs drive. The repository is modelled the way git presents it to a team: main,
// one working branch, pull requests with CI, reviews and threads, and merges into main.

export const STORAGE_KEY = "balesh:career-lab:tech-internship:v1";

export type Author = PersonId | "intern";
export type ThreadKind = "blocking" | "suggestion" | "question" | "nit" | "praise";
export type Mode = "ai" | "guide";
export type Reply = { id: string; author: Author; body: string; at: number; mode?: Mode };
export type Thread = { id: string; path: string; line: number; author: Author; kind: ThreadKind; body: string; at: number; replies: Reply[]; resolved?: boolean; issue?: string; draft?: boolean; quote?: string };
export type ReviewEvent = { id: string; author: Author; verdict: "approve" | "changes" | "comment"; body: string; at: number; mode: Mode; head: string };
export type CiRun = { status: "running" | "passed" | "failed"; results: TestResult[]; loadErrors: { file: string; error: string }[]; head: string; at: number; suites: string[]; timedOut?: string };
export type Snapshot = Record<string, string | null>;
export type PR = {
  number: number; title: string; body: string; author: Author; helper?: "intern"; ticket?: TicketId; branch: string;
  base: Snapshot; head: Snapshot; status: "open" | "merged" | "closed"; draft?: boolean;
  ci?: CiRun; reviews: ReviewEvent[]; threads: Thread[]; conversation: Reply[];
  openedDay: number; mergedDay?: number; mergedAt?: string; approvedBy?: Author;
};
// start is the working copy when the branch began: main for a new branch, the pull request
// for one checked out from a teammate. "What you changed" is measured from it.
export type Branch = { name: string; ticket?: TicketId; base: Files; pr?: number; start?: Files };
export type Repo = { main: Files; commits: Commit[]; work: Files; branch: Branch | null };
export type Note = { id: string; ticket: TicketId; kind: "code" | "log" | "text" | "test"; quote: string; source: string; note: string; at: number; day: number };
export type ChatMsg = { id: string; role: "intern" | "mentor"; text: string; at: number; mode: Mode };
export type Message = { id: string; thread: PersonId; from: Author; text: string; at: number; day: number; attachments?: string[]; request?: { ticket: TicketId | ""; need: string; why: string } };
export type Doc = { fields: Record<string, string>; updatedAt: number; submittedAt?: number; comments?: { text: string; mode: Mode; at: number }; approvedAt?: number; signedAt?: number; drafted?: Mode };
export type Eod = { fields: Record<string, string>; at: number; reply?: { text: string; mode: Mode; at: number } };
export type Pending = { id: string; dueAt?: number; dueDay?: number; message?: Omit<Message, "id" | "at" | "day">; actions?: Action[]; unlessPr?: TicketId };
// How the mentor's plan for a ticket has been used: which hints were opened, which steps he
// showed, how often the tests ran on its branch, and the last red and green runs.
export type Help = { open?: "full" | "line" | "pill"; hints: string[]; shown: string[]; runs: number; red?: number; green?: number };

// The team room and the deeper ticket: what the intern wrote to reproduce a bug, tickets marked
// blocked on a person, votes on team decisions, the #team channel, the daily huddle, help used
// outside this workspace, and when the bell was last read. All optional, so older saves load.
export type Repro = { steps: string; expect: string; actual: string; seen: boolean };
export type ChannelMsg = { id: string; from: Author; text: string; at: number; day: number };
export type Room = {
  repro?: Partial<Record<TicketId, Repro>>;
  blocked?: Partial<Record<TicketId, { who: PersonId; why: string }>>;
  votes?: Record<string, { option: string; why: string; at: number; day: number }>;
  channel?: ChannelMsg[];
  huddle?: Record<number, { text: string; at: number }>;
  declared?: { text: string; at: number; day: number }[];
  bellRead?: number;
  told?: string[];
};

export type State = {
  v: 1;
  day: number;
  started: Record<number, number>;
  clockedOut: Record<number, number>;
  pacing: "self" | "calendar";
  welcomed?: boolean;
  ai?: boolean;
  films: Partial<Record<Film, number>>;
  cards?: number;
  heard: number[];
  repo: Repo;
  prs: PR[];
  seenPrs: number[];
  notes: Note[];
  chats: Record<string, ChatMsg[]>;
  messages: Message[];
  pending: Pending[];
  received: string[];
  unread: PersonId[];
  coffee: PersonId[];
  docs: Partial<Record<DocKind, Doc>>;
  eod: Record<number, Eod>;
  incident: { openedAt?: number; fixedAt?: number; fixPr?: number; fixedBy?: "intern" | "swais" };
  runs: number;
  seen: string[];
  help: Partial<Record<TicketId, Help>>;
  room?: Room;
  // The company running the cohort, if the intern joined one: starter files already added
  // (task ids), its tasks, which of them have arrived, and how many days the cohort runs.
  company?: { applied: string[]; name?: string; days?: number; tasks?: CompanyTask[]; delivered?: string[] };
};

export type CompanyTask = { id: string; code: string; title: string; kind: string; day: number; summary: string; doneDay: number | null };

export type Action =
  | { type: "welcome" }
  | { type: "room"; patch: Partial<Room> }
  | { type: "film"; film: Film }
  | { type: "cards" }
  | { type: "heard"; day: number }
  | { type: "startBranch"; name: string; ticket?: TicketId }
  | { type: "edit"; path: string; content: string }
  | { type: "createFile"; path: string; content: string }
  | { type: "deleteFile"; path: string }
  | { type: "revertFile"; path: string }
  | { type: "syncMain" }
  | { type: "discardBranch" }
  | { type: "checkoutPr"; number: number }
  | { type: "openPr"; title: string; body: string; number?: number; author?: Author }
  | { type: "pushPr"; number: number }
  | { type: "ci"; number: number; run: CiRun }
  | { type: "review"; number: number; event: ReviewEvent; publish?: boolean }
  | { type: "thread"; number: number; thread: Thread }
  | { type: "threadEdit"; number: number; thread: string; patch: Partial<Pick<Thread, "body" | "kind">> }
  | { type: "threadRemove"; number: number; thread: string }
  | { type: "threadReply"; number: number; thread: string; reply: Reply }
  | { type: "resolve"; number: number; thread: string; resolved: boolean }
  | { type: "prComment"; number: number; reply: Reply }
  | { type: "prPatch"; number: number; patch: Partial<Pick<PR, "title" | "body" | "draft">> }
  | { type: "closePr"; number: number }
  | { type: "seenPr"; number: number }
  | { type: "merge"; number: number; at: number; when?: string }
  | { type: "note"; note: Note }
  | { type: "noteUpdate"; id: string; note: string }
  | { type: "noteRemove"; id: string }
  | { type: "chat"; key: string; msg: ChatMsg }
  | { type: "send"; message: Message; coffee?: PersonId }
  | { type: "schedule"; pending: Pending[] }
  | { type: "unschedule"; ids: string[] }
  | { type: "deliver"; ids: string[]; now: number }
  | { type: "readThread"; thread: PersonId }
  | { type: "doc"; doc: DocKind; patch: Partial<Doc>; fields?: Record<string, string> }
  | { type: "incident"; patch: Partial<State["incident"]> }
  | { type: "ran" }
  | { type: "seen"; keys: string[] }
  | { type: "help"; ticket: TicketId; patch: Partial<Help> }
  | { type: "helpRun"; ticket: TicketId; red: boolean; green: boolean; at: number }
  | { type: "eod"; day: number; entry: Eod }
  | { type: "eodReply"; day: number; reply: NonNullable<Eod["reply"]> }
  | { type: "advance"; now: number }
  | { type: "jump"; day: number; now: number }
  | { type: "pacing"; pacing: State["pacing"] }
  | { type: "ai"; on: boolean }
  | { type: "companySync"; name: string; days: number; tasks: CompanyTask[]; now: number }
  | { type: "companyFiles"; task: string; title: string; from: string; files: { path: string; content: string }[]; at: number }
  | { type: "replace"; state: State };

let counter = 0;
export function newId(prefix: string) { counter = (counter + 1) % 1e6; return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }
export const clock = () => Date.now();

export function versionOf(snapshot: Snapshot | Files) {
  let h = 5381;
  for (const key of Object.keys(snapshot).sort()) {
    const s = `${key}\u0000${snapshot[key] ?? "\u0001"}`;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export const applySnapshot = (files: Files, snapshot: Snapshot): Files => {
  const out = { ...files };
  for (const [path, content] of Object.entries(snapshot)) { if (content === null) delete out[path]; else out[path] = content; }
  return out;
};

const pick = (files: Files, paths: string[]): Snapshot => Object.fromEntries(paths.map(p => [p, files[p] ?? null]));
const uniq = <T,>(list: T[]) => [...new Set(list)];
const timeLabel = (day: number, at: number) => {
  const d = DAYS[Math.max(0, Math.min(9, day - 1))];
  const t = new Date(at);
  return `${d.weekday.slice(0, 3)} ${Number(d.date.slice(8))} Oct, ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};
const shortHash = (seed: string) => { let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0; return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7); };

function authoredPr(a: AuthoredPR, merged: boolean): PR {
  const base: Snapshot = Object.fromEntries(a.changes.map(c => [c.path, c.before]));
  const head: Snapshot = Object.fromEntries(a.changes.map(c => [c.path, c.after]));
  return {
    number: a.number, title: a.title, body: a.body, author: a.author, ticket: a.ticket, branch: a.branch, base, head,
    status: merged ? "merged" : "open", draft: a.draft, reviews: a.approvedBy && merged ? [{ id: `rv-${a.number}`, author: a.approvedBy, verdict: "approve", body: "", at: 0, mode: "guide", head: versionOf(head) }] : [],
    threads: (a.threads ?? []).map((t, i) => ({ id: `t-${a.number}-${i}`, path: t.path, line: t.line, author: t.author, kind: t.kind, body: t.body, at: 0, replies: [], quote: (head[t.path] ?? "").split("\n")[t.line - 1] })),
    conversation: (a.conversation ?? []).map((c, i) => ({ id: `c-${a.number}-${i}`, author: c.author, body: c.body, at: 0 })),
    openedDay: a.opensDay, mergedDay: merged ? a.mergedDay : undefined, mergedAt: merged ? a.mergedAt : undefined, approvedBy: merged ? a.approvedBy : undefined,
  };
}

function mergeAuthored(state: State, a: AuthoredPR): State {
  const changes = a.number === 57 ? [...a.changes, ...PR57_FOLLOW_UP] : a.changes;
  const main = { ...state.repo.main };
  const before = { ...state.repo.main };
  for (const c of changes) { if (c.after === null) delete main[c.path]; else main[c.path] = c.after; }
  const paths = uniq(changes.map(c => c.path));
  const day = DAYS[Math.max(0, (a.mergedDay ?? state.day) - 1)];
  const when = `${day.weekday.slice(0, 3)} ${Number(day.date.slice(8))} Oct, ${a.mergedAt?.split(" ")[1] ?? "09:00"}`;
  const commit: Commit = { id: shortHash(`${a.number}${a.title}`), message: `${a.title} (#${a.number})`, author: a.author, when, day: a.mergedDay ?? state.day, pr: a.number, changes: paths.map(p => ({ path: p, before: before[p] ?? null, after: main[p] ?? null })) };
  const existing = state.prs.find(p => p.number === a.number);
  const original = existing ?? authoredPr(a, true);
  const head = a.number === 57 ? { ...original.head, ...Object.fromEntries(PR57_FOLLOW_UP.map(c => [c.path, c.after])) } : original.head;
  const merged: PR = { ...original, head, status: "merged", mergedDay: a.mergedDay, mergedAt: when, approvedBy: a.approvedBy };
  if (a.approvedBy && !merged.reviews.some(r => r.verdict === "approve" && r.author === a.approvedBy)) merged.reviews = [...merged.reviews, { id: `rv-${a.number}`, author: a.approvedBy, verdict: "approve", body: a.number === 57 ? "Looks good to me. The rounding question can be a follow up." : "", at: Date.now(), mode: "guide", head: versionOf(merged.head) }];
  return { ...state, repo: { ...state.repo, main, commits: [...state.repo.commits, commit], work: state.repo.branch ? state.repo.work : main }, prs: existing ? state.prs.map(p => (p.number === a.number ? merged : p)) : [...state.prs, merged] };
}

// Production doesn't wait. If the intern's INC-7 fix hasn't merged by the end of day 7, Qais
// ships his own when he's off the call with the provider, and the postmortem stays theirs.
function handOffIncident(state: State, now: number): State {
  if (state.prs.some(p => p.ticket === "INC-7" && p.status === "merged")) return state;
  const number = Math.max(61, ...state.prs.map(p => p.number)) + 1;
  let next = mergeAuthored(state, { ...INC7_HANDOFF, number });
  const fixedAt = INCIDENT.handoff;
  next = { ...next, incident: { ...next.incident, fixedAt, fixPr: number, fixedBy: "swais" } };
  next = {
    ...next,
    prs: next.prs.map(p => (p.ticket === "INC-7" && p.status === "open" && p.author === "intern" ? { ...p, conversation: [...p.conversation, { id: `c-handoff-${p.number}`, author: "swais" as const, body: `I shipped a fix at 11:12 (#${number}) so students could pay again. Compare it with yours: if yours adds something, pull main and keep the extra tests; otherwise close this one. Thank you for the first look this morning.`, at: now }] } : p)),
  };
  if (!next.messages.some(m => m.id === HANDOFF_MESSAGE.id)) {
    next = { ...next, messages: [...next.messages, { id: HANDOFF_MESSAGE.id, thread: HANDOFF_MESSAGE.thread, from: HANDOFF_MESSAGE.thread, text: HANDOFF_MESSAGE.text.replace("#NN", `#${number}`), at: now, day: 7 }], unread: uniq([...next.unread, HANDOFF_MESSAGE.thread]) };
  }
  return next;
}

// What arrives when a workday starts: teammates' pull requests, merges and messages.
function arrive(state: State, now: number): State {
  let next = state;
  for (const a of AUTHORED_PRS) {
    const present = next.prs.find(p => p.number === a.number);
    if (a.opensDay <= next.day && !present) next = { ...next, prs: [...next.prs, authoredPr(a, false)] };
    const pr = next.prs.find(p => p.number === a.number);
    if (pr && pr.status === "open" && a.mergedDay !== undefined && a.mergedDay <= next.day) next = mergeAuthored(next, a);
  }
  if (next.day >= 8) next = handOffIncident(next, now);
  const due = DAY_MESSAGES.filter(m => m.day <= next.day && !next.messages.some(x => x.id === m.id));
  if (due.length) {
    next = {
      ...next,
      messages: [...next.messages, ...due.map(m => ({ id: m.id, thread: m.thread, from: m.thread, text: m.text, at: now, day: m.day, attachments: m.attachments }))],
      unread: uniq([...next.unread, ...due.map(m => m.thread)]),
      received: uniq([...next.received, ...due.flatMap(m => m.attachments ?? [])]),
    };
  }
  const byDay = next.pending.filter(p => p.dueDay !== undefined && p.dueDay <= next.day);
  return byDay.length ? reducer(next, { type: "deliver", ids: byDay.map(p => p.id), now }) : next;
}

// The internship's ten days, plus any day the company added.
export const totalDays = (state: Pick<State, "company">) => Math.max(10, state.company?.days ?? 10);

// Company tasks arrive on their day, the way teammates' tickets do: a message from the manager
// and a stop on that day's route. Tasks for later days stay out of sight until then.
function deliverCompany(state: State, now: number): State {
  const c = state.company;
  if (!c?.tasks?.length) return state;
  const due = c.tasks.filter(t => t.day <= state.day && !(c.delivered ?? []).includes(t.id));
  if (!due.length) return state;
  const messages: Message[] = due.map(t => ({
    id: `company-${t.id}`, thread: "manager", from: "manager", at: now, day: state.day,
    text: `New work from ${c.name ?? "the company"}: "${t.title}" (${t.code}). It's on your board and on today's route${t.day < state.day ? "" : `, due today`}. Open it for the full brief.`,
  }));
  return {
    ...state,
    messages: [...state.messages, ...messages],
    unread: uniq([...state.unread, "manager" as PersonId]),
    company: { ...c, delivered: [...(c.delivered ?? []), ...due.map(t => t.id)] },
  };
}

export function initialState(now = 0): State {
  const base: State = {
    v: 1, day: 1, started: now ? { 1: now } : {}, clockedOut: {}, pacing: "self", films: {}, heard: [],
    repo: { main: { ...INITIAL_MAIN }, commits: [...HISTORY], work: { ...INITIAL_MAIN }, branch: null },
    prs: AUTHORED_PRS.filter(a => a.number === 61).map(a => authoredPr(a, true)), seenPrs: [], notes: [], chats: {},
    messages: WELCOME_MESSAGES.map(m => ({ id: m.id, thread: m.thread, from: m.thread, text: m.text, at: now, day: 1 })), pending: [], received: [], unread: uniq(WELCOME_MESSAGES.map(m => m.thread)), coffee: [],
    docs: {}, eod: {}, incident: {}, runs: 0, seen: [], help: {},
  };
  return arrive(base, now);
}

function updatePr(state: State, number: number, fn: (pr: PR) => PR): State {
  return { ...state, prs: state.prs.map(p => (p.number === number ? fn(p) : p)) };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "welcome": return { ...state, welcomed: true };
    case "film": return { ...state, films: { ...state.films, [action.film]: state.films[action.film] ?? Date.now() } };
    case "cards": return state.cards ? state : { ...state, cards: Date.now() };
    case "heard": return state.heard.includes(action.day) ? state : { ...state, heard: [...state.heard, action.day] };

    case "startBranch": {
      if (state.repo.branch) return state;
      return { ...state, repo: { ...state.repo, branch: { name: action.name, ticket: action.ticket, base: { ...state.repo.main }, start: { ...state.repo.main } }, work: { ...state.repo.main } } };
    }
    case "edit": {
      if (!state.repo.branch || state.repo.work[action.path] === action.content) return state;
      return { ...state, repo: { ...state.repo, work: { ...state.repo.work, [action.path]: action.content } } };
    }
    case "createFile": {
      if (!state.repo.branch || state.repo.work[action.path] !== undefined) return state;
      return { ...state, repo: { ...state.repo, work: { ...state.repo.work, [action.path]: action.content } } };
    }
    case "deleteFile": {
      if (!state.repo.branch || state.repo.work[action.path] === undefined) return state;
      const work = { ...state.repo.work };
      delete work[action.path];
      return { ...state, repo: { ...state.repo, work } };
    }
    case "revertFile": {
      const branch = state.repo.branch;
      if (!branch) return state;
      const work = { ...state.repo.work };
      if (branch.base[action.path] === undefined) delete work[action.path]; else work[action.path] = branch.base[action.path];
      return { ...state, repo: { ...state.repo, work } };
    }
    case "syncMain": {
      const branch = state.repo.branch;
      if (!branch) return { ...state, repo: { ...state.repo, work: { ...state.repo.main } } };
      const paths = uniq([...Object.keys(branch.base), ...Object.keys(state.repo.work), ...Object.keys(state.repo.main)]);
      const work: Files = {};
      for (const p of paths) {
        const base = branch.base[p], ours = state.repo.work[p], theirs = state.repo.main[p];
        if (ours === base) { if (theirs !== undefined) work[p] = theirs; continue; }
        if (theirs === base || ours === theirs) { if (ours !== undefined) work[p] = ours; continue; }
        if (ours === undefined || theirs === undefined) { work[p] = (ours ?? theirs)!; continue; }
        work[p] = merge3(base ?? "", ours, theirs).text;
      }
      return { ...state, repo: { ...state.repo, work, branch: { ...branch, base: { ...state.repo.main } } } };
    }
    case "discardBranch": {
      const branch = state.repo.branch;
      if (!branch) return state;
      return { ...state, repo: { ...state.repo, branch: null, work: { ...state.repo.main } } };
    }
    case "checkoutPr": {
      const pr = state.prs.find(p => p.number === action.number);
      if (!pr || pr.status !== "open" || state.repo.branch) return state;
      const work = applySnapshot(state.repo.main, pr.head);
      return { ...state, repo: { ...state.repo, branch: { name: pr.branch, ticket: pr.ticket, base: { ...state.repo.main }, pr: pr.number, start: work }, work } };
    }
    case "openPr": {
      const branch = state.repo.branch;
      if (!branch || branch.pr) return state;
      const paths = changedPaths(branch.base, state.repo.work);
      if (!paths.length) return state;
      const number = action.number ?? Math.max(61, ...state.prs.map(p => p.number)) + 1;
      if (state.prs.some(p => p.number === number)) return state;
      const pr: PR = { number, title: action.title, body: action.body, author: action.author ?? "intern", ticket: branch.ticket, branch: branch.name, base: pick(branch.base, paths), head: pick(state.repo.work, paths), status: "open", reviews: [], threads: [], conversation: [], openedDay: state.day };
      return { ...state, prs: [...state.prs, pr], repo: { ...state.repo, branch: { ...branch, pr: number } } };
    }
    case "pushPr": {
      const branch = state.repo.branch;
      if (!branch || branch.pr !== action.number) return state;
      const paths = changedPaths(branch.base, state.repo.work);
      return updatePr(state, action.number, pr => ({ ...pr, base: pick(branch.base, paths), head: pick(state.repo.work, paths), ci: undefined, helper: pr.author === "intern" ? pr.helper : "intern" }));
    }
    case "ci": return updatePr(state, action.number, pr => ({ ...pr, ci: action.run }));
    case "review": {
      return updatePr(state, action.number, pr => ({
        ...pr,
        reviews: [...pr.reviews, action.event],
        threads: action.publish ? pr.threads.map(t => (t.draft ? { ...t, draft: false, at: action.event.at } : t)) : pr.threads,
      }));
    }
    case "thread": return updatePr(state, action.number, pr => ({ ...pr, threads: [...pr.threads, action.thread] }));
    case "threadEdit": return updatePr(state, action.number, pr => ({ ...pr, threads: pr.threads.map(t => (t.id === action.thread ? { ...t, ...action.patch } : t)) }));
    case "threadRemove": return updatePr(state, action.number, pr => ({ ...pr, threads: pr.threads.filter(t => t.id !== action.thread) }));
    case "threadReply": return updatePr(state, action.number, pr => ({ ...pr, threads: pr.threads.map(t => (t.id === action.thread ? { ...t, replies: [...t.replies, action.reply] } : t)) }));
    case "resolve": return updatePr(state, action.number, pr => ({ ...pr, threads: pr.threads.map(t => (t.id === action.thread ? { ...t, resolved: action.resolved } : t)) }));
    case "prComment": return updatePr(state, action.number, pr => ({ ...pr, conversation: [...pr.conversation, action.reply] }));
    case "prPatch": return updatePr(state, action.number, pr => ({ ...pr, ...action.patch }));
    case "closePr": {
      const pr = state.prs.find(p => p.number === action.number);
      if (!pr || pr.status !== "open" || pr.author !== "intern") return state;
      const next = updatePr(state, action.number, p => ({ ...p, status: "closed" }));
      const branch = next.repo.branch;
      return branch?.pr === action.number ? { ...next, repo: { ...next.repo, branch: { ...branch, pr: undefined } } } : next;
    }
    case "seenPr": return state.seenPrs.includes(action.number) ? state : { ...state, seenPrs: [...state.seenPrs, action.number] };
    case "merge": {
      const pr = state.prs.find(p => p.number === action.number);
      if (!pr || pr.status !== "open") return state;
      const before = { ...state.repo.main };
      const main = applySnapshot(state.repo.main, pr.head);
      const paths = Object.keys(pr.head);
      const author = pr.author;
      const commit: Commit = { id: shortHash(`${pr.number}${action.at}`), message: `${pr.title} (#${pr.number})`, author, when: action.when ?? timeLabel(state.day, action.at), day: state.day, pr: pr.number, changes: paths.map(p => ({ path: p, before: before[p] ?? null, after: main[p] ?? null })) };
      const onBranch = state.repo.branch?.pr === pr.number;
      const next = updatePr(state, pr.number, p => ({ ...p, status: "merged", mergedDay: state.day, mergedAt: commit.when }));
      return { ...next, repo: { ...next.repo, main, commits: [...next.repo.commits, commit], branch: onBranch ? null : next.repo.branch, work: onBranch ? { ...main } : next.repo.work } };
    }

    case "note": return { ...state, notes: [...state.notes, action.note] };
    case "noteUpdate": return { ...state, notes: state.notes.map(n => (n.id === action.id ? { ...n, note: action.note } : n)) };
    case "noteRemove": return { ...state, notes: state.notes.filter(n => n.id !== action.id) };
    case "chat": return { ...state, chats: { ...state.chats, [action.key]: [...(state.chats[action.key] ?? []), action.msg].slice(-80) } };
    case "send": return { ...state, messages: [...state.messages, action.message], coffee: action.coffee && !state.coffee.includes(action.coffee) ? [...state.coffee, action.coffee] : state.coffee };
    case "schedule": return action.pending.length ? { ...state, pending: [...state.pending, ...action.pending] } : state;
    case "unschedule": return { ...state, pending: state.pending.filter(p => !action.ids.includes(p.id)) };
    case "deliver": {
      const due = state.pending.filter(p => action.ids.includes(p.id));
      if (!due.length) return state;
      let next: State = { ...state, pending: state.pending.filter(p => !action.ids.includes(p.id)) };
      for (const p of due) {
        if (p.unlessPr && next.prs.some(pr => pr.ticket === p.unlessPr && (pr.author === "intern" || pr.helper === "intern"))) continue;
        if (p.message) {
          const m: Message = { ...p.message, id: `msg-${p.id}`, at: action.now, day: next.day };
          next = { ...next, messages: [...next.messages, m], unread: uniq([...next.unread, m.thread]), received: uniq([...next.received, ...(m.attachments ?? [])]) };
        }
        for (const a of p.actions ?? []) next = reducer(next, a);
      }
      return next;
    }
    case "readThread": return state.unread.includes(action.thread) ? { ...state, unread: state.unread.filter(t => t !== action.thread) } : state;
    case "doc": {
      const current: Doc = state.docs[action.doc] ?? { fields: {}, updatedAt: 0 };
      const fields = action.fields ? { ...current.fields, ...action.fields } : current.fields;
      const content = Boolean(action.fields);
      const next: Doc = { ...current, ...action.patch, fields, updatedAt: Date.now() };
      if (content && current.signedAt && action.patch.signedAt === undefined) next.signedAt = undefined;
      return { ...state, docs: { ...state.docs, [action.doc]: next } };
    }
    case "incident": return { ...state, incident: { ...state.incident, ...action.patch } };
    case "ran": return { ...state, runs: state.runs + 1 };
    case "seen": {
      const fresh = action.keys.filter(k => k && !state.seen.includes(k));
      return fresh.length ? { ...state, seen: [...state.seen, ...fresh].slice(-600) } : state;
    }
    case "help": {
      const current: Help = state.help[action.ticket] ?? { hints: [], shown: [], runs: 0 };
      return { ...state, help: { ...state.help, [action.ticket]: { ...current, ...action.patch } } };
    }
    case "helpRun": {
      const current: Help = state.help[action.ticket] ?? { hints: [], shown: [], runs: 0 };
      return { ...state, help: { ...state.help, [action.ticket]: { ...current, runs: current.runs + 1, red: action.red ? action.at : current.red, green: action.green ? action.at : current.green } } };
    }
    case "eod": return { ...state, eod: { ...state.eod, [action.day]: action.entry }, clockedOut: { ...state.clockedOut, [action.day]: action.entry.at } };
    case "eodReply": {
      const entry = state.eod[action.day];
      return entry ? { ...state, eod: { ...state.eod, [action.day]: { ...entry, reply: action.reply } } } : state;
    }
    case "advance": {
      if (state.day >= totalDays(state) || !state.clockedOut[state.day]) return state;
      return deliverCompany(arrive({ ...state, day: state.day + 1, started: { ...state.started, [state.day + 1]: action.now } }, action.now), action.now);
    }
    case "jump": {
      const day = Math.max(1, Math.min(totalDays(state), action.day));
      return deliverCompany(arrive({ ...state, day, started: { ...state.started, [day]: state.started[day] ?? action.now } }, action.now), action.now);
    }
    case "room": return { ...state, room: { ...(state.room ?? {}), ...action.patch } };
    case "pacing": return { ...state, pacing: action.pacing };
    case "ai": return { ...state, ai: action.on };
    // A company task's starter files land on main as a commit from the company, the way a
    // teammate's change would. Work in progress on a branch is left alone; pulling main brings them in.
    case "companySync": {
      const company = { ...(state.company ?? { applied: [] }), name: action.name, days: Math.max(10, action.days), tasks: action.tasks };
      return deliverCompany({ ...state, company }, action.now);
    }
    case "companyFiles": {
      if (state.company?.applied.includes(action.task) || !action.files.length) return state;
      const before = { ...state.repo.main };
      const main = { ...state.repo.main };
      for (const f of action.files) main[f.path] = f.content;
      const commit: Commit = {
        id: shortHash(`${action.task}${action.at}`), message: `Starter files for "${action.title}"`, author: action.from,
        when: timeLabel(state.day, action.at), day: state.day, changes: action.files.map(f => ({ path: f.path, before: before[f.path] ?? null, after: f.content })),
      };
      return {
        ...state,
        repo: { ...state.repo, main, commits: [...state.repo.commits, commit], work: state.repo.branch ? state.repo.work : { ...main } },
        company: { ...(state.company ?? {}), applied: [...(state.company?.applied ?? []), action.task] },
      };
    }
    case "replace": return action.state;
  }
}

// Teammates who now carry the team's names, as they appear in text saved before 5 October 2026.
const NAMES_AFTER: Record<string, string> = { "Hiba Odeh": "Salma Nsour", "Lina Saleh": "Salma Nsour", "Omar Haddad": "Qais Swais", "Yazan Khoury": "Qais Swais", "Hala Nassar": "Suhail Qubti", Hiba: "Salma", Lina: "Salma", Omar: "Qais", Yazan: "Qais", Hala: "Suhail" };
const NAMES_BEFORE = new RegExp(`\\b(${Object.keys(NAMES_AFTER).join("|")})\\b`, "g");
// Work saved before 5 October 2026: the manager and mentor had personal names as ids, and five
// teammates became three (Hiba and Lina: nsour; Omar and Yazan: swais; Hala: qubti).
const renameCharacters = (raw: string) => raw.replace(/"(qais|laith)"/g, '"manager"').replace(/"(suhail|nadim)"/g, '"mentor"').replace(/ask-(suhail|nadim)/g, "ask-mentor").replace(/"(hiba|lina)"/g, '"nsour"').replace(/"(omar|yazan)"/g, '"swais"').replace(/"hala"/g, '"qubti"').replace(NAMES_BEFORE, w => NAMES_AFTER[w]);

export function readState(raw: string | null): State {
  if (raw) raw = renameCharacters(raw);
  const base = initialState(Date.now());
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<State>;
    if (!parsed || parsed.v !== 1 || !parsed.repo || typeof parsed.repo.main !== "object") return base;
    return { ...base, ...parsed, repo: { ...base.repo, ...parsed.repo }, incident: { ...(parsed.incident ?? {}) }, seen: Array.isArray(parsed.seen) ? parsed.seen : [], help: parsed.help && typeof parsed.help === "object" ? parsed.help : {} } as State;
  } catch { return base; }
}

export type Store = { getState: () => State; dispatch: (a: Action) => void; subscribe: (fn: () => void) => () => void; persistent: boolean; notice: () => string };

const SERVER_STATE = initialState(0);

export function createStore(options: { persist: boolean; seed?: State }): Store {
  let state = options.seed ?? SERVER_STATE;
  let hydrated = !options.persist;
  let notice = "";
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();
  function hydrate() {
    if (hydrated || typeof window === "undefined") return;
    hydrated = true;
    try { state = readState(localStorage.getItem(STORAGE_KEY)); }
    catch { state = initialState(Date.now()); notice = "This browser is blocking storage. Your work stays in this tab only; download it before you leave."; }
  }
  function save() {
    timer = null;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); notice = ""; }
    catch { notice = "Could not save to this browser. Download your work before leaving."; }
  }
  if (options.persist && typeof window !== "undefined") window.addEventListener("pagehide", () => { if (timer) { clearTimeout(timer); save(); } });
  return {
    persistent: options.persist,
    notice: () => notice,
    getState() { hydrate(); return state; },
    subscribe(fn) {
      listeners.add(fn);
      const onStorage = (e: StorageEvent) => { if (options.persist && (e.key === STORAGE_KEY || e.key === null)) { hydrated = false; listeners.forEach(l => l()); } };
      if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
      return () => { listeners.delete(fn); if (typeof window !== "undefined") window.removeEventListener("storage", onStorage); };
    },
    dispatch(action) {
      hydrate();
      const next = reducer(state, action);
      if (next === state) return;
      state = next;
      if (options.persist) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(save, action.type === "edit" ? 600 : 50);
      }
      listeners.forEach(fn => fn());
    },
  };
}

export const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Tech internship store missing");
  const state = useSyncExternalStore(store.subscribe, store.getState, () => SERVER_STATE);
  return { state, dispatch: store.dispatch, store };
}
