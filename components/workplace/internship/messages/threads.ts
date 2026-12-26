"use client";
import type { CaseId } from "../types";
import { CASE_BY_ID, CASES } from "../content/program";
import { newId, type Action, type Pending, type State } from "../store";
import { requestReply } from "../ai";

export type ThreadId = "qubti" | "manager" | `owner-${CaseId}`;
export type ThreadInfo = { id: ThreadId; name: string; role: string; avatar: "manager" | "mentor" | "initials"; initials: string; tint: string; doc?: CaseId };

export function threadInfo(id: string): ThreadInfo {
  if (id === "manager") return { id: "manager", name: "Your manager", role: "Virtual program lead", avatar: "manager", initials: "MG", tint: "#0E4E5C" };
  if (id === "qubti") return { id: "qubti", name: "Suhail Qubti", role: "Operations coordinator, reaches the businesses", avatar: "initials", initials: "SQ", tint: "#7C4DBC" };
  const doc = id.replace("owner-", "") as CaseId;
  const c = CASE_BY_ID[doc];
  const initials = c.owner.name.split(" ").filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join("");
  return { id: id as ThreadId, name: c.owner.name, role: `${c.owner.role}`, avatar: "initials", initials, tint: c.cover.accent, doc };
}

export function threadsFor(state: State): ThreadInfo[] {
  const owners = CASES.filter(c => c.arrivesDay <= state.day).map(c => threadInfo(`owner-${c.id}`));
  return [threadInfo("qubti"), threadInfo("manager"), ...owners];
}

export async function sendRequest(args: { state: State; dispatch: (a: Action) => void; to: "qubti" | "owner" | "manager"; doc: CaseId | ""; need: string; why: string }) {
  const { state, dispatch, to, doc, need, why } = args;
  const thread: ThreadId = to === "manager" ? "manager" : to === "owner" && doc ? `owner-${doc}` : "qubti";
  const now = Date.now();
  const text = to === "manager" ? need : why.trim() ? `${need.trim()}\n\nWhy: ${why.trim()}` : need.trim();
  dispatch({ type: "send", message: { id: newId("msg"), thread, from: "intern", text, at: now, day: state.day, request: to === "manager" ? undefined : { doc, need, why } } });
  const history = state.messages.filter(m => m.thread === thread).slice(-8).map(m => ({ role: m.from === "intern" ? "intern" as const : "mentor" as const, text: m.text }));
  const out = await requestReply({ to, doc, need, why, history, received: state.received, useAi: state.ai === true });
  const requestables = doc ? CASE_BY_ID[doc].requestables : [];
  const matched = out.matches.map(id => requestables.find(r => r.id === id)).filter(Boolean) as typeof requestables;
  const today = matched.filter(r => r.delay === "minutes" && !state.received.includes(r.id));
  const later = matched.filter(r => r.delay === "nextDay" && !state.received.includes(r.id));
  const delay = to === "manager" ? 6000 : to === "qubti" ? 9000 + Math.random() * 6000 : 16000 + Math.random() * 14000;
  const pending: Pending[] = [{ id: newId("p"), thread, from: thread, text: out.text, attachments: today.map(r => r.id), dueAt: Date.now() + delay }];
  for (const r of later) pending.push({ id: newId("p"), thread, from: thread, text: r.reply, attachments: [r.id], dueDay: state.day + 1 });
  dispatch({ type: "schedule", pending });
  return { thread, mode: out.mode };
}
