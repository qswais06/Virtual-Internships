import { DOC_SPECS } from "../tech/content/program";
import { aiLog } from "../tech/ailog";
import { carryOver, isMine, stage } from "../tech/selectors";
import { readState, STORAGE_KEY, type State } from "../tech/store";
import { PLAN, PROGRAM_DAYS, type ProgramItem } from "./program";
import type { HelpEvent, Intern, ItemFacts } from "./types";

// ── The intern working in this browser
// The internship keeps its state in this browser for now. Reading it here shows real work in
// the console next to the sample cohort; a server copy replaces this when accounts exist.

const dayOf = (state: State, at: number | undefined) => {
  if (!at) return undefined;
  let day: number | undefined;
  for (const [d, start] of Object.entries(state.started)) if (start <= at && (day === undefined || Number(d) > day)) day = Number(d);
  return day ?? state.day;
};

function facts(state: State, p: ProgramItem): ItemFacts {
  const r = p.rule;
  if (r.kind === "merged") {
    const prs = state.prs.filter(x => x.ticket === r.ticket && isMine(x));
    const merged = prs.find(x => x.status === "merged");
    if (r.ticket === "INC-7" && !merged && state.incident.fixedBy === "swais") return { handed: true, stage: "A teammate shipped the fix first" };
    if (merged) {
      const rounds = 1 + merged.reviews.filter(v => v.author !== "intern" && v.verdict === "changes").length;
      return { doneDay: merged.mergedDay ?? state.day, reviewRounds: rounds, evidence: `Pull request #${merged.number}` };
    }
    return { stage: stage(state, r.ticket) };
  }
  if (r.kind === "reviewed") {
    const pr = state.prs.find(x => x.number === r.pr);
    const review = pr?.reviews.find(v => v.author === "intern");
    if (review) return { doneDay: dayOf(state, review.at), evidence: `Review on #${r.pr}, ${review.verdict === "approve" ? "approved" : review.verdict === "changes" ? "changes requested" : "comments"}` };
    if (carryOver(state).some(c => c.status === "missed" && c.task.rule.kind === "reviewed")) return { missed: true, stage: `#${r.pr} merged before a review was sent` };
    return { stage: state.seenPrs.includes(r.pr) ? "reading the pull request" : "not started" };
  }
  const d = state.docs[r.doc];
  const at = r.state === "approved" ? d?.approvedAt : r.state === "signed" ? d?.signedAt : d?.submittedAt;
  if (at) return { doneDay: dayOf(state, at), evidence: DOC_SPECS[r.doc].title };
  if (d?.submittedAt) return { stage: "sent for review" };
  return { stage: d && Object.values(d.fields).some(v => v.trim()) ? "draft started" : "not started" };
}

const KIND: Record<string, HelpEvent["kind"]> = { Hint: "hint", Shown: "shown", Asked: "asked", Declared: "declared" };

export function internFromState(state: State): Intern {
  const items = Object.fromEntries(PLAN.map(p => [p.id, facts(state, p)]));
  const ids = new Set(PLAN.map(p => p.id));
  const help: HelpEvent[] = aiLog(state).map(e => ({ id: e.id, day: e.day, item: ids.has(e.what) ? e.what : undefined, kind: KIND[e.tag], text: e.text, after: e.after }));
  const standups = Object.entries(state.eod).map(([day, e]) => {
    const f = e.fields;
    return { day: Number(day), did: f.did ?? f.well ?? f.shipped ?? "", found: f.found ?? f.learned ?? "", blocked: f.blocked ?? f.unfinished ?? "" };
  }).sort((a, b) => a.day - b.day);
  const mine = state.prs.filter(p => p.author === "intern");
  const received = mine.flatMap(p => p.threads.filter(t => t.author !== "intern" && !t.draft));
  const answered = received.filter(t => t.resolved || t.replies.some(x => x.author === "intern")).length;
  const times = [
    ...Object.values(state.started), ...Object.values(state.eod).map(e => e.at),
    ...state.messages.filter(m => m.from === "intern").map(m => m.at), ...state.notes.map(n => n.at),
    ...Object.values(state.chats).flat().filter(m => m.role === "intern").map(m => m.at),
    ...Object.values(state.docs).map(d => d?.updatedAt ?? 0),
  ].filter(t => t > 0);
  const finished = state.day >= PROGRAM_DAYS && Boolean(state.eod[PROGRAM_DAYS]);
  return {
    id: "browser", name: "Intern in this browser", email: "", university: "Live from the internship", major: "",
    status: finished ? "finished" : "active", source: "browser", addedAt: Math.min(...times, Date.now()),
    day: state.day, lastActive: times.length ? Math.max(...times) : Date.now(), items, help, standups,
    requests: state.messages.filter(m => m.from === "intern" && m.request).length, notes: state.notes.length,
    threads: { received: received.length, answered },
  };
}

// Null when this browser has never opened the internship.
export function readLiveIntern(): Intern | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return internFromState(readState(raw));
  } catch { return null; }
}

export const LIVE_KEYS = [STORAGE_KEY, "balesh:assistant:tech:v1"];
