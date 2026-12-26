"use client";
import type { CaseId, Category, DocId } from "./types";
import { CASE_BY_ID, CASES, CATEGORIES, docById } from "./content/program";
import { LEADS } from "./content/people";
import type { ChatMsg, Debrief, Evidence, State } from "./store";
import { applicantById, hosts, nominated, squadChecks } from "./selectors";

// Client calls to the local AI route, each with a written fallback so the internship works
// without AI. Fallbacks are labelled "guide" in the UI and never pretend to be the character.

const ENDPOINT = "/api/dev/internship";

async function post<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((out as { error?: string }).error ?? "AI unavailable");
  return out as T;
}

export async function aiAvailable(): Promise<boolean> {
  try { const r = await fetch(ENDPOINT, { cache: "no-store" }); return r.ok && (await r.json()).available === true; } catch { return false; }
}

export const notesPayload = (evidence: Evidence[]) => evidence.slice(-40).map(e => ({
  color: e.color, note: e.note, category: e.category ?? "",
  quote: e.anchor.kind === "text" ? e.anchor.quote : `${e.anchor.label}: ${e.anchor.summary}`,
}));

// ── The mentor
function guideMentor(doc: DocId, message: string, evidence: Evidence[]): string {
  const m = message.toLowerCase();
  if (doc === "brief") return "Good place to start. The two sections that matter most for your work are \"What a good host looks like\" and \"How squads are formed\". Highlight the rules you think you will be checked against later; you will use them on Thursday and again next week.";
  const c = CASE_BY_ID[doc];
  const touched = new Set(evidence.map(e => e.anchor.kind === "cells" ? e.anchor.exhibit : e.anchor.block.split(".")[0]));
  const untouched = c.exhibits.find(x => x.kind === "table" && !touched.has(x.id) && ![...touched].some(t => t.startsWith(x.id)));
  if (/start|begin|where|how do i/.test(m)) return `Read the opening and the last section first, so you know what the owner wants. Then skim every exhibit title before reading the middle. When something surprises you, highlight it. For ${c.name}, I would spend real time on the exhibits; the numbers tell a different story from the conversation.`;
  if (/category|kind of problem|type of problem|operations|finance|marketing/.test(m)) return `Look at your yellow highlights and ask where the problem actually lives: in how the work flows (operations), in prices, costs or cash (finance), in how customers find the business (marketing), or in what customers go through (customer experience). If your notes point two ways, pick the one a squad could measure and move in four weeks.`;
  if (/nominate|recommend|host|ready/.test(m)) return `Check it against the host checklist in the program brief: is the person who can say yes available during the sprint, can they act within days, is there a baseline to measure, and is it safe for students? A big problem with no one to approve a fix is not a good four weeks.`;
  if (!evidence.length) return `Nothing marked yet, which is fine. Pick the paragraph that surprised you most and highlight it in yellow, then write one line in the margin about why. We can build from there.`;
  if (untouched) return `Your notes so far are a good start. You have not worked through Exhibit ${untouched.number} yet (${untouched.title}). Try sorting a column and selecting a range; the status bar adds it up for you. Pin anything that changes your view.`;
  return `You have ${evidence.length} notes. Try writing one sentence that starts "The squad would work on..." and check that every word of it is supported by something you highlighted. If a part is not, that is your next question for Suhail or the owner.`;
}

export async function mentorReply(args: { doc: DocId; message: string; history: ChatMsg[]; evidence: Evidence[]; received: string[]; day: number; useAi: boolean }): Promise<{ text: string; mode: "ai" | "guide" }> {
  if (args.useAi) {
    try {
      const out = await post<{ text: string }>({ kind: "mentor", doc: args.doc, message: args.message, day: args.day, received: args.received, notes: notesPayload(args.evidence), history: args.history.slice(-14).map(h => ({ role: h.role, text: h.text })) });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* fall through to written guidance */ }
  }
  return { text: guideMentor(args.doc, args.message, args.evidence), mode: "guide" };
}

function guideDebrief(doc: CaseId, evidence: Evidence[]): Partial<Debrief> {
  const line = (e: Evidence) => {
    const where = e.anchor.kind === "cells" ? e.anchor.label : `"${e.anchor.quote.slice(0, 90)}${e.anchor.quote.length > 90 ? "..." : ""}"`;
    return `${e.note ? e.note + " " : ""}(${where})`;
  };
  const problems = evidence.filter(e => e.color === "problem");
  const counts = evidence.reduce<Record<string, number>>((acc, e) => { if (e.category) acc[e.category] = (acc[e.category] ?? 0) + 1; return acc; }, {});
  const top = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "") as Category | "";
  return {
    category: top,
    bottleneck: problems[0]?.note || "",
    evidence: [...problems, ...evidence.filter(e => e.color === "number")].slice(0, 6).map(line).join("\n"),
    unknowns: evidence.filter(e => e.color === "question").slice(0, 4).map(e => e.note || (e.anchor.kind === "text" ? e.anchor.quote : e.anchor.label)).join("\n"),
    mentorNote: `Written guidance: this draft was arranged from your highlights only. Read it against ${CASE_BY_ID[doc].name}'s host checklist before you sign, and make the bottleneck one sentence a squad could measure.`,
  };
}

export async function debriefDraft(args: { doc: CaseId; history: ChatMsg[]; evidence: Evidence[]; received: string[]; useAi: boolean }): Promise<{ draft: Partial<Debrief>; mode: "ai" | "guide" }> {
  if (args.useAi) {
    try {
      const out = await post<{ draft: Partial<Debrief> }>({ kind: "debrief", doc: args.doc, received: args.received, notes: notesPayload(args.evidence), history: args.history.map(h => ({ role: h.role, text: h.text })) });
      if (out.draft) return { draft: out.draft, mode: "ai" };
    } catch { /* fall through */ }
  }
  return { draft: guideDebrief(args.doc, args.evidence), mode: "guide" };
}

// ── Requests to Suhail, owners and the manager
function score(text: string, keywords: string[]) {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9' ]+/g, " ")} `;
  return keywords.reduce((s, k) => s + (t.includes(` ${k.toLowerCase()}`) ? (k.includes(" ") ? 2 : 1) : 0), 0);
}

export function guideMatches(doc: CaseId, need: string): string[] {
  const ranked = CASE_BY_ID[doc].requestables.map(r => ({ id: r.id, s: score(need, r.keywords) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  return ranked.slice(0, 1).map(x => x.id);
}

export async function requestReply(args: { to: "qubti" | "owner" | "manager"; doc: CaseId | ""; need: string; why: string; history: { role: "intern" | "mentor"; text: string }[]; received: string[]; useAi: boolean }): Promise<{ text: string; matches: string[]; mode: "ai" | "guide" }> {
  if (args.useAi) {
    try {
      const out = await post<{ text: string; matches: string[] }>({ kind: "reply", to: args.to, doc: args.doc, need: args.need, why: args.why, received: args.received, history: args.history.slice(-8) });
      if (out.text) return { ...out, mode: "ai" };
    } catch { /* fall through */ }
  }
  if (args.to === "manager") return { text: "Thanks for asking. Check the program brief first; most rules for hosts, squads and leads are there. If it is a judgement call, make it, write down why, and tell me in your end of day update.", matches: [], mode: "guide" };
  if (!args.doc) return { text: "Which business is this about? Choose one and send it again.", matches: [], mode: "guide" };
  const matches = guideMatches(args.doc, args.need);
  if (!matches.length) return { text: "I don't think that exists in writing. If you tell me what decision it is for, I can check whether anything close exists. Meanwhile, the exhibits may already have part of it.", matches: [], mode: "guide" };
  const r = CASE_BY_ID[args.doc].requestables.find(x => x.id === matches[0])!;
  return { text: r.delay === "nextDay" ? "That needs a day to put together. I'll send it tomorrow." : r.reply, matches, mode: "guide" };
}

// ── The manager's reviews
export function workSummary(state: State) {
  const perCase = CASES.filter(c => c.arrivesDay <= state.day).map(c => `${c.name}: ${state.evidence.filter(e => e.doc === c.id).length} notes, debrief ${state.debriefs[c.id]?.signedAt ? `signed (${state.debriefs[c.id]!.recommendation || "no call"}, ${state.debriefs[c.id]!.category || "no category"})` : "not signed"}`);
  return `${perCase.join("; ")}. Requests sent: ${state.messages.filter(m => m.request).length}.`;
}

export async function eodReply(args: { day: number; did: string; found: string; need: string; state: State; useAi: boolean }): Promise<{ text: string; mode: "ai" | "guide" }> {
  if (args.useAi) {
    try {
      const out = await post<{ text: string }>({ kind: "eod", day: args.day, did: args.did, found: args.found, need: args.need, summary: workSummary(args.state) });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* fall through */ }
  }
  const signed = CASES.filter(c => args.state.debriefs[c.id]?.signedAt).length;
  return { text: `Thanks for the update. ${signed ? `You have ${signed} signed debrief${signed > 1 ? "s" : ""} so far, which is exactly what I need for the shortlist.` : "No debriefs signed yet, so make that the first thing tomorrow."} ${args.need.trim() ? "On your question: check the program brief first, and if it is still unclear, ask me in Messages." : ""}`.trim(), mode: "guide" };
}

export const LEAD_CONFLICTS: Record<string, { host?: CaseId; note: string }> = {
  hani: { host: "cedar", note: "The roastery founder's a coffee roastery supplies the study café." },
  lama: { host: "saleh", note: "The food creator's 2024 ranking reel put the falafel restaurant last and the owner still resents it." },
  reem: { host: "olive", note: "The bakery chain manager is Salma Nsour's cousin." },
  basel: { host: "sukkar", note: "The food reviewer did a paid review for a competitor of the dessert shop, and has no operating experience, so he fits an ambassador role better than a lead." },
  ziad: { note: "The hospitality consultant sees the program as a source of consulting clients, which breaks the no selling to hosts rule." },
};

export async function shortlistReview(args: { state: State; useAi: boolean }): Promise<{ text: string; mode: "ai" | "guide" }> {
  const s = args.state.shortlist;
  if (args.useAi) {
    try {
      const payload = { picks: s.picks.map(id => CASE_BY_ID[id].name), backup: s.backup ? CASE_BY_ID[s.backup].name : "", memo: s.memo, scores: s.scores, debriefs: Object.fromEntries(CASES.map(c => [c.name, args.state.debriefs[c.id] ? { recommendation: args.state.debriefs[c.id]!.recommendation, category: args.state.debriefs[c.id]!.category, bottleneck: args.state.debriefs[c.id]!.bottleneck } : "no debrief"])) };
      const out = await post<{ text: string }>({ kind: "shortlist", shortlist: payload });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* fall through */ }
  }
  const notes = s.picks.map(id => {
    const t = CASE_BY_ID[id].teaching;
    if (t.recommendation === "hold") return `${CASE_BY_ID[id].name}: look again at who can make decisions during the sprint before we commit.`;
    if (t.recommendation === "conditional") return `${CASE_BY_ID[id].name}: good problem, but what condition would you need from the owner before day one?`;
    return `${CASE_BY_ID[id].name}: a sensible pick.`;
  });
  return { text: `Thanks, I've read your shortlist. ${notes.join(" ")} Tomorrow morning, lock in your hosts and change anything you now see differently.`, mode: "guide" };
}

export function finalPlanPayload(state: State) {
  return {
    summary: state.final.summary, risks: state.final.risks, reflection: state.final.reflection,
    hosts: hosts(state).map(h => ({
      host: CASE_BY_ID[h].name, category: state.debriefs[h]?.category, bottleneck: state.debriefs[h]?.bottleneck,
      squad: (state.squads[h]?.members ?? []).map(m => ({ name: applicantById[m.id]?.name, role: m.role, reason: m.reason })),
      lead: LEADS.find(l => l.id === state.squads[h]?.lead)?.name ?? "", leadReason: state.squads[h]?.leadReason ?? "",
      kickoff: state.kickoffs[h] ?? null,
      ruleChecks: squadChecks(state, h).filter(c => !c.ok).map(c => `${c.label}: ${c.detail}`),
    })),
  };
}

export async function finalReview(args: { state: State; useAi: boolean }): Promise<{ text: string; mode: "ai" | "guide" }> {
  if (args.useAi) {
    try {
      const out = await post<{ text: string }>({ kind: "final", plan: finalPlanPayload(args.state) });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* fall through */ }
  }
  const lines = hosts(args.state).map(h => {
    const failing = squadChecks(args.state, h).filter(c => !c.ok).map(c => c.label.toLowerCase());
    const lead = args.state.squads[h]?.lead;
    const conflict = lead && LEAD_CONFLICTS[lead] && (!LEAD_CONFLICTS[lead].host || LEAD_CONFLICTS[lead].host === h) ? ` Check the lead: ${LEAD_CONFLICTS[lead].note}` : "";
    return `${CASE_BY_ID[h].name}: ${failing.length ? `the squad still needs work on ${failing.join(", ")}.` : "the squad meets the formation rules."}${conflict}`;
  });
  return { text: `Thank you for the plan. ${lines.join(" ")} You built this over two weeks from six messy files and eighteen applications; that is real work. Keep doing what you did best here: writing down why.`, mode: "guide" };
}

export function docTitle(doc: DocId) { const d = docById(doc); return "name" in d ? d.name : d.title; }
export { nominated, CATEGORIES };
