"use client";
import { useMemo } from "react";
import type { AssistantAdapter } from "../assistant/Assistant";
import { type View } from "./content/program";
import { TICKET_BY_ID } from "./content/tickets";
import { parseTechRoute } from "./assistant-routes";
import { codeHandle } from "./code/registry";
import { INITIAL_MAIN } from "./content/repo";
import { branchChanges, canShowFix, daysLate, focusTicket, guideProgress, isMine, mainMoved, openBlocking, stage, taskDone } from "./selectors";
import type { State } from "./store";
import type { Nav } from "./nav";
import { planFor } from "./days";
import { totalDays } from "./store";

// What the help agent needs from the engineering internship: where the intern is, a plain summary
// of what they have done, the file open in the editor, and ways to open pages and code lines.

function where(view: View, file: string | null): string {
  switch (view.name) {
    case "code": return `In the code view${file ? `, with ${file} open in the editor` : ""}.`;
    case "tickets": return view.ticket ? `Reading ticket ${view.ticket}.` : "On the tickets board.";
    case "pulls": return view.pr ? `Looking at pull request #${view.pr}${view.tab ? ` (${view.tab})` : ""}.` : "On the pull requests list.";
    case "messages": return `In Messages${view.thread ? ` with ${view.thread}` : ""}.`;
    case "handbook": return `Reading the handbook${view.page ? ` page ${view.page}` : ""}.`;
    case "docs": return `In Docs${view.doc ? `, the ${view.doc} doc` : ""}.`;
    default: return `On the ${view.name} page.`;
  }
}

function progress(state: State): string {
  const day = planFor(state, state.day);
  const lines = [
    `Workday ${state.day} of ${totalDays(state)}: ${day.title}.${state.clockedOut[state.day] ? " They have clocked out for today." : ""}`,
    `Today's tasks: ${day.tasks.map(t => `${taskDone(state, t, state.day) ? "[done]" : "[to do]"} ${t.title}`).join("; ")}.`,
  ];
  const ticket = focusTicket(state);
  if (ticket) {
    const help = state.help[ticket];
    const g = guideProgress(state, ticket);
    lines.push(`Ticket in hand: ${ticket} (${TICKET_BY_ID[ticket].title}), ${stage(state, ticket)}${daysLate(state, ticket) ? `, carried over ${daysLate(state, ticket)} day(s)` : ""}.`);
    if (g.steps.length) lines.push(`The mentor's plan: ${g.done} of ${g.steps.length} steps done; ${g.steps.map((st, i) => `${i + 1} ${st.step.title} ${st.done ? "[done]" : st.skipped ? "[skipped]" : "[to do]"}`).join("; ")}.`);
    lines.push(`Test runs on this ticket's branch with changes: ${help?.runs ?? 0}; hints opened: ${help?.hints.length ?? 0}; steps shown by the mentor: ${help?.shown.length ?? 0}. Showing the fix is allowed: ${canShowFix(state, ticket) ? "yes" : "no"}.`);
    const notes = state.notes.filter(n => n.ticket === ticket).slice(-6).map(n => `"${n.note.slice(0, 120)}" on ${n.source}`);
    if (notes.length) lines.push(`Their pinned notes: ${notes.join("; ")}.`);
  }
  if (state.repo.branch) {
    lines.push(`Branch: ${state.repo.branch.name}${state.repo.branch.ticket ? ` for ${state.repo.branch.ticket}` : ""}; changed files: ${branchChanges(state).join(", ") || "none"}.`);
    const moved = mainMoved(state);
    if (moved.length) lines.push(`Main has moved on since this branch started (teammates merged changes to ${moved.join(", ")}); the intern's working copy does not have those changes yet.`);
  }
  else lines.push("No branch started; the editor is on main and read only.");
  const mine = state.prs.filter(isMine).map(pr => `#${pr.number} ${pr.title} (${pr.status}${pr.ci ? `, CI ${pr.ci.status}` : ""}${openBlocking(pr).length ? `, ${openBlocking(pr).length} blocking comments open` : ""})`);
  if (mine.length) lines.push(`Their pull requests: ${mine.join("; ")}.`);
  lines.push(`Unread messages from: ${state.unread.join(", ") || "nobody"}; replies still on their way: ${state.pending.length}.`);
  const docs = Object.entries(state.docs).map(([k, d]) => `${k} doc ${d?.signedAt ? "signed" : d?.approvedAt ? "approved" : d?.submittedAt ? "sent for comments" : "started"}`);
  if (docs.length) lines.push(`Docs: ${docs.join("; ")}.`);
  if (state.incident.openedAt) lines.push(`Incident INC-7: ${state.incident.fixedAt ? `fixed by ${state.incident.fixedBy === "swais" ? "Qais" : "the intern"}` : "open"}.`);
  lines.push(`End of day standup for today: ${state.eod[state.day] ? "sent" : "not sent yet"}.`);
  return lines.join("\n");
}

// Every file that differs from day one, as the intern has it now (typing included: the editor
// saves on each keystroke). Their own branch edits come first; the budget keeps requests small.
const FILE_CAP = 16_000, TOTAL_CAP = 48_000;
function changedFiles(all: Record<string, string | null>, open: string | null, mine: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  let total = 0;
  const paths = Object.keys(all).filter(p => typeof all[p] === "string" && all[p] !== INITIAL_MAIN[p] && p !== open);
  paths.sort((a, b) => Number(mine.includes(b)) - Number(mine.includes(a)));
  for (const p of paths) {
    const text = (all[p] as string).slice(0, FILE_CAP);
    if (total + text.length > TOTAL_CAP) continue;
    out[p] = text;
    total += text.length;
  }
  return out;
}

export function useTechAssistant(state: State, nav: Nav, dispatch: (a: { type: "ai"; on: boolean }) => void): AssistantAdapter {
  return useMemo<AssistantAdapter>(() => {
    const files = () => (state.repo.branch ? state.repo.work : state.repo.main);
    return {
      vi: "tech",
      day: state.day,
      aiOn: state.ai === true,
      enableAi: () => dispatch({ type: "ai", on: true }),
      context: () => {
        const open = nav.view.name === "code" ? codeHandle.current?.current() ?? nav.view.file ?? null : null;
        const all = files();
        const text = open ? all[open] : undefined;
        const viewTicket = nav.view.name === "tickets" ? nav.view.ticket : undefined;
        return {
          where: where(nav.view, open),
          progress: progress(state),
          ids: { ticket: viewTicket ?? focusTicket(state) ?? "" },
          file: open && typeof text === "string" ? { path: open, text } : undefined,
          files: Object.keys(all),
          changed: changedFiles(all, open, state.repo.branch ? branchChanges(state) : []),
          deleted: Object.keys(INITIAL_MAIN).filter(path => typeof all[path] !== "string"),
        };
      },
      go: route => {
        const view = parseTechRoute(route, f => f in files());
        if (!view) return false;
        if (view.name === "code" && view.file && nav.view.name === "code" && codeHandle.current) codeHandle.current.open(view.file, view.line);
        else nav.go(view);
        return true;
      },
      code: (file, from, to) => {
        if (nav.view.name === "code" && codeHandle.current) {
          if (to > from) codeHandle.current.select(file, from, to);
          else codeHandle.current.open(file, from);
        } else nav.go({ name: "code", file, line: from });
      },
    };
  }, [state, nav, dispatch]);
}
