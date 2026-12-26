// "How we work": eight short cards the mentor reads aloud on day one, and the team's own
// handbook pages. These are company documents written for new joiners, the kind every
// engineering team keeps, not lessons; nothing in them is required reading or tested.

export type CardVisual = "product" | "loop" | "reproduce" | "tests" | "review" | "ask" | "incident" | "weeks";
export type HandbookCard = { id: string; kicker: string; title: string; body: string; visual: CardVisual; voice: string };

export const HOW_WE_WORK: HandbookCard[] = [
  {
    id: "01", kicker: "What we build", visual: "product",
    title: "A student app with real users",
    body: "Students in Jordan use Balesh to find internships, apply, and buy Premium. Employers read what they send. When something breaks here, a real student misses a real chance.",
    voice: "Hey, it's your mentor. Quick tour of how we work. Students in Jordan use Balesh to find internships, apply, and pay for Premium, and employers read what they send. So when something breaks here, a real student misses a real chance. That's why we're careful, not slow.",
  },
  {
    id: "02", kicker: "The loop", visual: "loop",
    title: "Ticket, branch, test, pull request, review, merge",
    body: "Every change goes the same way, many times a day. Small pull requests get good reviews; big ones get skimmed. One ticket, one pull request.",
    voice: "Every change goes the same way: a ticket, a branch, a change with a test, a pull request, a review, and a merge. We do that loop many times a day. Small pull requests get real reviews; big ones get skimmed. So: one ticket, one pull request.",
  },
  {
    id: "03", kicker: "Reproduce first", visual: "reproduce",
    title: "Make the bug happen on purpose",
    body: "Before changing code, make the bug happen yourself: in the preview, with the reporter's exact steps, or in a test. If you can't reproduce it, you can't know you fixed it.",
    voice: "Rule one: reproduce first. Before you change any code, make the bug happen on purpose, in the preview or in a test, with the reporter's exact steps. If you can't make it happen, you can't know you fixed it.",
  },
  {
    id: "04", kicker: "Tests", visual: "tests",
    title: "A test that fails first",
    body: "Every bug fix comes with a test that fails without the fix. CI runs every test on every pull request, plus acceptance checks for the ticket you're working on.",
    voice: "Every fix comes with a test that fails without the fix. Watch it go red, then make it go green. CI runs all the tests on every pull request, plus acceptance checks for your ticket, so it'll catch what you forgot. That's its job.",
  },
  {
    id: "05", kicker: "Code review", visual: "review",
    title: "About the code, never the person",
    body: "Comments say what could go wrong and suggest a fix. Mark what blocks the merge. Reply to every comment: change the code, or explain why not. Approval means you'd be happy to be on call for it.",
    voice: "Reviews are about the code, never the person. A good comment says what could go wrong and suggests what to do. Mark what has to change before merging as blocking. And when you're the author, reply to every comment: change the code, or explain why not.",
  },
  {
    id: "06", kicker: "Asking for help", visual: "ask",
    title: "Ask the person who has it, with evidence",
    body: "Stuck for thirty minutes? Ask. Say what you tried, what you expected and what happened. Salma has students' messages and the testing, Qais the data and logs, Suhail the product decisions.",
    voice: "If you're stuck for thirty minutes, ask. Say what you tried, what you expected, and what happened. And ask the person who actually has the answer: Salma for students' messages and testing, Qais for data and logs, Suhail for product decisions.",
  },
  {
    id: "07", kicker: "When production breaks", visual: "incident",
    title: "Calm, notes, cause, fix, postmortem",
    body: "Find what changed. Stop the damage first. Fix with a test. Keep notes with times as you go. Afterwards, a postmortem about causes, never blame.",
    voice: "When production breaks, stay calm and find what changed. Stop the damage first, then fix it properly, with a test. Keep notes with times as you go. Afterwards we write a postmortem about causes. Never about blame.",
  },
  {
    id: "08", kicker: "Your two weeks", visual: "weeks",
    title: "Week one: fix and learn. Week two: own it.",
    body: "Week one: two bugs, a review, a design doc and your first feature. Week two: a second feature, an incident, a slow network bug, someone else's half finished work, and a demo.",
    voice: "Here's your two weeks. Week one: two bugs, a code review, a design doc, and your first feature. Week two: another feature, a bad morning in production, a slow network bug, finishing someone else's work, and a demo. I'll review every pull request you open. Let's go.",
  },
];

export type HandbookPage = { id: string; title: string; summary: string; body: string[] };

export const HANDBOOK: HandbookPage[] = [
  {
    id: "review", title: "How we review code", summary: "What to look for, how to write comments, what approval means.",
    body: [
      "Review the change, not the person. Assume the author tried their best with what they knew.",
      "Read the description first. If you can't tell what problem the change solves, ask before reading the code.",
      "Then look, in this order: does it do what the ticket asks; what input breaks it (empty, very long, Arabic, a date at midnight, money that isn't whole); is there a test that would fail if someone broke it later; will the next person understand it.",
      "Label every comment. Blocking: must change before merging. Suggestion: better, but your call. Question: I don't understand yet. Nit: tiny, ignore if you like.",
      "Say what could go wrong and suggest a fix: \"With UJ15 this gives 4241.5; the provider only accepts whole fils. Round it here?\" is a good comment. \"This is wrong\" is not.",
      "Approve when you'd be comfortable being on call for this change tonight. Request changes when something blocking is open.",
    ],
  },
  {
    id: "prs", title: "Writing a pull request", summary: "A description a reviewer can trust.",
    body: [
      "Title: what changes, in plain words. \"Show stipends in dinars, not fils\", not \"fix bug\".",
      "Description: the problem (link the ticket), what you changed and why this way, and how you tested it, including what you did in the preview.",
      "Keep it small. If the diff is longer than you'd want to review, split it.",
      "Before asking for review, read your own diff once. Most comments you'd get, you can fix yourself first.",
      "After review: reply to every comment. Push changes, then say what changed. Merge when approved and green.",
    ],
  },
  {
    id: "testing", title: "Testing in this repo", summary: "How to write a test here, in three lines, and what a good one proves.",
    body: [
      "Tests live in tests/, one file per source file: tests/format.test.js tests src/internships/format.js. They use Vitest: describe, it, expect. Run them with Run tests or Ctrl+Enter; results and console.log appear in the Tests tab.",
      "A test is three things: a name that says what should happen, a call with the exact input, and the result you expect. For example: it(\"shows a monthly stipend in dinars\", () => { expect(stipendLabel({ paid: true, stipend: 200000 })).toBe(\"JOD 200 a month\"); });",
      "The quickest way to write one: copy an it block that's already in the file and change the name, the input and the expected value. Or Inspect the wrong thing in Preview and press Write a test for this: it writes the call with the exact input the app used, and you fill in what a student should see.",
      "A good bug test uses the reporter's exact case (the time, the amount, the text) and fails without the fix. Run it before fixing anything: red for the right reason means it can catch the bug.",
      "When a test fails, read the message first: it shows what came back and what you expected. The file and line under it open the test.",
      "Control time and timing: pass a fixed date instead of using the clock; use fake loaders with chosen delays instead of real networks.",
      "CI runs the whole suite plus acceptance checks for the ticket, and for every ticket already shipped. If CI fails on something you didn't touch, you probably broke it; read the name of the check.",
    ],
  },
  {
    id: "finding", title: "Finding your way around the code", summary: "From something wrong on screen to the line that makes it.",
    body: [
      "Start from the screen. In Preview, turn on Inspect and click the thing that looks wrong. It shows the function that made it, the file and line, what the function was given and what it returned. Open in editor takes you there.",
      "Search in files finds any text across the repo: a function name, a label students see, a word like Amman. Results show the file and line; click one to open it.",
      "Ctrl+click (Cmd+click on a Mac) any name in the editor. If the team wrote it, you jump to where it's defined, even in another file. If it's built into JavaScript, like replace or Math.round, a short reference with an example opens beside the code.",
      "The imports at the top of a file tell you where its functions come from: import { formatJod } from \"../lib/money.js\" means formatJod lives in src/lib/money.js.",
      "Before writing something tricky, search for it. src/lib has helpers for money, Amman dates and Arabic text that the team already tested. Using one is better than writing your own.",
      "The README has a map of the folders. Every function has a short comment above it saying what it does.",
    ],
  },
  {
    id: "arabic", title: "Arabic text in our code", summary: "Digits, letters students type differently, and the helpers in src/lib/arabic.js.",
    body: [
      "Arabic letters are ordinary characters. You can type them straight into code, into a test or into a regular expression, like any English letter.",
      "Digits: phones often type ٠١٢٣٤٥٦٧٨٩. \\d in a regular expression only knows 0 to 9, so turn Arabic digits into 0 to 9 first with toWesternDigits from src/lib/arabic.js.",
      "Marks: tashkeel (the short vowels, like the fatha in هَ) and tatweel (the stretching line in تـسويق) are separate characters that some keyboards and posters add. stripTashkeel from src/lib/arabic.js removes them.",
      "Letters students often type differently: أ إ آ are usually typed as ا; ة at the end of a word is often typed as ه; ى at the end of a word is often typed as ي. To compare text, change both sides to one form, for example text.replace(/[أإآ]/g, \"ا\").",
      "Spaces: people type two spaces without noticing. text.replace(/\\s+/g, \" \") turns any run of spaces into one.",
      "Whatever you do to the search text, do the same to the text you search in. Otherwise they still won't match.",
    ],
  },
  {
    id: "behind", title: "When you're stuck or behind", summary: "What happens when work takes longer than planned.",
    body: [
      "Plans are guesses. Work that isn't finished by the end of the day carries over: it's at the top of tomorrow's list, and you finish it before starting anything new, unless production is down.",
      "Say it in your standup: where you got to, what's left, and what's in your way. Unfinished is fine. Hiding it isn't.",
      "If you're stuck for thirty minutes, ask. Your mentor's plan for each ticket sits above the editor: each step has a hint, and he can show you a step in the workspace if you're still stuck.",
      "When a ticket carries over, your mentor pairs with you on it first thing the next morning, step by step. If it carries over again, he'll show you each step. Getting it merged matters more than doing it alone.",
      "Some things don't wait. In an incident, if you can't ship a fix in time, the person on call will, and you still write the postmortem from your notes.",
      "Your record shows when each ticket merged and where your mentor helped. Needing help early is normal; what we look at is how you work and how that changes over the two weeks.",
    ],
  },
  {
    id: "design", title: "Design docs", summary: "One page before a feature, so we argue on paper, not in code.",
    body: [
      "Write one for anything bigger than a bug fix. One page is enough.",
      "Problem: who is affected and how we know. Data: real examples, not guesses. Proposal: what changes and the rules you'll follow. Out of scope: what you won't do yet. Testing: the cases, taken from the data. Rollout: how it ships and how we'd notice trouble.",
      "Share it early. A comment on a design doc costs five minutes; the same comment on a pull request costs a day.",
    ],
  },
  {
    id: "incidents", title: "When production breaks", summary: "The on call runbook.",
    body: [
      "1. Look at what changed: deploys, flags, campaigns, the provider's status.",
      "2. Measure the damage: error rate, which users, since when.",
      "3. Mitigate if you can do it safely (turn off a flag, roll back) and tell the owner before you do. Then fix properly, with a regression test.",
      "4. Keep notes with times in the incident as you go; the postmortem is built from them.",
      "5. Postmortem within two days: summary, impact, timeline, cause, what went well, what didn't, action items. Blameless: we ask what in our process let this through, not who.",
    ],
  },
  {
    id: "workspace", title: "Git in this workspace", summary: "Branches, pull requests and main, without a terminal.",
    body: [
      "main is what students run. You never change it directly.",
      "Start a branch from a ticket. Your edits stay on that branch; the Changes count shows what differs from main.",
      "Open a pull request from the branch. CI runs, a reviewer comments, you push fixes, and when it's approved and green you merge. Merging updates main and closes the ticket.",
      "When teammates merge, main moves. Pull main into your branch to stay current; if you both changed the same lines, you'll get a conflict to resolve by hand.",
      "History shows every commit on main with its diff and author. Useful when something breaks: what changed, when, and in which pull request.",
    ],
  },
  {
    id: "owners", title: "Who owns what", summary: "Who to ask.",
    body: [
      "Your manager: priorities, scope, deadlines, release decisions.",
      "Your mentor: code review, architecture, pairing.",
      "Suhail: product briefs, what students and employers see, campaigns.",
      "Qais: the API, data, logs, the payment provider. On call this fortnight.",
      "Qais: Premium and the apply flow.",
      "Salma: testing on real phones and slow networks; what counts as done.",
      "Salma: everything students and employers send us.",
    ],
  },
];
