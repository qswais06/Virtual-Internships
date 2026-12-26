"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import type { CaseId, Category, DocId, HighlightColor, SquadRole } from "./types";
import type { CriterionId } from "./content/program";

// Browser local state for the internship. Two stores can exist at once: the intern's real,
// persisted workspace and an in memory sandbox the narrated walkthroughs drive, so a demo
// can highlight, type and send without touching anything the intern has done.

export const STORAGE_KEY = "balesh:career-lab:swat-internship:v1";

export type TextAnchor = { kind: "text"; block: string; start: number; end: number; quote: string };
export type CellAnchor = { kind: "cells"; exhibit: string; rows: number[]; cols: number[]; label: string; summary: string };
export type Evidence = { id: string; doc: DocId; anchor: TextAnchor | CellAnchor; color: HighlightColor; note: string; category?: Category; starred?: boolean; at: number; day: number };
export type ChatMsg = { id: string; role: "intern" | "mentor"; text: string; at: number; mode?: "ai" | "guide" };
export type Recommendation = "nominate" | "conditional" | "hold";
export type Debrief = { recommendation: Recommendation | ""; category: Category | ""; secondary: Category[]; bottleneck: string; evidence: string; unknowns: string; kpi: string; mentorNote: string; signedAt?: number; drafted?: "ai" | "guide"; updatedAt: number };
export type Message = { id: string; thread: string; from: string; text: string; at: number; day: number; attachments?: string[]; request?: { doc: CaseId | ""; need: string; why: string } };
export type Pending = { id: string; thread: string; from: string; text: string; attachments: string[]; dueAt?: number; dueDay?: number };
export type Review = { text: string; mode: "ai" | "guide"; at: number };
export type Scores = Partial<Record<CriterionId, number>>;
export type Shortlist = { scores: Partial<Record<CaseId, Scores>>; picks: CaseId[]; backup: CaseId | ""; memo: string; submittedAt?: number; feedback?: Review; finalAt?: number; finalNote: string };
export type SquadMember = { id: string; role: SquadRole | ""; reason: string };
export type Squad = { members: SquadMember[]; lead: string; leadReason: string; needs?: string };
export type Kickoff = { kpi: string; baseline: string; target: string; text: string; updatedAt: number };
export type EodEntry = { did: string; found: string; need: string; at: number; reply?: Review };

export type State = {
  v: 1;
  day: number;
  started: Record<number, number>;
  clockedOut: Record<number, number>;
  eod: Record<number, EodEntry>;
  pacing: "self" | "calendar";
  films: { kickoff?: number; worked?: number };
  heard: number[];
  reading: Partial<Record<DocId, { seen: string[]; done?: boolean }>>;
  evidence: Evidence[];
  mentor: Partial<Record<DocId, ChatMsg[]>>;
  debriefs: Partial<Record<CaseId, Debrief>>;
  messages: Message[];
  pending: Pending[];
  received: string[];
  unread: string[];
  shortlist: Shortlist;
  viewed: string[];
  longlist: Partial<Record<CaseId, string[]>>;
  squads: Partial<Record<CaseId, Squad>>;
  withdrawn?: { student: string; host: CaseId; at: number };
  kickoffs: Partial<Record<CaseId, Kickoff>>;
  final: { summary: string; risks: string; reflection: string; submittedAt?: number; review?: Review };
  ai?: boolean;
  welcomed?: boolean;
};

export const WELCOME_MESSAGE = "Hi, and welcome! I'm Suhail from operations. I visited all six businesses in September and wrote up the case files; you'll get them through the week as I finish. If something in a file is unclear or missing, message me here or write to the owner directly. Tell me what you need and why, and I'll do my best.";

export function initialState(now = 0): State {
  return {
    v: 1, day: 1, started: now ? { 1: now } : {}, clockedOut: {}, eod: {}, pacing: "self", films: {}, heard: [],
    reading: {}, evidence: [], mentor: {}, debriefs: {},
    messages: [{ id: "welcome-qubti", thread: "qubti", from: "qubti", text: WELCOME_MESSAGE, at: now, day: 1 }], pending: [], received: [], unread: ["qubti"],
    shortlist: { scores: {}, picks: [], backup: "", memo: "", finalNote: "" }, viewed: [], longlist: {}, squads: {}, kickoffs: {},
    final: { summary: "", risks: "", reflection: "" },
  };
}

export const emptyDebrief = (): Debrief => ({ recommendation: "", category: "", secondary: [], bottleneck: "", evidence: "", unknowns: "", kpi: "", mentorNote: "", updatedAt: 0 });
export const emptySquad = (): Squad => ({ members: [], lead: "", leadReason: "" });

export type Action =
  | { type: "welcome" }
  | { type: "film"; film: "kickoff" | "worked" }
  | { type: "heard"; day: number }
  | { type: "readSection"; doc: DocId; section: string }
  | { type: "readDone"; doc: DocId; done: boolean }
  | { type: "addEvidence"; evidence: Evidence }
  | { type: "updateEvidence"; id: string; patch: Partial<Pick<Evidence, "note" | "color" | "category" | "starred">> }
  | { type: "removeEvidence"; id: string }
  | { type: "chat"; doc: DocId; msg: ChatMsg }
  | { type: "debrief"; doc: CaseId; patch: Partial<Debrief> }
  | { type: "send"; message: Message; pending?: Pending }
  | { type: "schedule"; pending: Pending[] }
  | { type: "unschedule"; ids: string[] }
  | { type: "deliver"; ids: string[]; now: number }
  | { type: "readThread"; thread: string }
  | { type: "shortlist"; patch: Partial<Shortlist> }
  | { type: "score"; doc: CaseId; criterion: CriterionId; value: number }
  | { type: "viewProfile"; id: string }
  | { type: "longlist"; host: CaseId; id: string; on: boolean }
  | { type: "addMember"; host: CaseId; id: string }
  | { type: "removeMember"; host: CaseId; id: string }
  | { type: "updateMember"; host: CaseId; id: string; patch: Partial<SquadMember> }
  | { type: "lead"; host: CaseId; lead: string; reason?: string }
  | { type: "leadReason"; host: CaseId; reason: string }
  | { type: "squadNeeds"; host: CaseId; needs: string }
  | { type: "kickoff"; host: CaseId; patch: Partial<Kickoff> }
  | { type: "final"; patch: Partial<State["final"]> }
  | { type: "eod"; day: number; entry: EodEntry }
  | { type: "eodReply"; day: number; reply: Review }
  | { type: "advance"; now: number }
  | { type: "jump"; day: number; now: number }
  | { type: "pacing"; pacing: State["pacing"] }
  | { type: "ai"; on: boolean }
  | { type: "replace"; state: State };

const uniq = <T,>(list: T[]) => [...new Set(list)];

// The day nine curveball: the most recently placed student in the first host's squad withdraws.
function applyWithdrawal(state: State, now: number): State {
  if (state.withdrawn) return state;
  const host = (state.shortlist.picks.length ? state.shortlist.picks : (Object.keys(state.squads) as CaseId[])).find(h => (state.squads[h]?.members.length ?? 0) >= 3);
  if (!host) return state;
  const squad = state.squads[host]!;
  const leaving = squad.members[squad.members.length - 1];
  const withdrawn = { student: leaving.id, host, at: now };
  const message: Message = { id: `twist-${now}`, thread: "qubti", from: "qubti", text: `__withdrawal__:${leaving.id}:${host}`, at: now, day: 9 };
  return {
    ...state, withdrawn,
    squads: { ...state.squads, [host]: { ...squad, members: squad.members.filter(m => m.id !== leaving.id) } },
    messages: [...state.messages, message], unread: uniq([...state.unread, "qubti"]),
  };
}

function deliverDueByDay(state: State, now: number): State {
  const due = state.pending.filter(p => p.dueDay !== undefined && p.dueDay <= state.day);
  return due.length ? reducer(state, { type: "deliver", ids: due.map(p => p.id), now }) : state;
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "welcome": return { ...state, welcomed: true };
    case "film": return { ...state, films: { ...state.films, [action.film]: state.films[action.film] ?? Date.now() } };
    case "heard": return state.heard.includes(action.day) ? state : { ...state, heard: [...state.heard, action.day] };
    case "readSection": {
      const current = state.reading[action.doc] ?? { seen: [] };
      if (current.seen.includes(action.section)) return state;
      return { ...state, reading: { ...state.reading, [action.doc]: { ...current, seen: [...current.seen, action.section] } } };
    }
    case "readDone": {
      const current = state.reading[action.doc] ?? { seen: [] };
      return { ...state, reading: { ...state.reading, [action.doc]: { ...current, done: action.done } } };
    }
    case "addEvidence": return { ...state, evidence: [...state.evidence, action.evidence] };
    case "updateEvidence": return { ...state, evidence: state.evidence.map(e => e.id === action.id ? { ...e, ...action.patch } : e) };
    case "removeEvidence": return { ...state, evidence: state.evidence.filter(e => e.id !== action.id) };
    case "chat": return { ...state, mentor: { ...state.mentor, [action.doc]: [...(state.mentor[action.doc] ?? []), action.msg] } };
    case "debrief": {
      const current = state.debriefs[action.doc] ?? emptyDebrief();
      const changesContent = Object.keys(action.patch).some(k => k !== "signedAt" && k !== "drafted");
      const next = { ...current, ...action.patch, updatedAt: Date.now() };
      if (changesContent && current.signedAt && action.patch.signedAt === undefined) next.signedAt = undefined;
      return { ...state, debriefs: { ...state.debriefs, [action.doc]: next } };
    }
    case "send": return { ...state, messages: [...state.messages, action.message], pending: action.pending ? [...state.pending, action.pending] : state.pending };
    case "schedule": return action.pending.length ? { ...state, pending: [...state.pending, ...action.pending] } : state;
    case "unschedule": return { ...state, pending: state.pending.filter(pn => !action.ids.includes(pn.id)) };
    case "deliver": {
      const due = state.pending.filter(p => action.ids.includes(p.id));
      if (!due.length) return state;
      const delivered: Message[] = due.map(p => ({ id: `msg-${p.id}`, thread: p.thread, from: p.from, text: p.text, at: action.now, day: state.day, attachments: p.attachments }));
      return {
        ...state,
        pending: state.pending.filter(p => !action.ids.includes(p.id)),
        messages: [...state.messages, ...delivered],
        received: uniq([...state.received, ...due.flatMap(p => p.attachments)]),
        unread: uniq([...state.unread, ...due.map(p => p.thread)]),
      };
    }
    case "readThread": return state.unread.includes(action.thread) ? { ...state, unread: state.unread.filter(t => t !== action.thread) } : state;
    case "shortlist": return { ...state, shortlist: { ...state.shortlist, ...action.patch } };
    case "score": {
      const scores = { ...state.shortlist.scores, [action.doc]: { ...(state.shortlist.scores[action.doc] ?? {}), [action.criterion]: action.value } };
      return { ...state, shortlist: { ...state.shortlist, scores } };
    }
    case "viewProfile": return state.viewed.includes(action.id) ? state : { ...state, viewed: [...state.viewed, action.id] };
    case "longlist": {
      const list = state.longlist[action.host] ?? [];
      const next = action.on ? uniq([...list, action.id]) : list.filter(id => id !== action.id);
      return { ...state, longlist: { ...state.longlist, [action.host]: next } };
    }
    case "addMember": {
      const squad = state.squads[action.host] ?? emptySquad();
      if (squad.members.some(m => m.id === action.id) || squad.members.length >= 4) return state;
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, members: [...squad.members, { id: action.id, role: "", reason: "" }] } } };
    }
    case "removeMember": {
      const squad = state.squads[action.host];
      if (!squad) return state;
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, members: squad.members.filter(m => m.id !== action.id) } } };
    }
    case "updateMember": {
      const squad = state.squads[action.host];
      if (!squad) return state;
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, members: squad.members.map(m => m.id === action.id ? { ...m, ...action.patch } : m) } } };
    }
    case "lead": {
      const squad = state.squads[action.host] ?? emptySquad();
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, lead: action.lead, leadReason: action.reason ?? (squad.lead === action.lead ? squad.leadReason : "") } } };
    }
    case "leadReason": {
      const squad = state.squads[action.host] ?? emptySquad();
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, leadReason: action.reason } } };
    }
    case "squadNeeds": {
      const squad = state.squads[action.host] ?? emptySquad();
      return { ...state, squads: { ...state.squads, [action.host]: { ...squad, needs: action.needs } } };
    }
    case "kickoff": {
      const current = state.kickoffs[action.host] ?? { kpi: "", baseline: "", target: "", text: "", updatedAt: 0 };
      return { ...state, kickoffs: { ...state.kickoffs, [action.host]: { ...current, ...action.patch, updatedAt: Date.now() } } };
    }
    case "final": return { ...state, final: { ...state.final, ...action.patch } };
    case "eod": return { ...state, eod: { ...state.eod, [action.day]: action.entry }, clockedOut: { ...state.clockedOut, [action.day]: action.entry.at } };
    case "eodReply": {
      const entry = state.eod[action.day];
      return entry ? { ...state, eod: { ...state.eod, [action.day]: { ...entry, reply: action.reply } } } : state;
    }
    case "advance": {
      if (state.day >= 10 || !state.clockedOut[state.day]) return state;
      let next: State = { ...state, day: state.day + 1, started: { ...state.started, [state.day + 1]: action.now } };
      if (next.day === 9) next = applyWithdrawal(next, action.now);
      return deliverDueByDay(next, action.now);
    }
    case "jump": {
      const day = Math.max(1, Math.min(10, action.day));
      let next: State = { ...state, day, started: { ...state.started, [day]: state.started[day] ?? action.now } };
      if (day >= 9) next = applyWithdrawal(next, action.now);
      return deliverDueByDay(next, action.now);
    }
    case "pacing": return { ...state, pacing: action.pacing };
    case "ai": return { ...state, ai: action.on };
    case "replace": return action.state;
  }
}

// People who now carry the team's names, as they appear in text saved before 5 October 2026.
const NAMES_AFTER: Record<string, string> = { "Ruba Daher": "Suhail Qubti", "Rana Haddad": "Salma Nsour", "Maysa Tamimi": "Salma Nsour", "Rasha Halaseh": "Salma Nsour", "Majd Khalil": "Salma Nsour", "Yousef Abu Hamdan": "Qais Swais", "Khaled Odeh": "Qais Swais", "Umm Ali": "Salma", Ruba: "Suhail", Rana: "Salma", Maysa: "Salma", Rasha: "Salma", Majd: "Salma", Yousef: "Qais", Khaled: "Qais" };
const NAMES_BEFORE = new RegExp(`\\b(${Object.keys(NAMES_AFTER).join("|")})\\b`, "g");
// Work saved before 5 October 2026: the manager and mentor had personal names as ids, and the
// operations coordinator was "ruba" (now Suhail Qubti, id qubti).
const renameCharacters = (raw: string) => raw.replace(/"(qais|laith)"/g, '"manager"').replace(/"(suhail|nadim)"/g, '"mentor"').replace(/ask-(suhail|nadim)/g, "ask-mentor").replace(/"ruba"/g, '"qubti"').replace(NAMES_BEFORE, w => NAMES_AFTER[w]);

export function readState(raw: string | null): State {
  if (raw) raw = renameCharacters(raw);
  const base = initialState(Date.now());
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<State>;
    if (!parsed || parsed.v !== 1) return base;
    return { ...base, ...parsed, shortlist: { ...base.shortlist, ...(parsed.shortlist ?? {}) }, final: { ...base.final, ...(parsed.final ?? {}) } } as State;
  } catch { return base; }
}

export type Store = { getState: () => State; dispatch: (a: Action) => void; subscribe: (fn: () => void) => () => void; persistent: boolean; notice: () => string };

const SERVER_STATE = initialState();

export function createStore(options: { persist: boolean; seed?: State }): Store {
  let state = options.seed ?? SERVER_STATE;
  let hydrated = !options.persist;
  let notice = "";
  const listeners = new Set<() => void>();
  function hydrate() {
    if (hydrated || typeof window === "undefined") return;
    hydrated = true;
    try { state = readState(localStorage.getItem(STORAGE_KEY)); }
    catch { state = initialState(Date.now()); notice = "This browser is blocking storage. Your work stays in this tab only; export it before you leave."; }
  }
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
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); notice = ""; }
        catch { notice = "Could not save to this browser. Export your work before leaving."; }
      }
      listeners.forEach(fn => fn());
    },
  };
}

export const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Internship store missing");
  const state = useSyncExternalStore(store.subscribe, store.getState, () => SERVER_STATE);
  return { state, dispatch: store.dispatch, store };
}

export const clock = () => Date.now();

export function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}
