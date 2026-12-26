import { GUIDE_BY_TICKET } from "../tech/content/guides";
import type { TicketId } from "../tech/content/tickets";
import { PROGRAM_ITEMS, PROGRAM_NAME } from "./program";
import type { ConsoleState, HelpEvent, Intern, ItemFacts, Member, Message, Standup } from "./types";

// Sample data for the local preview. Interns carry neutral labels (Intern A, Intern B), not
// invented personal names; the three team members
// are the Balesh team names the internship already uses with their permission. Nothing here
// is a real student record.

export const SAMPLE_TODAY = 7;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// Short notation for what each intern did on the twelve items, in program order:
// [done day, review rounds] when delivered, "M" missed, or the stage words when unfinished.
type Spec = [number, number?] | "M" | string | null;
type Profile = {
  name: string; university: string; major: string; day: number; idle: number;
  items: Spec[]; help: { hint: number; shown: number; asked: number; declared?: number };
  skipStandups?: number[]; requests: number; notes: number; threads: [number, number];
};

const PROFILES: Profile[] = [
  { name: "Intern A", university: "Princess Sumaya University for Technology", major: "Computer Science", day: 7, idle: 1.5,
    items: [[1, 1], [2, 1], [3], [4], [5, 1], [6, 2], [7, 1], "draft started"], help: { hint: 2, shown: 0, asked: 2 }, requests: 6, notes: 14, threads: [5, 5] },
  { name: "Intern B", university: "University of Jordan", major: "Software Engineering", day: 7, idle: 3,
    items: [[1, 2], [2, 1], [3], [4], [6, 2], "pull request open, waiting for review", "investigating, no branch yet"], help: { hint: 5, shown: 1, asked: 2 }, requests: 4, notes: 9, threads: [7, 6] },
  { name: "Intern C", university: "German Jordanian University", major: "Computer Engineering", day: 7, idle: 0.5,
    items: [[1, 1], [2, 1], [3], [5], [5, 1], [6, 1], [7, 1], "not started"], help: { hint: 4, shown: 7, asked: 2 }, requests: 2, notes: 6, threads: [4, 4] },
  { name: "Intern D", university: "Jordan University of Science and Technology", major: "Computer Science", day: 5, idle: 58,
    items: [[1, 2], [3, 3], "M", "draft started", "not started", "not started", "not started"], help: { hint: 3, shown: 2, asked: 1 }, skipStandups: [4], requests: 1, notes: 3, threads: [6, 3] },
  { name: "Intern E", university: "Yarmouk University", major: "Information Technology", day: 7, idle: 2,
    items: [[1, 2], [2, 2], [3], [4], [5, 1], [6, 1], [7, 1], [7]], help: { hint: 2, shown: 1, asked: 9, declared: 1 }, requests: 9, notes: 17, threads: [8, 8] },
  { name: "Intern F", university: "Hashemite University", major: "Computer Science", day: 7, idle: 5,
    items: [[1, 3], [2, 2], [3], [4], [5, 3], [6, 2], "pull request open, CI red"], help: { hint: 1, shown: 0, asked: 1 }, skipStandups: [3, 5, 6], requests: 1, notes: 4, threads: [9, 5] },
  { name: "Intern G", university: "University of Jordan", major: "Computer Science", day: 7, idle: 4,
    items: [[1, 1], [2, 2], [3], [4], [5, 2], [7, 1], "a failing test written, fix not done yet"], help: { hint: 3, shown: 1, asked: 2 }, requests: 3, notes: 8, threads: [5, 5] },
  { name: "Intern H", university: "Princess Sumaya University for Technology", major: "Data Science", day: 7, idle: 6,
    items: [[1, 1], [2, 1], "M", [4], [5, 2], [6, 1], "investigating, no branch yet"], help: { hint: 2, shown: 1, asked: 3 }, requests: 3, notes: 7, threads: [4, 4] },
];

const QUESTIONS: Partial<Record<string, string[]>> = {
  "BAL-141": ["Where is the stipend label built?", "Why is the stipend stored in fils?", "How do I run only the format tests?"],
  "BAL-152": ["Which time zone does the server use?", "Is there a helper for Amman dates?", "How do I test a time after midnight?"],
  "PR-57": ["Should a small style point block the merge?", "How do I comment on one line?"],
  "DOC-design": ["How long should the design doc be?", "What belongs in out of scope?"],
  "BAL-160": ["Which Arabic letters should be treated as the same?", "Should search match words in any order?"],
  "BAL-170": ["How does the app write true and false in links?", "What should happen with a filter the app does not know?"],
  "INC-7": ["Which change went out this morning?", "How do I filter the logs to errors only?"],
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const ITEM_IDS = PROGRAM_ITEMS.map(i => i.id);
const evidenceFor = (id: string, n: number) => (id === "PR-57" ? "Review on #57, changes requested" : id.startsWith("DOC-") ? PROGRAM_ITEMS.find(i => i.id === id)!.title : `Pull request #${62 + n}`);

function helpFor(p: Profile, index: number, items: Record<string, ItemFacts>): HelpEvent[] {
  const rand = rng(index * 97 + 13);
  const worked = ITEM_IDS.filter(id => items[id] && (items[id].doneDay || items[id].stage !== "not started"));
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const out: HelpEvent[] = [];
  const add = (kind: HelpEvent["kind"], n: number) => {
    for (let i = 0; i < n; i++) {
      const item = pick(worked.filter(id => kind !== "hint" && kind !== "shown" ? true : Boolean(GUIDE_BY_TICKET[id as TicketId])));
      if (!item) continue;
      const def = PROGRAM_ITEMS.find(x => x.id === item)!;
      const day = Math.min(p.day, items[item].doneDay ?? def.day);
      const step = GUIDE_BY_TICKET[item as TicketId] ? pick(GUIDE_BY_TICKET[item as TicketId]!.steps) : undefined;
      const id = `${kind}-${index}-${out.length}`;
      if (kind === "hint" && step) out.push({ id, day, item, kind, text: `Hint for "${step.title}": ${step.hint}`, after: rand() < 0.8 ? "Then they did the step themselves." : "The step is still open." });
      else if (kind === "shown" && step) out.push({ id, day, item, kind, text: `The mentor showed "${step.title}" in the workspace.`, after: rand() < 0.7 ? "The step is done." : "The step is still open." });
      else if (kind === "asked") out.push({ id, day, item, kind, text: pick(QUESTIONS[item] ?? ["How should I start this?"]), after: "Answered in the chat with the mentor." });
      else if (kind === "declared") out.push({ id, day, item: undefined, kind, text: "Used a general AI chat to explain a regular expression.", after: "Declared by the intern." });
    }
  };
  add("hint", p.help.hint); add("shown", p.help.shown); add("asked", p.help.asked); add("declared", p.help.declared ?? 0);
  return out.sort((a, b) => b.day - a.day);
}

function standupsFor(p: Profile, items: Record<string, ItemFacts>): Standup[] {
  const out: Standup[] = [];
  for (let day = 1; day < p.day; day++) {
    if (p.skipStandups?.includes(day)) continue;
    const today = PROGRAM_ITEMS.filter(i => i.day === day);
    const shipped = today.filter(i => items[i.id]?.doneDay === day).map(i => i.id);
    const open = today.filter(i => !items[i.id]?.doneDay).map(i => i.id);
    out.push({
      day,
      did: shipped.length ? `Finished ${shipped.join(" and ")}.` : `Worked on ${today.map(i => i.id).join(" and ") || "earlier tickets"}.`,
      found: day === 2 ? "The deadline check used the server clock instead of Amman time." : day === 4 ? "Most failed searches mix letter forms, so normalising both sides matters more than new fields." : day === 6 ? "Old links write flags as true, so reading has to accept both." : "Writing the failing test first saved me time.",
      blocked: open.length ? `${open.join(" and ")} still open; I will finish it tomorrow morning.` : "",
    });
  }
  return out;
}

function sampleIntern(p: Profile, index: number, now: number): Intern {
  const items: Record<string, ItemFacts> = {};
  p.items.forEach((spec, i) => {
    const id = ITEM_IDS[i];
    if (spec === null) return;
    if (spec === "M") items[id] = { missed: true, stage: "#57 merged before a review was sent" };
    else if (typeof spec === "string") items[id] = { stage: spec };
    else items[id] = { doneDay: spec[0], reviewRounds: spec[1], evidence: evidenceFor(id, index * 3 + i) };
  });
  const first = `intern-${p.name.slice(-1).toLowerCase()}`;
  return {
    id: `i-${first}`, name: p.name, email: `${first}@student.example`, university: p.university, major: p.major,
    status: "active", source: "sample", addedAt: now - 9 * DAY, day: p.day, lastActive: now - p.idle * HOUR,
    items, help: helpFor(p, index, items), standups: standupsFor(p, items), requests: p.requests, notes: p.notes,
    threads: { received: p.threads[0], answered: p.threads[1] },
  };
}

// The cohort started six workdays before today (Sunday to Thursday weeks), so today is day 7.
function cohortStart(now: number) {
  const d = new Date(now);
  let workdays = SAMPLE_TODAY - 1;
  while (workdays > 0) { d.setDate(d.getDate() - 1); if (d.getDay() !== 5 && d.getDay() !== 6) workdays--; }
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

export function seedState(now = Date.now()): ConsoleState {
  const members: Member[] = [
    { id: "m-swais", name: "Qais Swais", email: "qais@company.example", role: "owner", title: "Engineering lead", status: "active", addedAt: now - 20 * DAY },
    { id: "m-qubti", name: "Suhail Qubti", email: "suhail@company.example", role: "admin", title: "Product and partnerships", status: "active", addedAt: now - 18 * DAY },
    { id: "m-nsour", name: "Salma Nsour", email: "salma@company.example", role: "reviewer", title: "Quality and support", status: "active", addedAt: now - 18 * DAY },
    { id: "m-talent", name: "", email: "talent@company.example", role: "viewer", title: "Talent team", status: "invited", addedAt: now - 2 * DAY },
  ];
  const interns = PROFILES.map((p, i) => sampleIntern(p, i, now));
  interns.push({
    id: "i-intern-i", name: "Intern I", email: "intern-i@student.example", university: "Al Hussein Technical University", major: "Software Engineering",
    status: "invited", source: "sample", addedAt: now - 3 * DAY, day: 0, lastActive: 0, items: {}, help: [], standups: [], requests: 0, notes: 0, threads: { received: 0, answered: 0 },
  });
  const msg = (from: string, text: string, ago: number): Message => ({ id: `msg-${from}-${ago}`, from, text, at: now - ago * HOUR });
  return {
    v: 1, company: "Balesh Engineering", program: PROGRAM_NAME, cohort: "Cohort 1", startedAt: cohortStart(now), today: SAMPLE_TODAY,
    viewer: "m-swais", members, interns, tasks: [], done: {},
    messages: {
      all: [msg("m-swais", "Welcome to week two. Demo day is Thursday. Keep your daily updates short and honest; telling us early that you are stuck is a good thing.", 30)],
      "i-intern-d": [msg("m-nsour", "Hi, BAL-160 has not moved since Thursday. Is anything blocking you? Happy to get on a call.", 26)],
      "i-intern-b": [msg("intern", "Is it OK if I finish BAL-170 tomorrow morning? The review came back with two changes.", 20), msg("m-swais", "Yes, that is fine. Answer both comments first, then push. Thanks for telling us early.", 19)],
      "i-intern-c": [msg("m-nsour", "Nice work on INC-7 today. Next time, try the steps yourself before asking the mentor to show them; you are closer than you think.", 3)],
      "i-intern-e": [msg("intern", "For the release notes on Thursday, can I see which employers asked for Arabic search? I want to name the change in their words.", 1)],
    },
    read: { all: now, "i-intern-d": now, "i-intern-b": now - 20 * HOUR, "i-intern-c": now },
    notes: { "i-intern-f": "Fast, but pushes before tests pass. Pair them with the mentor on review comments." },
    reviews: {},
  };
}
