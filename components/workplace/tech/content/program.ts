import type { TicketId } from "./tickets";

// The ten workdays. Each morning the manager sends a brief (also a voice note); tasks tick
// themselves off from the work, never from a quiz. Day 1 is Sunday 4 October 2026.

export type DocKind = "design" | "postmortem" | "release" | "demo";
export type Film = "kickoff" | "worked" | "company";

export type View =
  | { name: "today" }
  | { name: "tickets"; ticket?: TicketId }
  | { name: "code"; file?: string; line?: number }
  | { name: "pulls"; pr?: number; tab?: "conversation" | "files" | "checks" }
  | { name: "messages"; thread?: string }
  | { name: "observe" }
  | { name: "handbook"; page?: string }
  | { name: "docs"; doc?: DocKind }
  | { name: "mywork" };

export type TaskRule =
  | { kind: "film"; film: Film }
  | { kind: "cards" }
  | { kind: "coffee"; min: number }
  | { kind: "merged"; ticket: TicketId }
  | { kind: "investigated"; ticket: TicketId }
  | { kind: "asked"; ticket: TicketId }
  | { kind: "notes"; ticket: TicketId; min: number }
  | { kind: "reviewed"; pr: number }
  | { kind: "replied"; pr: number }
  | { kind: "opened"; pr: number }
  | { kind: "doc"; doc: DocKind; state: "submitted" | "approved" | "signed" }
  | { kind: "eod" }
  // a task from the company running the cohort, done when a reviewer marks it done.
  | { kind: "company"; id: string };

export type Task = { id: string; title: string; detail: string; minutes: number; open: View | { name: "film"; film: Film } | { name: "eod" } | { name: "cards" } | { name: "company"; id: string }; rule: TaskRule };

export type DayPlan = { day: number; week: 1 | 2; weekday: string; date: string; title: string; brief: string[]; tasks: Task[]; oneOnOne?: boolean };

export const eod = (day: number, oneOnOne = false): Task => oneOnOne
  ? { id: `d${day}-eod`, title: "Weekly one to one with your manager", detail: "On Thursdays the standup becomes a one to one: what went well, what you learned, your priorities, and anything in your way.", minutes: 15, open: { name: "eod" }, rule: { kind: "eod" } }
  : { id: `d${day}-eod`, title: "Send your manager your standup", detail: "Three short answers: what you did, what you found or decided, what is blocking you. Your manager answers first thing tomorrow.", minutes: 10, open: { name: "eod" }, rule: { kind: "eod" } };

export const DAYS: DayPlan[] = [
  {
    day: 1, week: 1, weekday: "Sunday", date: "2026-10-04", title: "Your first fix: stipends that look wrong",
    brief: [
      "Good morning and welcome to Balesh. I'm your virtual manager. For the next two weeks you're on our engineering team, working in the same code and the same way we do.",
      "Students use Balesh to find internships, apply, and buy Premium. You'll fix real bugs in that app, review a teammate's code, build a feature, and handle at least one bad morning in production.",
      "Today: watch the kickoff, flip through how we work, then watch your mentor fix a bug from start to finish. After that it's your turn. Salma has a bug from students about stipends; fix it, open your first pull request and get it merged. Say hello to the team too, and end the day with a short standup to me.",
    ],
    tasks: [
      { id: "d1-kickoff", title: "Watch the kickoff with your manager", detail: "What the team does, what your two weeks look like, and a tour of your workspace.", minutes: 5, open: { name: "film", film: "kickoff" }, rule: { kind: "film", film: "kickoff" } },
      { id: "d1-cards", title: "Flip through how we work", detail: "Eight short cards from your mentor on how the team ships, reviews and asks for help.", minutes: 6, open: { name: "cards" }, rule: { kind: "cards" } },
      { id: "d1-worked", title: "Watch your mentor fix a bug, start to merge", detail: "Reproduce, find the code, write a failing test, fix, open a pull request, merge. The whole loop once, in real code.", minutes: 7, open: { name: "film", film: "worked" }, rule: { kind: "film", film: "worked" } },
      { id: "d1-bal141", title: "Fix BAL-141: stipends look wrong", detail: "Reproduce both student complaints, fix them with tests, open a pull request and get it merged.", minutes: 60, open: { name: "tickets", ticket: "BAL-141" }, rule: { kind: "merged", ticket: "BAL-141" } },
      { id: "d1-hello", title: "Say hello to three teammates", detail: "Introduce yourself and ask each one what they work on. You'll need them later.", minutes: 15, open: { name: "messages" }, rule: { kind: "coffee", min: 3 } },
      eod(1),
    ],
  },
  {
    day: 2, week: 1, weekday: "Monday", date: "2026-10-05", title: "A bug that cost students a chance",
    brief: [
      "Morning. Overnight, three students were rejected as late for an internship they applied to before the deadline, or so our app told them. That's the worst kind of bug: it costs students real chances and makes us look careless to employers.",
      "Salma has the details on BAL-152. Don't start in the code. Reproduce it first; the preview has a clock you can set. Ask Salma or Qais for anything you need, and write a test that fails for the right reason before you fix anything.",
    ],
    tasks: [
      { id: "d2-reproduce", title: "Reproduce BAL-152 and keep notes", detail: "Make the bug happen on purpose. Pin what you find to the ticket: a code line, a time, a screenshot.", minutes: 25, open: { name: "tickets", ticket: "BAL-152" }, rule: { kind: "investigated", ticket: "BAL-152" } },
      { id: "d2-ask", title: "Ask Salma or Qais for what you need", detail: "Say what you need and why. Their replies can carry data that isn't in the ticket.", minutes: 10, open: { name: "messages" }, rule: { kind: "asked", ticket: "BAL-152" } },
      { id: "d2-fix", title: "Fix BAL-152 with a test that fails first", detail: "Test the night after a deadline, not only the afternoon. Then open a pull request and get it merged.", minutes: 60, open: { name: "code" }, rule: { kind: "merged", ticket: "BAL-152" } },
      eod(2),
    ],
  },
  {
    day: 3, week: 1, weekday: "Tuesday", date: "2026-10-06", title: "Review a teammate's code",
    brief: [
      "Today you're the reviewer. Qais built promo codes for Premium, so our university partners can offer discounts, and he asked for your eyes on pull request 57. Review it as if it's going to production, because it is.",
      "Read the description, run the code, and leave comments on the lines that worry you. Be specific and kind: say what could go wrong and suggest what to do. Then approve, or request changes. Questions are fine too.",
      "Your mentor will read your review afterwards and tell you what he would have added.",
    ],
    tasks: [
      { id: "d3-read", title: "Read #57 and run its code", detail: "Description first, then the files. Check out what each change does, not just what it says.", minutes: 20, open: { name: "pulls", pr: 57 }, rule: { kind: "opened", pr: 57 } },
      { id: "d3-review", title: "Review #57: line comments and a verdict", detail: "Comment on the exact lines. Mark what must change before merging as blocking. Approve or request changes.", minutes: 60, open: { name: "pulls", pr: 57, tab: "files" }, rule: { kind: "reviewed", pr: 57 } },
      { id: "d3-reply", title: "Answer Qais's replies", detail: "He will push back on some comments. Agree, explain, or let it go, but answer.", minutes: 15, open: { name: "pulls", pr: 57 }, rule: { kind: "replied", pr: 57 } },
      eod(3),
    ],
  },
  {
    day: 4, week: 1, weekday: "Wednesday", date: "2026-10-07", title: "Understand before you build",
    brief: [
      "Suhail has a bigger one for you: students who search in Arabic often find nothing, even when we have the internship. This is a feature, not a bug fix, so we start with understanding.",
      "Read his brief on BAL-160, ask Qais for the search data, and look at how listings and search work today. Then write a one page design doc: the problem, what the data says, what you'll build and what you won't, and how you'll test it. Your mentor will comment before you write code.",
      "Qais merged the promo codes this morning, so main has moved. Pull it before you start.",
    ],
    tasks: [
      { id: "d4-ask", title: "Ask Qais for the search data", detail: "Real searches that returned nothing are your best test cases.", minutes: 15, open: { name: "messages", thread: "swais" }, rule: { kind: "asked", ticket: "BAL-160" } },
      { id: "d4-explore", title: "Find out how search works today", detail: "Read the listing data and the search code. Pin what you learn to BAL-160.", minutes: 25, open: { name: "code", file: "src/search/filters.js" }, rule: { kind: "notes", ticket: "BAL-160", min: 2 } },
      { id: "d4-design", title: "Write the design doc", detail: "One page. Problem, data, proposal, out of scope, test plan, rollout.", minutes: 60, open: { name: "docs", doc: "design" }, rule: { kind: "doc", doc: "design", state: "submitted" } },
      { id: "d4-agree", title: "Settle your mentor's comments", detail: "Change the doc or answer him, then mark it agreed.", minutes: 15, open: { name: "docs", doc: "design" }, rule: { kind: "doc", doc: "design", state: "approved" } },
      eod(4),
    ],
  },
  {
    day: 5, week: 1, weekday: "Thursday", date: "2026-10-08", title: "Ship the first slice", oneOnOne: true,
    brief: [
      "Build it today. Start with the searches from Qais's data, write the tests first, and keep the pull request small enough that your mentor can review it properly. English search must keep working exactly as it does now.",
      "If you want to go further than the brief, write it down for later rather than building it now. Scope is a decision, not a failure.",
      "It's Thursday, so instead of the usual standup, send me a weekly one to one: what went well, what you learned, your priorities for next week, and anything in your way.",
    ],
    tasks: [
      { id: "d5-build", title: "Ship Arabic search", detail: "Tests from real searches first, then the code. Pull request, review, merge.", minutes: 120, open: { name: "tickets", ticket: "BAL-160" }, rule: { kind: "merged", ticket: "BAL-160" } },
      eod(5, true),
    ],
  },
  {
    day: 6, week: 2, weekday: "Sunday", date: "2026-10-11", title: "Make it shareable",
    brief: [
      "Good first week. Career centres in Irbid and Zarqa want to send students one link with the right search, and today those links lose most of the filters. Suhail wrote it up as BAL-170.",
      "Links travel through WhatsApp, get edited by hand, and live forever in chat history. Think about all three. A former intern's first version is in the search folder; read it before you replace it.",
      "Pull main first. Your Arabic search is live now, so check that links with Arabic text open correctly.",
    ],
    tasks: [
      { id: "d6-investigate", title: "Investigate BAL-170", detail: "Try sharing in the preview, read the former intern's code, and ask how the app writes flags in links.", minutes: 20, open: { name: "tickets", ticket: "BAL-170" }, rule: { kind: "investigated", ticket: "BAL-170" } },
      { id: "d6-ship", title: "Ship share links", detail: "Every filter survives, Arabic text survives, odd links still open. Pull request, review, merge.", minutes: 90, open: { name: "code", file: "src/search/query.js" }, rule: { kind: "merged", ticket: "BAL-170" } },
      eod(6),
    ],
  },
  {
    day: 7, week: 2, weekday: "Monday", date: "2026-10-12", title: "A bad morning in production",
    brief: [
      "We have a problem this morning. Since about nine, students can't pay for Premium with some university codes. Qais is on call but stuck with the payment provider until eleven, so you're first on the investigation, with your mentor backing you up.",
      "Open the Evidence tab on INC-7, find out what changed, and work out the cause before you change anything. Keep notes as you go: what you saw, when, and what you ruled out. When you have a fix, it gets a fast review and goes out.",
      "Once it's fixed, your mentor will draft the postmortem from your notes. You edit it and sign it. We don't do blame here; we look for causes.",
    ],
    tasks: [
      { id: "d7-investigate", title: "Investigate INC-7 and pin evidence", detail: "What changed, which payments fail, which succeed, and why. Pin log lines and code to the incident.", minutes: 30, open: { name: "observe" }, rule: { kind: "notes", ticket: "INC-7", min: 2 } },
      { id: "d7-fix", title: "Ship the fix", detail: "A regression test with the failing case first. Fast review, merge, watch the errors drop.", minutes: 45, open: { name: "code" }, rule: { kind: "merged", ticket: "INC-7" } },
      { id: "d7-postmortem", title: "Edit and sign the postmortem", detail: "Your mentor drafts it from your notes. Make it true, blameless and useful, then sign it.", minutes: 30, open: { name: "docs", doc: "postmortem" }, rule: { kind: "doc", doc: "postmortem", state: "signed" } },
      eod(7),
    ],
  },
  {
    day: 8, week: 2, weekday: "Tuesday", date: "2026-10-13", title: "The slow network bug",
    brief: [
      "Thanks for yesterday. Today Salma found something that only happens on slow mobile data: search results jump back to an older search. Most of our students outside Amman are on mobile data, so this matters.",
      "Reproduce it with the preview's network setting before you touch the code. Then decide how the newest search wins; there's more than one good answer. Explain your choice in the pull request.",
    ],
    tasks: [
      { id: "d8-reproduce", title: "Reproduce BAL-181 on Slow 3G", detail: "Make the old search win on purpose, and pin what you see.", minutes: 20, open: { name: "tickets", ticket: "BAL-181" }, rule: { kind: "investigated", ticket: "BAL-181" } },
      { id: "d8-fix", title: "Fix BAL-181", detail: "Test with controlled delays, not luck. Pull request with your reasoning, review, merge.", minutes: 75, open: { name: "code", file: "src/search/client.js" }, rule: { kind: "merged", ticket: "BAL-181" } },
      eod(8),
    ],
  },
  {
    day: 9, week: 2, weekday: "Wednesday", date: "2026-10-14", title: "Taking over someone else's work",
    brief: [
      "Change of plans. Qais is off sick, and the telecom provider complained again about duplicate applications. The employer demo is tomorrow at ten, and I'd like this fixed before it.",
      "Qais's pull request 70 is half done. Read it, read your mentor's comments on it, check it out and finish it. You can change his approach if it's wrong; say why in the pull request. If you can't finish everything, ship the part that stops duplicates and write down what's left.",
    ],
    tasks: [
      { id: "d9-read", title: "Read #70 and your mentor's comments", detail: "What did Qais decide, what did your mentor flag, and what does the TODO say?", minutes: 15, open: { name: "pulls", pr: 70 }, rule: { kind: "opened", pr: 70 } },
      { id: "d9-finish", title: "Finish and merge #70", detail: "Check out the branch, fix what's wrong, extend the tests, and merge before the demo.", minutes: 90, open: { name: "pulls", pr: 70 }, rule: { kind: "merged", ticket: "BAL-188" } },
      eod(9),
    ],
  },
  {
    day: 10, week: 2, weekday: "Thursday", date: "2026-10-15", title: "Demo day", oneOnOne: true,
    brief: [
      "Last day. At two we have the team demo, where each of us shows what we shipped. Write release notes for your changes in words a student or an employer would understand, and a short demo: what was broken, what you did, how you know it works, and what you'd do next.",
      "Then send me your final one to one. I'll review the whole two weeks: your pull requests, your reviews, the incident, and how you worked with the team.",
      "Thank you for this. You did real work here.",
    ],
    tasks: [
      { id: "d10-release", title: "Write the release notes", detail: "For students and employers, not engineers. One line per change that matters to them.", minutes: 30, open: { name: "docs", doc: "release" }, rule: { kind: "doc", doc: "release", state: "submitted" } },
      { id: "d10-demo", title: "Write your demo", detail: "What was broken, what you did, how you know it works, what's next.", minutes: 30, open: { name: "docs", doc: "demo" }, rule: { kind: "doc", doc: "demo", state: "submitted" } },
      eod(10, true),
    ],
  },
];

export const DOC_SPECS: Record<DocKind, { title: string; owner: string; sections: { key: string; label: string; prompt: string }[] }> = {
  design: {
    title: "Design doc: Arabic search (BAL-160)", owner: "Reviewed by your mentor",
    sections: [
      { key: "problem", label: "Problem", prompt: "Who is affected, what happens to them today, and how we know." },
      { key: "data", label: "What the data says", prompt: "Real searches that fail, and what they have in common." },
      { key: "proposal", label: "Proposal", prompt: "What you'll change, in which files, and the rules you'll apply." },
      { key: "out", label: "Out of scope", prompt: "What you will not do in this release, and why." },
      { key: "testing", label: "How we'll know it works", prompt: "The tests you'll write, from real searches, and what must not change." },
      { key: "rollout", label: "Rollout and risks", prompt: "How it ships, what could go wrong, how we'd notice." },
    ],
  },
  postmortem: {
    title: "Postmortem: INC-7, Premium checkout failures", owner: "Drafted by your mentor, signed by you",
    sections: [
      { key: "summary", label: "Summary", prompt: "Two or three sentences a student could understand." },
      { key: "impact", label: "Impact", prompt: "Who was affected, how many, for how long." },
      { key: "timeline", label: "Timeline (Amman time)", prompt: "What happened and when, from the change to recovery." },
      { key: "cause", label: "Root cause", prompt: "The mechanism, not a person." },
      { key: "detection", label: "Detection", prompt: "How we found out, and whether we could have found out earlier." },
      { key: "went", label: "What went well", prompt: "Worth repeating next time." },
      { key: "better", label: "What could have gone better", prompt: "Process and tools, not people." },
      { key: "actions", label: "Action items", prompt: "Specific, owned, and small enough to actually happen." },
    ],
  },
  release: {
    title: "Release notes", owner: "For students and employers",
    sections: [{ key: "notes", label: "What changed for students and employers", prompt: "One short line per change. Say what people will notice, not how the code works." }],
  },
  demo: {
    title: "My demo", owner: "Shown at the Thursday team demo",
    sections: [
      { key: "broken", label: "What was broken", prompt: "Pick your most important change. What did students or employers experience?" },
      { key: "did", label: "What I did", prompt: "The change, in plain words, and the decision that mattered most." },
      { key: "proof", label: "How I know it works", prompt: "Tests, the preview, numbers from the logs." },
      { key: "next", label: "What I'd do next", prompt: "What's left, and what you'd change if you did it again." },
    ],
  },
};

export const START_DATE = "2026-10-04";
