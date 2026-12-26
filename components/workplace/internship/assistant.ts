"use client";
import { useMemo } from "react";
import type { AssistantAdapter } from "../assistant/Assistant";
import { CASES, CASE_BY_ID, COLORS, DAYS, caseArrived, type View } from "./content/program";
import { parseSwatRoute } from "./assistant-routes";
import { evidenceFor, readShare, taskDone } from "./selectors";
import type { State } from "./store";
import type { Nav } from "./nav";

// What the help agent needs from the SWAT internship: where the intern is, a plain summary of
// what they have done, and a way to open pages. Everything else it reads off the screen.

function where(view: View): string {
  switch (view.name) {
    case "doc": return view.doc === "brief" ? "Reading the program brief as a document." : `Reading the case ${CASE_BY_ID[view.doc].name}${view.exhibit ? `, with exhibit ${view.exhibit} open` : ""}.`;
    case "messages": return `In Messages${view.thread ? `, thread ${view.thread}` : ""}.`;
    case "squads": return `Building squads${view.host ? ` for ${CASE_BY_ID[view.host].name}` : ""}.`;
    case "kickoff": return `Writing kickoff briefs${view.host ? ` for ${CASE_BY_ID[view.host].name}` : ""}.`;
    default: return `On the ${view.name} page.`;
  }
}

function progress(state: State): string {
  const day = DAYS.find(d => d.day === state.day) ?? DAYS[0];
  const lines = [
    `Workday ${state.day} of 10: ${day.title}.${state.clockedOut[state.day] ? " They have clocked out for today." : ""}`,
    `Today's tasks: ${day.tasks.map(t => `${taskDone(state, t, state.day) ? "[done]" : "[to do]"} ${t.title}`).join("; ")}.`,
    `Walkthroughs watched: ${[state.films.kickoff ? "kickoff" : "", state.films.worked ? "worked case" : ""].filter(Boolean).join(", ") || "none"}.`,
  ];
  for (const c of CASES.filter(c => caseArrived(c.id, state.day))) {
    const ev = evidenceFor(state, c.id), d = state.debriefs[c.id];
    const chats = state.mentor[c.id]?.length ?? 0;
    lines.push(`${c.name}: read ${Math.round(readShare(state, c.id) * 100)}%, ${ev.length} highlights (${ev.filter(e => e.note.trim()).length} with notes), ${chats} messages with the mentor, debrief ${d?.signedAt ? `signed (${d.recommendation})` : d ? "started, not signed" : "not started"}.`);
  }
  const requests = state.messages.filter(m => m.from === "intern" && m.request).length;
  lines.push(`Requests sent: ${requests}; documents received: ${state.received.length}; unread threads: ${state.unread.length}; replies still on their way: ${state.pending.length}.`);
  if (state.day >= 5) lines.push(`Shortlist: ${state.shortlist.submittedAt ? `sent (${state.shortlist.picks.length} hosts)` : `${state.shortlist.picks.length} hosts picked, not sent`}${state.shortlist.finalAt ? ", hosts locked in" : ""}.`);
  if (state.day >= 7) lines.push(`Squads: ${Object.entries(state.squads).map(([h, sq]) => `${CASE_BY_ID[h as keyof typeof CASE_BY_ID].name} ${sq?.members.length ?? 0} students${sq?.lead ? ", lead chosen" : ""}`).join("; ") || "none yet"}.`);
  if (state.day >= 9) lines.push(`Kickoff briefs written: ${Object.keys(state.kickoffs).length}. Final plan: ${state.final.submittedAt ? "sent" : "not sent"}.`);
  const eod = state.eod[state.day];
  lines.push(`End of day update for today: ${eod ? "sent" : "not sent yet"}.`);
  const notes = state.evidence.filter(e => e.day === state.day && e.note.trim()).slice(-8).map(e => `"${e.note.slice(0, 140)}" (${CASE_BY_ID[e.doc as keyof typeof CASE_BY_ID]?.name ?? e.doc})`);
  if (notes.length) lines.push(`Their notes today, in their words: ${notes.join("; ")}.`);
  const since = state.started[state.day] ?? 0;
  const signed = Object.entries(state.debriefs).filter(([, d]) => d?.signedAt && d.signedAt >= since).map(([id, d]) => `${CASE_BY_ID[id as keyof typeof CASE_BY_ID].name}: ${d!.recommendation}, ${d!.bottleneck.slice(0, 160)}`);
  if (signed.length) lines.push(`Debriefs signed today: ${signed.join("; ")}.`);
  return lines.join("\n");
}

// The intern's own marks on the document they are reading: what they highlighted, in which
// colour, and what they wrote beside it.
function marksOn(state: State, doc: string): string {
  const ev = evidenceFor(state, doc);
  if (!ev.length) return "";
  const items = ev.slice(-30).map(e => {
    const what = e.anchor.kind === "text" ? `"${e.anchor.quote.slice(0, 180)}"` : `${e.anchor.label}: ${e.anchor.summary.slice(0, 160)}`;
    return `${COLORS[e.color].label}: ${what}${e.note.trim() ? `; their note: "${e.note.slice(0, 240)}"` : ""}${e.starred ? " (starred)" : ""}`;
  });
  return `Their highlights and notes on this document (${ev.length} in all${ev.length > 30 ? ", latest 30 shown" : ""}):\n${items.join("\n")}`;
}

export function useSwatAssistant(state: State, nav: Nav, dispatch: (a: { type: "ai"; on: boolean }) => void): AssistantAdapter {
  return useMemo<AssistantAdapter>(() => ({
    vi: "swat",
    day: state.day,
    aiOn: state.ai === true,
    enableAi: () => dispatch({ type: "ai", on: true }),
    context: () => ({
      where: where(nav.view),
      progress: [progress(state), nav.view.name === "doc" ? marksOn(state, nav.view.doc) : ""].filter(Boolean).join("\n\n"),
      ids: { doc: nav.view.name === "doc" ? nav.view.doc : "", received: state.received },
    }),
    go: route => {
      const view = parseSwatRoute(route);
      if (!view) return false;
      nav.go(view);
      return true;
    },
  }), [state, nav, dispatch]);
}
