import { readHelp } from "../assistant/Assistant";
import { GUIDE_BY_TICKET } from "./content/guides";
import type { TicketId } from "./content/tickets";
import { guideProgress } from "./selectors";
import type { State } from "./store";

// The AI disclosure log: every hint opened, every step the mentor showed, every question to the
// mentor or manager, and help the intern declared from outside the workspace, each with what the
// intern did next. Using help is fine; the log keeps it visible on the record.
export type AiEntry = { id: string; day: number; at: number; tag: "Hint" | "Shown" | "Asked" | "Declared"; what: string; text: string; after: string };

export function aiLog(state: State): AiEntry[] {
  const out: AiEntry[] = [];
  for (const [ticket, h] of Object.entries(state.help) as [TicketId, NonNullable<State["help"][TicketId]>][]) {
    const guide = GUIDE_BY_TICKET[ticket];
    if (!guide || !h) continue;
    const progress = guideProgress(state, ticket);
    const doneNow = (id: string) => progress.steps.find(x => x.step.id === id)?.done;
    for (const id of h.hints) {
      const step = guide.steps.find(x => x.id === id);
      if (step) out.push({ id: `h:${ticket}:${id}`, day: state.day, at: 0, tag: "Hint", what: ticket, text: `Hint for "${step.title}": ${step.hint}`, after: doneNow(id) ? "Then you did the step yourself." : "The step is still open." });
    }
    for (const id of h.shown) {
      const step = guide.steps.find(x => x.id === id);
      if (step) out.push({ id: `s:${ticket}:${id}`, day: state.day, at: 1, tag: "Shown", what: ticket, text: `Your mentor showed "${step.title}" in the workspace.`, after: doneNow(id) ? "The step is done." : "The step is still open." });
    }
  }
  for (const [key, msgs] of Object.entries(state.chats)) {
    for (const m of msgs) if (m.role === "intern") out.push({ id: `c:${m.id}`, day: state.day, at: m.at, tag: "Asked", what: key, text: m.text, after: "Answered in the chat with your mentor." });
  }
  try {
    for (const e of readHelp("tech").log) out.push({ id: `a:${e.id}`, day: e.day, at: e.at, tag: "Asked", what: e.speaker === "manager" ? "Your manager" : "Your mentor", text: e.question, after: e.did.length ? `They ${e.did.join(", ").toLowerCase()}.` : "They answered in words." });
  } catch { /* no saved help in this browser */ }
  for (const d of state.room?.declared ?? []) out.push({ id: `d:${d.at}`, day: d.day, at: d.at, tag: "Declared", what: "Outside this workspace", text: d.text, after: "Declared by you." });
  return out.sort((x, y) => y.day - x.day || y.at - x.at);
}

export function aiSummary(state: State): { what: string; text: string }[] {
  const by = new Map<string, Record<AiEntry["tag"], number>>();
  for (const e of aiLog(state)) {
    const row = by.get(e.what) ?? { Hint: 0, Shown: 0, Asked: 0, Declared: 0 };
    row[e.tag]++;
    by.set(e.what, row);
  }
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  return [...by.entries()].map(([what, r]) => ({ what, text: [r.Hint && plural(r.Hint, "hint"), r.Shown && `${plural(r.Shown, "step")} shown`, r.Asked && plural(r.Asked, "question"), r.Declared && plural(r.Declared, "declared tool")].filter(Boolean).join(", ") }));
}
