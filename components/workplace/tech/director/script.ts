import type { TicketId } from "../content/tickets";
import type { PersonId } from "../content/people";
import type { View } from "../content/program";
import type { RightTab } from "../code/registry";
import { ORIGINALS } from "../content/repo";

// Narration and on screen actions for the two walkthroughs. One beat is one narrated clip;
// steps fire at a fraction of the clip (0 to 1) or as a phrase from the narration is spoken.

export type Voice = "manager" | "mentor";
export type When = number | string;
export type Scene = "welcome" | "product" | "team" | "loop" | "weeks" | "company";

export type Step =
  | { at: When; do: "view"; view: View }
  | { at: When; do: "spot"; target: string | null }
  | { at: When; do: "cursor"; target: string; click?: boolean }
  | { at: When; do: "scroll"; target: string }
  | { at: When; do: "open"; path: string; line?: number }
  | { at: When; do: "select"; path: string; from: number; to: number }
  | { at: When; do: "tab"; tab: RightTab }
  | { at: When; do: "search"; query: string }
  | { at: When; do: "branch"; ticket: TicketId }
  | { at: When; do: "type"; path: string; from: string; to: string; until: When }
  | { at: When; do: "run" }
  | { at: When; do: "preview"; action: "openApply" | "phone" | "submit"; value?: string; until?: When }
  | { at: When; do: "pr"; title: string; body: string }
  | { at: When; do: "approve"; by: PersonId; body: string }
  | { at: When; do: "merge" };

export type Beat = { id: string; chapter: string; voice: Voice; text: string; scene?: Scene; steps: Step[] };

export const KICKOFF: Beat[] = [
  { id: "k01", chapter: "Welcome", voice: "manager", scene: "welcome", text: "Hi, I'm your virtual manager at Balesh. Welcome to the engineering team. Before you open any code, let me show you what we're building and why it matters.", steps: [] },
  { id: "k02", chapter: "Welcome", voice: "manager", scene: "product", text: "Students across Jordan use Balesh to find internships, apply to them, and buy Premium. Every bug in this app costs a real student a real chance, like a deadline that closes three hours early.", steps: [] },
  { id: "k03", chapter: "Welcome", voice: "manager", scene: "team", text: "You're joining a small team. Your mentor is a senior engineer who reviews every pull request you open. Suhail writes the briefs, Qais owns the data and the servers and builds Premium, and Salma hears from every student with a problem and tests everything on real phones.", steps: [] },
  { id: "k04", chapter: "Welcome", voice: "manager", scene: "loop", text: "Every change goes the same way: a ticket, a branch, a fix with a test, a pull request, a review, and a merge. You'll do that loop many times in the next two weeks.", steps: [] },
  { id: "k05", chapter: "Welcome", voice: "manager", scene: "weeks", text: "In week one you fix two bugs, review Qais's code, and build Arabic search. In week two: share links, a bad morning in production, a slow network bug, and finishing someone else's work. On the last Thursday, you demo.", steps: [] },
  {
    id: "k06", chapter: "Your desk", voice: "manager", text: "This is your desk. My brief is at the top every morning, with a voice note.",
    steps: [{ at: 0, do: "view", view: { name: "today" } }, { at: 0.05, do: "spot", target: "brief" }, { at: "voice note", do: "cursor", target: "brief" }],
  },
  {
    id: "k07", chapter: "Your desk", voice: "manager", text: "Below it is today's work. Tasks tick themselves off when you do the real thing, like merging a pull request or sending a review. There's no quiz.",
    steps: [{ at: 0, do: "scroll", target: "tasks" }, { at: 0.05, do: "spot", target: "tasks" }, { at: "tick themselves", do: "cursor", target: "tasks" }],
  },
  {
    id: "k08", chapter: "Your desk", voice: "manager", text: "At the end of the day, send me a short standup. On Thursdays it becomes a one to one. I reply the next morning.",
    steps: [{ at: 0, do: "scroll", target: "eod" }, { at: 0.06, do: "spot", target: "eod" }],
  },
  {
    id: "k09", chapter: "The work", voice: "manager", text: "Work arrives as tickets, written by whoever found the problem, in their own words. Nothing tells you where the bug is. Finding it is your job.",
    steps: [{ at: 0, do: "cursor", target: "nav-tickets", click: true }, { at: 0.06, do: "view", view: { name: "tickets", ticket: "BAL-141" } }, { at: 0.1, do: "spot", target: "board" }, { at: "in their own words", do: "spot", target: "ticket-detail" }],
  },
  {
    id: "k10", chapter: "The work", voice: "manager", text: "Keep notes as you go. Pin a line of code, a log line or a failing test to the ticket, with a sentence about what it tells you.",
    steps: [{ at: 0.04, do: "spot", target: "notes" }],
  },
  {
    id: "k11", chapter: "The work", voice: "manager", text: "This is the code. Search and read anything on the left. Main is read only: to change code, you start a branch for a ticket.",
    steps: [{ at: 0, do: "cursor", target: "nav-code", click: true }, { at: 0.05, do: "view", view: { name: "code", file: "src/internships/format.js" } }, { at: 0.1, do: "spot", target: "explorer" }, { at: "Main is read only", do: "spot", target: "branch-bar" }],
  },
  {
    id: "k12", chapter: "The work", voice: "manager", text: "On the right is the student app, running your code. Change a file and the app changes with it. Turn on Inspect and click anything on screen to see which function made it. That's how you find where a bug lives.",
    steps: [{ at: 0, do: "tab", tab: "preview" }, { at: 0.04, do: "spot", target: "preview" }, { at: "Turn on Inspect", do: "spot", target: "inspect" }, { at: "Turn on Inspect", do: "cursor", target: "inspect" }],
  },
  {
    id: "k13", chapter: "The work", voice: "manager", text: "Tests run right here. Write the failing test first, then make it pass.",
    steps: [{ at: 0, do: "tab", tab: "tests" }, { at: 0.05, do: "spot", target: "tests" }, { at: "failing test", do: "cursor", target: "run-tests" }],
  },
  {
    id: "k14", chapter: "The work", voice: "manager", text: "Above your code, your mentor writes his plan for each ticket, one step at a time, with a hint for every step. Stuck on one? He can show you. He's in the chat on the right too: tell him what you tried and what happened.",
    steps: [{ at: 0, do: "spot", target: "guide" }, { at: "He's in the chat", do: "tab", tab: "mentor" }, { at: "He's in the chat", do: "spot", target: "mentor" }],
  },
  {
    id: "k15", chapter: "Reviews and people", voice: "manager", text: "When it works, you open a pull request. CI runs every test, plus acceptance checks you can't see, and your mentor reviews your code line by line. You answer every comment, then you merge.",
    steps: [{ at: 0, do: "cursor", target: "nav-pulls", click: true }, { at: 0.05, do: "view", view: { name: "pulls" } }, { at: 0.1, do: "spot", target: "pr-list" }],
  },
  {
    id: "k16", chapter: "Reviews and people", voice: "manager", text: "If something isn't in the ticket, ask the person who has it, and say what it's for. Salma has the students' messages, Qais the data and the logs. Their replies come with attachments.",
    steps: [{ at: 0, do: "view", view: { name: "messages", thread: "nsour" } }, { at: 0.05, do: "spot", target: "ask-mode" }, { at: "Their replies", do: "spot", target: "nav-messages" }],
  },
  {
    id: "k17", chapter: "Where to start", voice: "manager", text: "So, where do you start? Flip through how we work, then watch your mentor fix a bug from start to finish. After that, BAL-141 is yours. Welcome aboard.",
    steps: [{ at: 0, do: "view", view: { name: "today" } }, { at: 0.05, do: "spot", target: "tasks" }, { at: "Welcome aboard", do: "spot", target: null }],
  },
];

const PHONE_TEST_FROM = ORIGINALS.phoneTestBefore;
const PHONE_TEST_TO = ORIGINALS.phoneTest;
const PHONE_FROM = ORIGINALS.phoneBefore;
const PHONE_HELPER = `import { toWesternDigits } from "../lib/arabic.js";\n\n${PHONE_FROM}`;
const PHONE_TO = ORIGINALS.phone;

export const WORKED: Beat[] = [
  {
    id: "w01", chapter: "Start from the ticket", voice: "mentor", text: "Hey, I'm your virtual mentor. Let's fix one together, so you see the whole loop once. Salma sent this: students who type their phone number in Arabic are told it isn't a Jordanian number.",
    steps: [{ at: 0, do: "view", view: { name: "tickets", ticket: "BAL-140" } }, { at: 0.12, do: "spot", target: "ticket-detail" }],
  },
  {
    id: "w02", chapter: "Reproduce it", voice: "mentor", text: "First habit: reproduce it before you read any code. I open an internship in the app and type the number the way the student did, with Arabic digits.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.04, do: "view", view: { name: "code", file: "src/apply/phone.js" } }, { at: 0.1, do: "tab", tab: "preview" }, { at: "I open an internship", do: "preview", action: "openApply", value: "nashmi-frontend" }, { at: "and type the number", do: "preview", action: "phone", value: "٠٧٩١٢٣٤٥٦٧", until: 0.98 }],
  },
  {
    id: "w03", chapter: "Reproduce it", voice: "mentor", text: "Send. And there it is: enter a Jordanian mobile number. Same as her screenshot. Now I know exactly what broken looks like.",
    steps: [{ at: 0.02, do: "preview", action: "submit" }, { at: 0.1, do: "spot", target: "preview" }],
  },
  {
    id: "w04", chapter: "Find the code", voice: "mentor", text: "Where does that check live? I search the code for normalize phone.",
    steps: [{ at: 0, do: "spot", target: null }, { at: "I search", do: "search", query: "normalizePhone" }, { at: 0.5, do: "spot", target: "explorer" }],
  },
  {
    id: "w05", chapter: "Find the code", voice: "mentor", text: "Here it is. This line removes everything that isn't a digit. But backslash D only knows zero to nine, so Arabic digits get removed too, and nothing is left.",
    steps: [{ at: 0, do: "search", query: "" }, { at: 0.02, do: "spot", target: null }, { at: 0.04, do: "open", path: "src/apply/phone.js" }, { at: "This line", do: "select", path: "src/apply/phone.js", from: 5, to: 5 }, { at: "This line", do: "spot", target: "editor" }],
  },
  {
    id: "w06", chapter: "A failing test", voice: "mentor", text: "Before fixing anything, a test that fails for exactly that reason. I start a branch for the ticket and add one test, with the student's number as she typed it.",
    steps: [{ at: 0, do: "spot", target: null }, { at: "I start a branch", do: "branch", ticket: "BAL-140" }, { at: "I start a branch", do: "spot", target: "branch-bar" }, { at: "and add one test", do: "open", path: "tests/phone.test.js" }, { at: "and add one test", do: "spot", target: null }, { at: "with the student's number", do: "type", path: "tests/phone.test.js", from: PHONE_TEST_FROM, to: PHONE_TEST_TO, until: 0.99 }],
  },
  {
    id: "w07", chapter: "A failing test", voice: "mentor", text: "Run it. Red, and for the right reason: we get null instead of the number. Good. Now we know this test can catch the bug.",
    steps: [{ at: 0, do: "run" }, { at: 0.08, do: "spot", target: "tests" }],
  },
  {
    id: "w08", chapter: "Fix it", voice: "mentor", text: "Now the fix. Before writing anything clever, I search the code for Arabic. Qais already wrote toWesternDigits for the employer dashboard, so there's nothing to invent. I import it, and run the input through it before stripping everything else.",
    steps: [
      { at: 0, do: "spot", target: null },
      { at: "I search the code", do: "search", query: "arabic" },
      { at: "I search the code", do: "spot", target: "explorer" },
      { at: "Qais already wrote", do: "search", query: "" },
      { at: "Qais already wrote", do: "select", path: "src/lib/arabic.js", from: 7, to: 11 },
      { at: "Qais already wrote", do: "spot", target: "editor" },
      { at: "I import it", do: "open", path: "src/apply/phone.js" },
      { at: "I import it", do: "type", path: "src/apply/phone.js", from: PHONE_FROM, to: PHONE_HELPER, until: "and run the input" },
      { at: "and run the input", do: "type", path: "src/apply/phone.js", from: PHONE_HELPER, to: PHONE_TO, until: 0.96 },
    ],
  },
  {
    id: "w09", chapter: "Fix it", voice: "mentor", text: "Run the tests again. Green, and every other format still passes, so I didn't break anything on the way.",
    steps: [{ at: 0, do: "run" }, { at: 0.1, do: "spot", target: "tests" }],
  },
  {
    id: "w10", chapter: "Fix it", voice: "mentor", text: "And check it in the app, the way the student would. Works.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.04, do: "tab", tab: "preview" }, { at: 0.1, do: "preview", action: "openApply", value: "nashmi-frontend" }, { at: 0.15, do: "preview", action: "phone", value: "٠٧٩١٢٣٤٥٦٧", until: 0.6 }, { at: 0.65, do: "preview", action: "submit" }, { at: "Works", do: "spot", target: "preview" }],
  },
  {
    id: "w11", chapter: "Pull request", voice: "mentor", text: "Now the pull request. The title says what changes. The description says why, and how I tested it, so the reviewer can trust it without redoing my work.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.05, do: "pr", title: "Accept phone numbers typed in Arabic digits", body: "Students typing their number on an Arabic keyboard (٠٧٩...) were told it isn't a Jordanian mobile. The \\D regex removed the Arabic digits along with the spaces, so nothing was left.\n\nFix: run the input through toWesternDigits from src/lib/arabic.js (Qais wrote it for the employer dashboard) before stripping everything else, so Arabic and Persian digits become 0 to 9.\n\nTested: a new test with ٠٧٩١٢٣٤٥٦٧ fails without the change and passes with it. All tests pass. Checked the apply form in the preview." }, { at: 0.12, do: "view", view: { name: "pulls", pr: 61 } }, { at: 0.2, do: "spot", target: "pr-head" }],
  },
  {
    id: "w12", chapter: "Review and merge", voice: "mentor", text: "CI runs every test again, plus the acceptance checks for the ticket. Then a reviewer reads it. Qais approved this one; if he'd left comments, I'd answer every one, by changing the code or explaining why not.",
    steps: [{ at: "Qais approved", do: "approve", by: "swais", body: "Nice one. Approved, ship it." }, { at: "Qais approved", do: "spot", target: "merge-box" }],
  },
  {
    id: "w13", chapter: "Review and merge", voice: "mentor", text: "Approved and green, so I merge. Main has the fix now, and the ticket closes itself.",
    steps: [{ at: "so I merge", do: "cursor", target: "merge-box", click: true }, { at: "so I merge", do: "merge" }],
  },
  {
    id: "w14", chapter: "Your turn", voice: "mentor", text: "That's the loop: reproduce, find the code, a failing test, the fix, a pull request, a review, and merge. Your turn now: BAL-141 is waiting for you. We'll pair on it: my plan is above the editor, one step at a time, and you can ask me anything on the way.",
    steps: [{ at: 0.1, do: "view", view: { name: "tickets", ticket: "BAL-141" } }, { at: 0.2, do: "spot", target: "ticket-detail" }],
  },
];

export const FILMS = { kickoff: KICKOFF, worked: WORKED } as const;

// The internship as a host company sees it: the first half of the company tour, before the
// console guide (components/workplace/console/guide). Spoken to the company, not to interns, in
// the console guide's voice; its clips live with the guide's (scripts/vi-console-guide-narration.mts).
export const COMPANY: Beat[] = [
  { id: "e01", chapter: "Welcome", voice: "manager", scene: "company", text: "Hi, and welcome to Balesh. In the next three minutes: what your interns do every day, and how your team runs the whole cohort.", steps: [] },
  {
    id: "e02", chapter: "Their day", voice: "manager", text: "Each intern joins a small virtual engineering team for ten workdays. Every morning, a virtual manager sends a brief and the day's work, one day at a time.",
    steps: [{ at: 0, do: "view", view: { name: "today" } }, { at: 0.06, do: "spot", target: "brief" }, { at: "a virtual manager", do: "cursor", target: "brief" }, { at: "the day's work", do: "scroll", target: "tasks" }, { at: "the day's work", do: "spot", target: "tasks" }, { at: "one day at a time", do: "cursor", target: "tasks" }],
  },
  {
    id: "e03", chapter: "Their day", voice: "manager", text: "Work arrives as tickets, written in plain words, like on a real team. That includes the tasks your own team adds.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.02, do: "cursor", target: "nav-tickets", click: true }, { at: 0.1, do: "view", view: { name: "tickets", ticket: "BAL-141" } }, { at: 0.16, do: "spot", target: "board" }, { at: "in plain words", do: "spot", target: "ticket-detail" }],
  },
  {
    id: "e04", chapter: "Their day", voice: "manager", text: "When something isn't in the ticket, they ask the teammate who knows, the way they would at work.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.04, do: "view", view: { name: "messages", thread: "nsour" } }, { at: "they ask", do: "cursor", target: "nav-messages" }],
  },
  {
    id: "e05", chapter: "Real work", voice: "manager", text: "They work in the browser on a real codebase, with tests, and the app running on a phone right beside the code.",
    steps: [
      { at: 0, do: "spot", target: null },
      { at: 0.02, do: "cursor", target: "nav-code", click: true },
      { at: 0.08, do: "view", view: { name: "code", file: "src/apply/phone.js" } },
      { at: "a real codebase", do: "spot", target: "editor" },
      { at: "with tests", do: "tab", tab: "tests" },
      { at: "with tests", do: "spot", target: "tests" },
      { at: "running on a phone", do: "tab", tab: "preview" },
      { at: "running on a phone", do: "spot", target: "preview" },
      { at: "running on a phone", do: "preview", action: "openApply", value: "nashmi-frontend" },
      { at: "right beside", do: "preview", action: "phone", value: "0791234567", until: 1 },
    ],
  },
  {
    id: "e06", chapter: "Real work", voice: "manager", text: "A virtual mentor is always there. Its hints fade over the two weeks, and every time an intern asks for help, it's on the record.",
    steps: [{ at: 0, do: "spot", target: "guide" }, { at: "Its hints fade", do: "cursor", target: "guide" }, { at: "every time an intern asks", do: "spot", target: "tab-ai" }, { at: "every time an intern asks", do: "cursor", target: "tab-ai" }],
  },
  {
    id: "e07", chapter: "Real work", voice: "manager", text: "Every change ends in a pull request, with tests and a code review, just like your own engineers' work.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.02, do: "cursor", target: "nav-pulls", click: true }, { at: 0.1, do: "view", view: { name: "pulls" } }, { at: 0.18, do: "spot", target: "pr-list" }],
  },
  {
    id: "e08", chapter: "Real work", voice: "manager", text: "And at the end of each day, they send their manager a short update in their own words.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.04, do: "view", view: { name: "today" } }, { at: "at the end of each day", do: "spot", target: "end-day" }, { at: "at the end of each day", do: "cursor", target: "end-day" }],
  },
];

export const VOICES: Record<Voice, { name: string; sprite: "manager" | "mentor"; role: string }> = {
  manager: { name: "Your manager", sprite: "manager", role: "Virtual engineering lead" },
  mentor: { name: "Your mentor", sprite: "mentor", role: "Virtual senior engineer" },
};
