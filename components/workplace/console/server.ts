"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rpc } from "@/lib/db/rpc";
import type { Action } from "./store";
import { cleanSpec } from "./taskSpec";
import type { ConsoleState, HelpEvent, Intern, ItemFacts, Member, Message, Review, Role, Standup, WorkItem, WorkKind } from "./types";

// The console on the server (migration 0120). Reads arrive as one call, vi_console_state, and
// are turned into the same ConsoleState the sample preview uses, so every screen works the
// same way in both. Each console action maps onto one checked database function.

type Client = SupabaseClient;

export type MyCohorts = {
  member: { id: string; company: string; program: string; name: string; role: Role }[];
  intern: { id: string; cohort_id: string; company: string; program: string; track: string; status: string }[];
};
export const myCohorts = (sb: Client) => rpc<MyCohorts>(sb, "vi_my_cohorts");

type RawSummary = Partial<Pick<Intern, "day" | "items" | "help" | "standups" | "requests" | "notes" | "threads">> & { status?: string };
type Raw = {
  cohort: { id: string; company: string; program: string; track: string; name: string; starts_on: string; days: number };
  viewer: string;
  members: { id: string; name: string; email: string; title: string; role: Role; status: "invited" | "active"; added_at: number; invite: string | null }[];
  interns: { id: string; name: string; email: string; university: string; major: string; status: Intern["status"]; added_at: number; last_active_at: number | null; summary: RawSummary | null; invite: string | null }[];
  tasks: { id: string; title: string; kind: WorkKind; day: number; reviewer: string; brief: string; acceptance: string[]; assigned: string[] | null; created_at: number; spec: unknown }[];
  done: { task: string; intern: string; day: number }[];
  messages: { id: string; thread: string; from: string; text: string; at: number }[];
  reads: Record<string, number>;
  notes: Record<string, string>;
  reviews: Record<string, Review>;
};

// Day N of the cohort, counting Sunday to Thursday workdays from the start date.
export function cohortDay(startsOn: string, days: number, now = Date.now()) {
  const d = new Date(`${startsOn}T00:00:00`);
  const end = new Date(now);
  let n = 0;
  while (d <= end) { if (d.getDay() !== 5 && d.getDay() !== 6) n++; d.setDate(d.getDate() + 1); }
  return Math.max(1, Math.min(days, n));
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const obj = <T extends object>(v: unknown, fallback: T): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : fallback);

function toIntern(r: Raw["interns"][number]): Intern {
  const s = r.summary ?? {};
  const threads = obj(s.threads, { received: 0, answered: 0 });
  return {
    id: r.id, name: r.name, email: r.email, university: r.university, major: r.major, status: r.status,
    source: "server", addedAt: r.added_at, lastActive: r.last_active_at ?? 0,
    day: typeof s.day === "number" ? s.day : r.status === "invited" ? 0 : 1,
    items: obj<Record<string, ItemFacts>>(s.items, {}), help: arr<HelpEvent>(s.help), standups: arr<Standup>(s.standups),
    requests: Number(s.requests) || 0, notes: Number(s.notes) || 0,
    threads: { received: Number(threads.received) || 0, answered: Number(threads.answered) || 0 },
    invite: r.invite ?? undefined,
  };
}

export function toConsoleState(raw: Raw, cohorts: MyCohorts["member"], now = Date.now()): ConsoleState {
  const c = raw.cohort;
  const messages: Record<string, Message[]> = {};
  for (const m of arr<Raw["messages"][number]>(raw.messages)) (messages[m.thread] ??= []).push({ id: m.id, from: m.from, text: m.text, at: m.at });
  const done: Record<string, Record<string, number>> = {};
  for (const d of arr<Raw["done"][number]>(raw.done)) (done[d.task] ??= {})[d.intern] = d.day;
  const members: Member[] = arr<Raw["members"][number]>(raw.members).map(m => ({ id: m.id, name: m.name, email: m.email, role: m.role, title: m.title, status: m.status, addedAt: m.added_at, invite: m.invite ?? undefined }));
  const tasks: WorkItem[] = arr<Raw["tasks"][number]>(raw.tasks).map(t => ({
    id: t.id, title: t.title, kind: t.kind, day: t.day, reviewer: t.reviewer, brief: t.brief, acceptance: arr<string>(t.acceptance),
    source: "custom", assigned: t.assigned && t.assigned.length ? t.assigned : "all", createdAt: t.created_at, spec: cleanSpec(t.spec) ?? undefined,
  }));
  const reviews: Record<string, Review> = {};
  for (const [id, v] of Object.entries(obj<Record<string, Review>>(raw.reviews, {}))) reviews[id] = { ratings: obj(v.ratings, {}), recommendation: v.recommendation ?? "", comments: v.comments ?? "", by: v.by ?? undefined, updatedAt: v.updatedAt ?? undefined };
  return {
    v: 1, mode: "server", cohortId: c.id, cohorts: cohorts.map(x => ({ id: x.id, label: `${x.company} · ${x.name}` })),
    company: c.company, program: c.program, cohort: c.name, days: c.days,
    startedAt: new Date(`${c.starts_on}T09:00:00`).getTime(), today: cohortDay(c.starts_on, c.days, now),
    viewer: raw.viewer, members, interns: arr<Raw["interns"][number]>(raw.interns).map(toIntern), tasks, done, messages,
    read: obj(raw.reads, {}), notes: obj(raw.notes, {}), reviews,
  };
}

export async function loadConsole(sb: Client, cohort: string, cohorts: MyCohorts["member"]) {
  return toConsoleState(await rpc<Raw>(sb, "vi_console_state", { p_cohort: cohort }), cohorts);
}

export type ActionResult = { token?: string; link?: string; error?: string } | void;

// Runs one console action on the server. `after` is the state with the action already
// applied locally, for actions whose server call needs the merged result (reviews).
export async function runAction(sb: Client, cohort: string, a: Action, after: ConsoleState): Promise<ActionResult> {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  switch (a.type) {
    case "addIntern": {
      const r = await rpc<{ id: string; token: string }>(sb, "vi_add_intern", { p_cohort: cohort, p_email: a.intern.email, p_name: a.intern.name, p_university: a.intern.university, p_major: a.intern.major });
      return { token: r.token, link: internInviteLink(origin, r.token) };
    }
    case "removeIntern": return void (await rpc(sb, "vi_remove_intern", { p_intern: a.id }));
    case "addTask": {
      const t = a.task;
      const id = await rpc<string>(sb, "vi_add_task", { p_cohort: cohort, p_title: t.title, p_kind: t.kind, p_day: t.day, p_reviewer: t.reviewer, p_brief: t.brief, p_acceptance: t.acceptance, p_assigned: t.assigned === "all" ? null : t.assigned, p_spec: t.spec ?? null });
      // Keep the whole conversation that produced the task, to tune the generator.
      if (a.log) await rpc(sb, "vi_log_task_draft", { p_cohort: cohort, p_task: id, p_log: a.log }).catch(() => { /* the task is saved; the log is best effort */ });
      return;
    }
    case "removeTask": return void (await rpc(sb, "vi_remove_task", { p_task: a.id }));
    case "markDone": return void (await rpc(sb, "vi_mark_task_done", { p_task: a.task, p_intern: a.intern, p_day: a.day }));
    case "invite": {
      const r = await rpc<{ id: string; token: string }>(sb, "vi_invite_member", { p_cohort: cohort, p_email: a.member.email, p_name: a.member.name, p_title: a.member.title, p_role: a.member.role });
      return { token: r.token, link: memberInviteLink(origin, r.token) };
    }
    case "role": return void (await rpc(sb, "vi_set_member_role", { p_member: a.id, p_role: a.role }));
    case "removeMember": return void (await rpc(sb, "vi_remove_member", { p_member: a.id }));
    case "send": return void (await rpc(sb, "vi_send_message", { p_cohort: cohort, p_intern: a.thread === "all" ? null : a.thread, p_body: a.message.text }));
    case "read": return void (await rpc(sb, "vi_mark_read", { p_cohort: cohort, p_thread: a.thread }));
    case "note": return void (await rpc(sb, "vi_save_note", { p_intern: a.intern, p_body: a.text }));
    case "review": {
      const r = after.reviews[a.intern];
      return void (await rpc(sb, "vi_save_review", { p_intern: a.intern, p_ratings: r?.ratings ?? {}, p_recommendation: r?.recommendation ?? "", p_comments: r?.comments ?? "" }));
    }
    case "viewer": case "reset": return;
  }
}

export const internInviteLink = (origin: string, token: string) => `${origin}/dev/tech-internship?join=${token}`;
export const memberInviteLink = (origin: string, token: string) => `${origin}/dev/vi-console/join?token=${token}`;
