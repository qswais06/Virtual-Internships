import type { CaseId, CaseStudy, Category, DocId, HighlightColor, ReadingDoc } from "../types";
import { olive } from "./cases/olive";
import { cedar } from "./cases/cedar";
import { saleh } from "./cases/saleh";
import { sitti } from "./cases/sitti";
import { sukkar } from "./cases/sukkar";
import { layali } from "./cases/layali";
import { programBrief } from "./brief";

export const CASES: CaseStudy[] = [olive, cedar, saleh, sitti, sukkar, layali];
export const CASE_BY_ID = Object.fromEntries(CASES.map(c => [c.id, c])) as Record<CaseId, CaseStudy>;
export function docById(id: DocId): CaseStudy | ReadingDoc { return id === "brief" ? programBrief : CASE_BY_ID[id]; }

export const CAST = {
  manager: { name: "Your manager", role: "Virtual program lead, SWAT", short: "Your manager" },
  mentor: { name: "Your mentor", role: "Virtual senior analyst", short: "Your mentor" },
  qubti: { name: "Suhail Qubti", role: "Operations coordinator", short: "Contact with businesses" },
} as const;

export const COLORS: Record<HighlightColor, { label: string; hint: string; fill: string; edge: string; ink: string }> = {
  problem: { label: "Problem", hint: "A bottleneck, a cost, something going wrong", fill: "rgba(250, 204, 21, 0.38)", edge: "#D4A106", ink: "#7A5A00" },
  strength: { label: "Strength", hint: "Something that works, an asset to build on", fill: "rgba(74, 222, 128, 0.32)", edge: "#22A35A", ink: "#17693B" },
  number: { label: "Key number", hint: "A figure or fact you will want later", fill: "rgba(96, 165, 250, 0.32)", edge: "#3B82F6", ink: "#1D4ED8" },
  question: { label: "Question", hint: "Unclear, missing or worth asking about", fill: "rgba(244, 114, 182, 0.30)", edge: "#DB2777", ink: "#9D174D" },
};

export const CATEGORIES: Record<Category, { label: string; about: string }> = {
  operations: { label: "Operations", about: "How the work flows: planning, timing, capacity, processes." },
  finance: { label: "Finance", about: "Prices, costs, margins, cash and commissions." },
  marketing: { label: "Marketing", about: "How customers find the business and why they choose it." },
  customer: { label: "Customer experience", about: "What customers go through and remember." },
  people: { label: "People", about: "Roles, skills, decision rights and staffing." },
};

export const HOST_CRITERIA = [
  { id: "engagement", label: "Owner engagement", hint: "The person who can say yes is present, interested and can give about three hours a week." },
  { id: "authority", label: "Authority to act", hint: "Someone available during the sprint can approve and implement a change within days." },
  { id: "data", label: "Data for a baseline", hint: "At least one source the squad can measure against, even a notebook." },
  { id: "safety", label: "Safe place to work", hint: "Premises where students can work safely; never a family home or a kitchen during production." },
  { id: "fit", label: "Fit with the cohort", hint: "Suits Full House and the mission profile." },
  { id: "problem", label: "A problem that fits four weeks", hint: "One bottleneck a squad can measure and move by early December." },
] as const;
export type CriterionId = typeof HOST_CRITERIA[number]["id"];

export type View =
  | { name: "today" }
  | { name: "library" }
  | { name: "brief" }
  | { name: "doc"; doc: DocId; exhibit?: string }
  | { name: "messages"; thread?: string }
  | { name: "shortlist" }
  | { name: "squads"; host?: CaseId }
  | { name: "leads" }
  | { name: "kickoff"; host?: CaseId }
  | { name: "final" }
  | { name: "mywork" };

export type TaskRule =
  | { kind: "film"; film: "kickoff" | "worked" }
  | { kind: "read"; doc: DocId }
  | { kind: "evidence"; doc: DocId; min: number }
  | { kind: "debrief"; doc: CaseId }
  | { kind: "allDebriefs" }
  | { kind: "request" }
  | { kind: "shortlistScores" }
  | { kind: "shortlistSubmitted" }
  | { kind: "shortlistFinal" }
  | { kind: "profilesViewed"; min: number }
  | { kind: "longlist" }
  | { kind: "squads" }
  | { kind: "leads" }
  | { kind: "replacement" }
  | { kind: "kickoffs" }
  | { kind: "finalSubmitted" }
  | { kind: "eod" };

export type Task = { id: string; title: string; detail: string; minutes: number; open: View | { name: "film"; film: "kickoff" | "worked" } | { name: "eod" }; rule: TaskRule };

export type DayPlan = {
  day: number;
  week: 1 | 2;
  weekday: string;
  title: string;
  brief: string[];
  tasks: Task[];
  unlocks: string[];
};

const eod = (day: number): Task => ({ id: `d${day}-eod`, title: "Send your manager your end of day update", detail: "Three short answers: what you did, what you found, what you need. This is how your manager keeps track of your work.", minutes: 10, open: { name: "eod" }, rule: { kind: "eod" } });
const investigate = (day: number, doc: CaseId, name: string, minutes: number): Task => ({ id: `d${day}-read-${doc}`, title: `Investigate ${name}`, detail: "Read the case properly. Highlight what matters, add notes in the margin and work the numbers in the exhibits.", minutes, open: { name: "doc", doc }, rule: { kind: "evidence", doc, min: 6 } });
const debrief = (day: number, doc: CaseId, name: string): Task => ({ id: `d${day}-debrief-${doc}`, title: `Wrap up ${name} with your mentor`, detail: "Talk it through, then let your mentor draft the debrief from your conversation and notes. Edit it until it says what you think, and sign it.", minutes: 20, open: { name: "doc", doc }, rule: { kind: "debrief", doc } });

export const DAYS: DayPlan[] = [
  {
    day: 1, week: 1, weekday: "Sunday", title: "Welcome to the SWAT team",
    brief: [
      "Good morning and welcome to Balesh. I'm your virtual manager. I lead SWAT, and for the next two weeks you're on my operations team.",
      "The short version: in November, four student squads go into four small food businesses for four weeks. Before that can happen I need help choosing the businesses, building the squads and matching each squad with a lead. That is your job.",
      "Today is about getting your bearings. Watch the kickoff, read the program brief, then sit with your mentor while he works through our first case, the bakery. After that, try it yourself and keep your own notes. End the day with a short update to me. I'd rather see your honest thinking than a perfect answer.",
    ],
    tasks: [
      { id: "d1-kickoff", title: "Watch the kickoff with your manager", detail: "What SWAT is, what you'll deliver, and a tour of your workspace.", minutes: 5, open: { name: "film", film: "kickoff" }, rule: { kind: "film", film: "kickoff" } },
      { id: "d1-brief", title: "Go through the program brief", detail: "Ten short cards on what SWAT is and the rules every host, squad and lead has to meet. Tap through, or press play and let your manager talk you through them.", minutes: 10, open: { name: "brief" }, rule: { kind: "read", doc: "brief" } },
      { id: "d1-worked", title: "Watch your mentor work through the bakery", detail: "How we read a case, mark evidence, work the numbers, ask for data and reach a recommendation.", minutes: 8, open: { name: "film", film: "worked" }, rule: { kind: "film", film: "worked" } },
      investigate(1, "olive", "The bakery yourself", 45),
      eod(1),
    ],
    unlocks: ["Program brief", "The bakery"],
  },
  {
    day: 2, week: 1, weekday: "Monday", title: "Two cases, two very different problems",
    brief: [
      "Morning. Suhail has finished the files for two more candidates: the study café, a study café near the University of Jordan, and the falafel restaurant in Downtown.",
      "Start by wrapping up the bakery with your mentor so you have one finished debrief. Then read the new cases properly, mark what matters and talk them through with your mentor. By the end of the day I'd like a debrief for each: what the problem is, what kind of problem it is, and whether we should send a squad.",
      "If something you need is missing, ask. Suhail can reach the owners, and both owners reply quickly.",
    ],
    tasks: [debrief(2, "olive", "The bakery"), investigate(2, "cedar", "The study café", 55), debrief(2, "cedar", "The study café"), investigate(2, "saleh", "The falafel restaurant", 55), debrief(2, "saleh", "The falafel restaurant"),
      { id: "d2-request", title: "Ask for one thing that is missing", detail: "Send a request to Suhail or an owner. Say what you need and what decision it will help.", minutes: 10, open: { name: "messages" }, rule: { kind: "request" } }, eod(2)],
    unlocks: ["The study café", "The falafel restaurant"],
  },
  {
    day: 3, week: 1, weekday: "Tuesday", title: "Further from West Amman",
    brief: [
      "Two cases today, and both are further from West Amman, which will matter when you build squads next week. The home kitchen is a home kitchen in Marka. The dessert shop is a dessert shop in Zarqa.",
      "Both owners will tell you what they think the problem is. Check it against the numbers before you agree with them.",
    ],
    tasks: [investigate(3, "sitti", "The home kitchen", 50), debrief(3, "sitti", "The home kitchen"), investigate(3, "sukkar", "The dessert shop", 50), debrief(3, "sukkar", "The dessert shop"), eod(3)],
    unlocks: ["The home kitchen", "The dessert shop"],
  },
  {
    day: 4, week: 1, weekday: "Wednesday", title: "The last file, and loose ends",
    brief: [
      "Last case: the guesthouse in Weibdeh. The guesthouse owner is a friend of Balesh and the numbers are tempting. Read it with the host checklist in mind, not just the size of the opportunity.",
      "Then close your loose ends. Check replies to your requests, update any debrief the new information changes, and make sure every business has your recommendation. Tomorrow you bring me a shortlist.",
    ],
    tasks: [investigate(4, "layali", "The guesthouse", 45), debrief(4, "layali", "The guesthouse"),
      { id: "d4-loose", title: "Close loose ends", detail: "Read replies, attach new evidence, and make sure all six businesses have a signed debrief.", minutes: 30, open: { name: "library" }, rule: { kind: "allDebriefs" } }, eod(4)],
    unlocks: ["The guesthouse"],
  },
  {
    day: 5, week: 1, weekday: "Thursday", title: "Shortlist day",
    brief: [
      "Big day. I need your host shortlist this afternoon: the four businesses you would put in Cohort 1 and one backup. Score each on the host checklist and give me a line on why.",
      "Be honest about the risks. I'd rather hear them now than in week three of the sprint. Your mentor is around if you want a sounding board before you send it.",
    ],
    tasks: [
      { id: "d5-scores", title: "Score your hosts on the checklist", detail: "Six criteria, one to five, for every business you are considering.", minutes: 30, open: { name: "shortlist" }, rule: { kind: "shortlistScores" } },
      { id: "d5-submit", title: "Write and send your shortlist memo", detail: "Your four hosts and a backup, what each squad would work on, and the risks.", minutes: 35, open: { name: "shortlist" }, rule: { kind: "shortlistSubmitted" } },
      eod(5),
    ],
    unlocks: ["Host shortlist"],
  },
  {
    day: 6, week: 2, weekday: "Sunday", title: "Applications are in",
    brief: [
      "Welcome to week two. First, read my notes on your shortlist and lock in your hosts, changing anything you now see differently.",
      "Then the fun part. Applications closed last night and we shortlisted 18 students for Cohort 1. Today, get to know them: read their applications, look at their micro tasks and CVs, and start a longlist for each host. Don't build squads yet.",
    ],
    tasks: [
      { id: "d6-final", title: "Lock in your hosts", detail: "Respond to your manager's notes and confirm the businesses you will build squads for.", minutes: 15, open: { name: "shortlist" }, rule: { kind: "shortlistFinal" } },
      { id: "d6-profiles", title: "Get to know the applicants", detail: "Open at least ten profiles. Read the application, the micro task and the CV.", minutes: 60, open: { name: "squads" }, rule: { kind: "profilesViewed", min: 10 } },
      { id: "d6-longlist", title: "Longlist candidates for each host", detail: "Mark at least two possible students for every host.", minutes: 30, open: { name: "squads" }, rule: { kind: "longlist" } },
      eod(6),
    ],
    unlocks: ["Applicant pool"],
  },
  {
    day: 7, week: 2, weekday: "Monday", title: "Build the squads",
    brief: [
      "Today you build the squads: three or four students per host, a role for each, and a sentence on why each person fits that business.",
      "Watch the formation rules, especially a shared half day and the two per university limit. Byte Squad applied together; decide whether to keep them together, and tell me why.",
    ],
    tasks: [
      { id: "d7-squads", title: "Build a squad for every host", detail: "Three or four students each, with a role and a reason for every person.", minutes: 90, open: { name: "squads" }, rule: { kind: "squads" } },
      eod(7),
    ],
    unlocks: [],
  },
  {
    day: 8, week: 2, weekday: "Tuesday", title: "A lead for every squad",
    brief: [
      "Seven people said yes to leading a squad. We need one per host. Their profiles and my interview notes are in the leads room.",
      "Match one lead to each squad and tell me why. Read the disclosures carefully; I promised our sponsor clean pairings.",
    ],
    tasks: [
      { id: "d8-leads", title: "Match a lead to each squad", detail: "Read the profiles, interview notes and disclosures, then assign and explain.", minutes: 70, open: { name: "leads" }, rule: { kind: "leads" } },
      eod(8),
    ],
    unlocks: ["Squad leads"],
  },
  {
    day: 9, week: 2, weekday: "Wednesday", title: "Kickoff briefs, and a curveball",
    brief: [
      "Two things today. First, bad news: one of your students emailed last night and can no longer take part. Replace them from the remaining applicants and keep the squad within the rules.",
      "Second, write the kickoff brief for each squad: one page they will read before their first visit. What the business is, the problem, what they will measure, and what week one looks like.",
    ],
    tasks: [
      { id: "d9-replace", title: "Replace the student who withdrew", detail: "Pick a replacement and update the reason and role.", minutes: 15, open: { name: "squads" }, rule: { kind: "replacement" } },
      { id: "d9-kickoffs", title: "Write a kickoff brief for every squad", detail: "One page per squad, written for the students who will read it.", minutes: 90, open: { name: "kickoff" }, rule: { kind: "kickoffs" } },
      eod(9),
    ],
    unlocks: ["Kickoff briefs"],
  },
  {
    day: 10, week: 2, weekday: "Thursday", title: "Final review",
    brief: [
      "Last day. Pull everything into the Cohort 1 plan: hosts, squads, leads, kickoff briefs and the risks you see. Write a short summary at the top as if our sponsor were reading it.",
      "When you're ready, send it to me and we'll do the final review. Thank you for these two weeks. I mean it.",
    ],
    tasks: [
      { id: "d10-final", title: "Assemble and send the Cohort 1 plan", detail: "Summary, risks and everything you built. Then read your manager's final review.", minutes: 75, open: { name: "final" }, rule: { kind: "finalSubmitted" } },
      eod(10),
    ],
    unlocks: ["Final review"],
  },
];

export function caseArrived(caseId: CaseId, day: number) { return CASE_BY_ID[caseId].arrivesDay <= day; }
