import type { CaseId, Slot } from "./types";
import { CASES, DAYS, HOST_CRITERIA, docById, type Task } from "./content/program";
import { APPLICANTS, FAMILIES } from "./content/people";
import type { State } from "./store";

export const applicantById = Object.fromEntries(APPLICANTS.map(a => [a.id, a]));

export function evidenceFor(state: State, doc: string) { return state.evidence.filter(e => e.doc === doc); }

export function readShare(state: State, doc: string) {
  const sections = docById(doc as CaseId).sections.length;
  const seen = state.reading[doc as CaseId]?.seen.length ?? 0;
  return state.reading[doc as CaseId]?.done ? 1 : Math.min(1, seen / Math.max(1, sections));
}

export function nominated(state: State): CaseId[] {
  return CASES.filter(c => {
    const d = state.debriefs[c.id];
    return d?.signedAt && (d.recommendation === "nominate" || d.recommendation === "conditional");
  }).map(c => c.id);
}

// Hosts the intern is building squads for: the confirmed shortlist, else signed nominations.
export function hosts(state: State): CaseId[] {
  return state.shortlist.picks.length ? state.shortlist.picks : nominated(state).slice(0, 4);
}

export function fullyScored(state: State, id: CaseId) {
  const scores = state.shortlist.scores[id] ?? {};
  return HOST_CRITERIA.every(c => typeof scores[c.id] === "number");
}

export function scoreTotal(state: State, id: CaseId) {
  const scores = state.shortlist.scores[id] ?? {};
  return HOST_CRITERIA.reduce((sum, c) => sum + (scores[c.id] ?? 0), 0);
}

export function placedIn(state: State, studentId: string): CaseId | undefined {
  return (Object.keys(state.squads) as CaseId[]).find(h => state.squads[h]?.members.some(m => m.id === studentId));
}

export type Check = { id: string; ok: boolean; label: string; detail: string };

const SLOTS: Slot[] = ["SunAM", "SunPM", "MonAM", "MonPM", "TueAM", "TuePM", "WedAM", "WedPM", "ThuAM", "ThuPM"];

export function sharedSlots(ids: string[]): Slot[] {
  if (!ids.length) return [];
  return SLOTS.filter(slot => ids.every(id => applicantById[id]?.slots.includes(slot)));
}

// Formation rules from the program brief. Informational: they describe the squad, they do not grade it.
export function squadChecks(state: State, host: CaseId): Check[] {
  const squad = state.squads[host];
  const ids = squad?.members.map(m => m.id) ?? [];
  const people = ids.map(id => applicantById[id]).filter(Boolean);
  const families = new Set(people.flatMap(p => [p.family]));
  const anyFamily = (f: string) => people.some(p => p.family === f || p.second === f);
  const unis = people.reduce<Record<string, number>>((acc, p) => { acc[p.uniShort] = (acc[p.uniShort] ?? 0) + 1; return acc; }, {});
  const crowded = Object.entries(unis).filter(([, n]) => n > 2).map(([u]) => u);
  const women = people.filter(p => p.gender === "F").length;
  const shared = sharedSlots(ids);
  const elsewhere = ids.filter(id => (Object.keys(state.squads) as CaseId[]).some(h => h !== host && state.squads[h]?.members.some(m => m.id === id)));
  const missingRoles = squad?.members.filter(m => !m.role).length ?? 0;
  const missingReasons = squad?.members.filter(m => m.reason.trim().length < 12).length ?? 0;
  return [
    { id: "size", ok: ids.length >= 3 && ids.length <= 4, label: "Three or four students", detail: `${ids.length} placed` },
    { id: "mix", ok: anyFamily("numbers") && anyFamily("content") && anyFamily("tech"), label: "Numbers, content and tech covered", detail: ["numbers", "content", "tech"].filter(f => !anyFamily(f)).map(f => FAMILIES[f as keyof typeof FAMILIES].short).join(", ") ? `Missing: ${["numbers", "content", "tech"].filter(f => !anyFamily(f)).map(f => FAMILIES[f as keyof typeof FAMILIES].short).join(", ")}` : `${families.size} primary strengths` },
    { id: "slot", ok: ids.length > 0 && shared.length > 0, label: "A shared half day", detail: shared.length ? shared.map(s => s.replace("AM", " morning").replace("PM", " afternoon")).join(", ") : "No common half day yet" },
    { id: "uni", ok: crowded.length === 0, label: "At most two from one university", detail: crowded.length ? `Three or more from ${crowded.join(", ")}` : "Spread across universities" },
    { id: "gender", ok: ids.length === 0 || women / ids.length >= 0.4, label: "Gender balance near target", detail: `${women} of ${ids.length} are women` },
    { id: "single", ok: elsewhere.length === 0, label: "Nobody placed twice", detail: elsewhere.length ? `${elsewhere.map(id => applicantById[id].name.split(" ")[0]).join(", ")} also in another squad` : "Each student in one squad" },
    { id: "roles", ok: ids.length > 0 && missingRoles === 0 && missingReasons === 0, label: "A role and a reason for everyone", detail: missingRoles || missingReasons ? `${missingRoles} without a role, ${missingReasons} without a reason` : "Complete" },
  ];
}

export function squadComplete(state: State, host: CaseId) {
  const squad = state.squads[host];
  if (!squad) return false;
  return squad.members.length >= 3 && squad.members.length <= 4 && squad.members.every(m => m.role && m.reason.trim().length >= 12);
}

export function taskDone(state: State, task: Task, day: number): boolean {
  const r = task.rule;
  switch (r.kind) {
    case "film": return Boolean(state.films[r.film]);
    case "read": return readShare(state, r.doc) >= 0.8;
    case "evidence": return evidenceFor(state, r.doc).length >= r.min;
    case "debrief": return Boolean(state.debriefs[r.doc]?.signedAt);
    case "allDebriefs": return CASES.every(c => state.debriefs[c.id]?.signedAt);
    case "request": return state.messages.some(m => m.request);
    case "shortlistScores": return CASES.filter(c => fullyScored(state, c.id)).length >= 4;
    case "shortlistSubmitted": return Boolean(state.shortlist.submittedAt);
    case "shortlistFinal": return Boolean(state.shortlist.finalAt);
    case "profilesViewed": return state.viewed.length >= r.min;
    case "longlist": { const h = hosts(state); return h.length > 0 && h.every(id => (state.longlist[id]?.length ?? 0) >= 2); }
    case "squads": { const h = hosts(state); return h.length > 0 && h.every(id => squadComplete(state, id)); }
    case "leads": { const h = hosts(state); return h.length > 0 && h.every(id => state.squads[id]?.lead && (state.squads[id]?.leadReason.trim().length ?? 0) >= 12); }
    case "replacement": return !state.withdrawn || (state.squads[state.withdrawn.host]?.members.length ?? 0) >= 3;
    case "kickoffs": { const h = hosts(state); return h.length > 0 && h.every(id => kickoffWritten(state, id)); }
    case "finalSubmitted": return Boolean(state.final.submittedAt);
    case "eod": return Boolean(state.eod[day]);
  }
}

export function dayProgress(state: State, day: number) {
  const plan = DAYS[day - 1];
  const done = plan.tasks.filter(t => taskDone(state, t, day)).length;
  return { done, total: plan.tasks.length, minutes: plan.tasks.reduce((s, t) => s + t.minutes, 0) };
}

export function canStartNext(state: State, now: number) {
  const out = state.clockedOut[state.day];
  if (!out || state.day >= 10) return false;
  if (state.pacing === "self") return true;
  return new Date(out).toDateString() !== new Date(now).toDateString();
}

// A kickoff brief counts once it is substantial and every [placeholder] from the template is replaced.
export function kickoffWritten(state: State, host: CaseId) {
  const text = state.kickoffs[host]?.text.trim() ?? "";
  return text.length >= 200 && !/\[[^\]]+\]/.test(text);
}

export function totalMinutes() { return DAYS.reduce((s, d) => s + d.tasks.reduce((a, t) => a + t.minutes, 0), 0); }
