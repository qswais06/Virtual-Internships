"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { seedState } from "./seed";
import { createClient } from "@/lib/supabase/client";
import { errorText } from "@/lib/db/rpc";
import { loadConsole, runAction, type ActionResult, type MyCohorts } from "./server";
import { LIVE_KEYS, readLiveIntern } from "./live";
import type { ConsoleState, Intern, Member, Message, Review, Role, WorkItem } from "./types";
import type { TaskDraftLog } from "./taskSpec";

// Browser state for the company console, saved under its own key. The intern working in this
// browser is read live from the internship's own saved state and never copied in here.

export const CONSOLE_KEY = "balesh:vi-console:v2";

export type Action =
  | { type: "viewer"; id: string }
  | { type: "addIntern"; intern: Pick<Intern, "name" | "email" | "university" | "major">; now: number }
  | { type: "removeIntern"; id: string }
  | { type: "addTask"; task: WorkItem; log?: TaskDraftLog }
  | { type: "removeTask"; id: string }
  | { type: "markDone"; task: string; intern: string; day: number | null }
  | { type: "invite"; member: Pick<Member, "name" | "email" | "title" | "role">; now: number }
  | { type: "role"; id: string; role: Role }
  | { type: "removeMember"; id: string }
  | { type: "send"; thread: string; message: Message }
  | { type: "read"; thread: string; at: number }
  | { type: "note"; intern: string; text: string }
  | { type: "review"; intern: string; patch: Partial<Review> }
  | { type: "reset"; now: number };

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
export const emptyReview = (): Review => ({ ratings: {}, recommendation: "", comments: "" });

export function reducer(state: ConsoleState, a: Action): ConsoleState {
  switch (a.type) {
    case "viewer": return state.members.some(m => m.id === a.id) ? { ...state, viewer: a.id } : state;
    case "addIntern": {
      const intern: Intern = { ...a.intern, id: uid("i"), status: "invited", source: "added", addedAt: a.now, day: 0, lastActive: 0, items: {}, help: [], standups: [], requests: 0, notes: 0, threads: { received: 0, answered: 0 } };
      return { ...state, interns: [...state.interns, intern] };
    }
    case "removeIntern": return { ...state, interns: state.interns.filter(i => i.id !== a.id || i.source !== "added") };
    // A task due after the last day adds that day to the internship.
    case "addTask": return { ...state, tasks: [...state.tasks, a.task], days: Math.max(state.days ?? 10, a.task.day) };
    case "removeTask": {
      const done = { ...state.done };
      delete done[a.id];
      return { ...state, tasks: state.tasks.filter(t => t.id !== a.id), done };
    }
    case "markDone": {
      const row = { ...(state.done[a.task] ?? {}) };
      if (a.day === null) delete row[a.intern]; else row[a.intern] = a.day;
      return { ...state, done: { ...state.done, [a.task]: row } };
    }
    case "invite": {
      const member: Member = { ...a.member, id: uid("m"), status: "invited", addedAt: a.now };
      return { ...state, members: [...state.members, member] };
    }
    case "role": {
      const target = state.members.find(m => m.id === a.id);
      if (!target || target.role === a.role) return state;
      // A program always keeps one owner.
      if (target.role === "owner" && state.members.filter(m => m.role === "owner").length === 1) return state;
      return { ...state, members: state.members.map(m => (m.id === a.id ? { ...m, role: a.role } : m)) };
    }
    case "removeMember": {
      const target = state.members.find(m => m.id === a.id);
      if (!target || target.role === "owner" || target.id === state.viewer) return state;
      return { ...state, members: state.members.filter(m => m.id !== a.id) };
    }
    case "send": return { ...state, messages: { ...state.messages, [a.thread]: [...(state.messages[a.thread] ?? []), a.message] }, read: { ...state.read, [a.thread]: a.message.at } };
    case "read": return (state.read[a.thread] ?? 0) >= a.at ? state : { ...state, read: { ...state.read, [a.thread]: a.at } };
    case "note": return { ...state, notes: { ...state.notes, [a.intern]: a.text } };
    case "review": {
      const current = state.reviews[a.intern] ?? emptyReview();
      return { ...state, reviews: { ...state.reviews, [a.intern]: { ...current, ...a.patch, ratings: { ...current.ratings, ...(a.patch.ratings ?? {}) }, by: state.viewer, updatedAt: Date.now() } } };
    }
    case "reset": return seedState(a.now);
  }
}

function readSaved(raw: string | null): ConsoleState {
  const base = seedState();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsoleState>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.members) || !Array.isArray(parsed.interns)) return base;
    return { ...base, ...parsed } as ConsoleState;
  } catch { return base; }
}

// dispatch returns what the server sent back (an invite link) for the actions that have one.
export type Store = {
  getState: () => ConsoleState;
  dispatch: (a: Action) => void | Promise<ActionResult>;
  subscribe: (fn: () => void) => () => void;
  error?: () => string;
  clearError?: () => void;
};
const noError = () => "";
let SERVER: ConsoleState | null = null;
const serverState = () => (SERVER ??= seedState(0));

export function createStore(): Store {
  let state: ConsoleState | null = null;
  const listeners = new Set<() => void>();
  const load = () => {
    if (state) return state;
    try { state = readSaved(localStorage.getItem(CONSOLE_KEY)); } catch { state = seedState(); }
    return state;
  };
  return {
    getState: () => (typeof window === "undefined" ? serverState() : load()),
    subscribe(fn) {
      listeners.add(fn);
      const onStorage = (e: StorageEvent) => { if (e.key === CONSOLE_KEY) { state = null; listeners.forEach(l => l()); } };
      window.addEventListener("storage", onStorage);
      return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
    },
    dispatch(action) {
      const next = reducer(load(), action);
      if (next === state) return;
      state = next;
      try { localStorage.setItem(CONSOLE_KEY, JSON.stringify(next)); } catch { /* storage blocked: changes last for this tab */ }
      listeners.forEach(fn => fn());
    },
  };
}

// A console that lives only in memory, for the guide: it starts from the sample cohort and
// nothing it does is saved.
export function createMemoryStore(initial: ConsoleState): Store {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    dispatch(action) {
      if (action.type === "reset") return;
      const next = reducer(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach(fn => fn());
    },
  };
}

// The console for a real cohort. Reads come from vi_console_state; each action runs its
// database function and then reloads. Quick actions (messages, reads, notes, reviews, done
// marks, roles) show at once and are put right by the reload if the server refused them.
// While open, the console reloads every 15 seconds and when the tab comes back into view, so
// interns' progress shows up without a refresh.
const OPTIMISTIC = new Set<Action["type"]>(["send", "read", "note", "review", "markDone", "role"]);

export function createServerStore(cohort: string, cohorts: MyCohorts["member"], first: ConsoleState): Store {
  const sb = createClient();
  let state = first;
  let error = "";
  let busy = 0;
  let stamp = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(fn => fn());
  async function reload() {
    const mine = ++stamp;
    try {
      const next = await loadConsole(sb, cohort, cohorts);
      // A reload that started before a later action finished would undo that action on screen.
      if (mine === stamp && busy === 0) { state = next; emit(); }
    } catch (e) { error = errorText(e); emit(); }
  }
  let timer: ReturnType<typeof setInterval> | null = null;
  const onVisible = () => { if (document.visibilityState === "visible") void reload(); };
  return {
    getState: () => state,
    error: () => error,
    clearError: () => { if (error) { error = ""; emit(); } },
    subscribe(fn) {
      listeners.add(fn);
      if (listeners.size === 1) {
        timer = setInterval(() => { if (document.visibilityState === "visible") void reload(); }, 15_000);
        document.addEventListener("visibilitychange", onVisible);
      }
      return () => {
        listeners.delete(fn);
        if (!listeners.size) { if (timer) clearInterval(timer); timer = null; document.removeEventListener("visibilitychange", onVisible); }
      };
    },
    async dispatch(action) {
      if (action.type === "viewer" || action.type === "reset") return;
      const after = reducer(state, action);
      if (action.type === "read" && after === state) return;
      if (OPTIMISTIC.has(action.type)) { state = after; emit(); }
      busy++;
      try {
        const result = await runAction(sb, cohort, action, after);
        busy--;
        await reload();
        return result;
      } catch (e) {
        busy--;
        error = errorText(e);
        await reload();
        emit();
        return { error };
      }
    },
  };
}

export const StoreContext = createContext<Store | null>(null);

export function useConsole() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Console store missing");
  const state = useSyncExternalStore(store.subscribe, store.getState, serverState);
  const error = useSyncExternalStore(store.subscribe, store.error ?? noError, noError);
  return { state, dispatch: store.dispatch, error, clearError: store.clearError };
}

// The intern in this browser, refreshed when the internship saves in another tab and when
// this tab comes back into view.
export function useLiveIntern(): Intern | null {
  const [live, setLive] = useState<Intern | null>(null);
  useEffect(() => {
    const refresh = () => setLive(readLiveIntern());
    refresh();
    const onStorage = (e: StorageEvent) => { if (e.key === null || LIVE_KEYS.includes(e.key)) refresh(); };
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.removeEventListener("storage", onStorage); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  return live;
}

// A tick so "2 h ago" and idle days stay true while the page is open.
export function useNow(every = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), every); return () => clearInterval(t); }, [every]);
  return now;
}
