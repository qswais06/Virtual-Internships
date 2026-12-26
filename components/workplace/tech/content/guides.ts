import type { TicketId } from "./tickets";
import type { DocKind, View } from "./program";

// The mentor's plan for each ticket: how he would approach it, one step at a time, written the
// way a mentor writes up a first ticket for a new joiner. Each step ticks itself off from the
// work (never from a quiz). Help comes in three levels: the step itself, a hint that says
// where to look, and "show me", where the mentor does that step in the workspace. Showing a fix
// only unlocks after the intern has tried, or when the ticket has carried over a day.
// How much of the plan is open by default fades over the two weeks (see guideMode).

export type Check =
  | { kind: "seen"; any: string[] } // a trail key; a trailing * matches a prefix
  | { kind: "branch" }
  | { kind: "red" }
  | { kind: "green" }
  | { kind: "contains"; path: string; pattern: string }
  | { kind: "pr" }
  | { kind: "merged" }
  | { kind: "asked" }
  | { kind: "notes"; min: number }
  | { kind: "doc"; doc: DocKind; state: "submitted" | "approved" | "signed" }
  | { kind: "prSeen"; pr: number }
  | { kind: "commented"; pr: number }
  | { kind: "reviewed"; pr: number }
  | { kind: "replied"; pr: number }
  | { kind: "checkedOut"; pr: number };

export type Show =
  | { kind: "open"; path: string; find?: string }
  | { kind: "search"; query: string }
  | { kind: "preview"; query?: string; clock?: string; network?: "fast" | "slow"; page?: "internships" | "premium"; inspect?: string; share?: boolean }
  | { kind: "branch" }
  | { kind: "test"; path: string; code: string; create?: string }
  | { kind: "suggest"; path: string; from: string; to: string }
  | { kind: "go"; view: View }
  | { kind: "pr" };

export type GuideStep = { id: string; title: string; how: string; why?: string; hint: string; show?: Show[]; check: Check; fix?: boolean };
export type Guide = { ticket: TicketId; intro: string; steps: GuideStep[] };

// ── code the mentor can show. Each `from` is the exact text on main the day the ticket starts.

const FORMAT_FROM = `  return formatJod(listing.stipend / 1000) + " a month";`;
const FORMAT_TO = `  if (listing.stipend === null) return "Paid, amount not shared";
  return formatJod(listing.stipend) + " a month";`;

const DEADLINE_HEAD = `// A deadline is a calendar date such as "2026-10-08". The listing stays open until the`;
const DEADLINE_FROM = `const DAY = 24 * 60 * 60 * 1000;

function dayNumber(moment) {
  return Math.floor(moment.getTime() / DAY);
}

export function daysLeft(deadline, now = new Date()) {
  return dayNumber(new Date(deadline)) - dayNumber(now);
}`;
const DEADLINE_TO = `// Days are counted on the Amman calendar, whatever time zone the server runs in.
export function daysLeft(deadline, now = new Date()) {
  return daysBetween(ammanDate(now), deadline);
}`;

const FILTERS_TEXT_FROM = `    const text = normalize(listing.title + " " + listing.company);`;
const FILTERS_TEXT_TO = `    const text = normalize([listing.title, listing.titleAr, listing.company, listing.companyAr].concat(listing.tags || []).join(" "));`;
const FILTERS_QUERY_FROM = `  const query = normalize(filters.query);
  if (query) {`;
const FILTERS_QUERY_TO = `  const words = normalize(filters.query).split(" ").filter(Boolean);
  if (words.length) {`;
const FILTERS_MATCH_FROM = `    if (!text.includes(query)) return false;`;
const FILTERS_MATCH_TO = `    if (!words.every(word => text.includes(word))) return false;`;

const NORMALIZE_FROM = `// Makes text comparable for search, so "  Data Analyst" and "data analyst" match.
export function normalize(text) {
  return String(text ?? "").trim().toLowerCase();
}`;
const NORMALIZE_TO = String.raw`import { stripTashkeel } from "../lib/arabic.js";

// Makes text comparable for search, so "  Data Analyst" and "data analyst" match, and so
// Arabic matches however students type the letters they often write differently.
export function normalize(text) {
  return stripTashkeel(String(text ?? ""))
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}`;

const QUERY_HEAD = `// Share links: the filters a student picked, written into the address and read back.`;
const QUERY_TO_FROM = `export function toQuery(filters) {
  return "?q=" + filters.query + "&city=" + filters.city;
}`;
const QUERY_TO_TO = `export function toQuery(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.city) params.set("city", filters.city);
  if (filters.field) params.set("field", filters.field);
  if (filters.paid) params.set("paid", "1");
  if (filters.remote) params.set("remote", "1");
  const text = params.toString();
  return text ? "?" + text : "";
}`;
const QUERY_FROM_FROM = `export function fromQuery(search) {
  const params = new URLSearchParams(search);
  return { query: params.get("q") || "", city: params.get("city") || "" };
}`;
const QUERY_FROM_TO = `const yes = value => value === "1" || value === "true";

export function fromQuery(search) {
  const params = new URLSearchParams(search);
  const city = params.get("city") || "";
  const field = params.get("field") || "";
  return {
    query: params.get("q") || "",
    city: CITIES.includes(city) ? city : "",
    field: FIELDS.includes(field) ? field : "",
    paid: yes(params.get("paid")),
    remote: yes(params.get("remote")),
  };
}`;

const PROMO_FROM = `  return { price: price * (1 - promo.percent / 100), code: promo.code };`;
const PROMO_TO = `  // The provider only takes whole fils, so round the discounted price to the nearest fils.
  return { price: Math.round(price * (1 - promo.percent / 100)), code: promo.code };`;

const CLIENT_FROM = `export function createSearch(load, render) {
  return async function search(query) {
    const results = await load(query);
    render(results, query);
    return results;
  };
}`;
const CLIENT_TO = `export function createSearch(load, render) {
  let latest = 0;
  return async function search(query) {
    const mine = ++latest;
    const results = await load(query);
    // An older, slower search can finish last. Only the newest one may change the screen.
    if (mine === latest) render(results, query);
    return results;
  };
}`;

const APPLIER_FROM = `let sending = false;

// Wraps submitApplication so a double click sends one application, not two.
export function createApplier(api) {
  return async function apply(form) {
    if (sending) return { ok: false, error: "Already sending" };
    sending = true;
    const result = await submitApplication(api, form);
    sending = false;
    return result;
  };
}`;
const APPLIER_TO = `// Wraps submitApplication so a double click sends one application, not two. A second
// click while the first is on its way gets the same result as the first click.
export function createApplier(api) {
  const inFlight = new Map();
  return function apply(form) {
    const id = form.listingId;
    if (inFlight.has(id)) return inFlight.get(id);
    const attempt = submitApplication(api, form).finally(() => inFlight.delete(id));
    inFlight.set(id, attempt);
    return attempt;
  };
}`;
const KEY_FROM = `  const inFlight = new Map();
  return function apply(form) {
    const id = form.listingId;
    if (inFlight.has(id)) return inFlight.get(id);
    const attempt = submitApplication(api, form).finally(() => inFlight.delete(id));`;
const KEY_TO = `  const inFlight = new Map();
  const keys = new Map();
  return function apply(form) {
    const id = form.listingId;
    if (inFlight.has(id)) return inFlight.get(id);
    // One key per attempt to apply, reused when the student tries again after a failure.
    if (!keys.has(id)) keys.set(id, id + "-" + Math.random().toString(36).slice(2));
    const attempt = submitApplication(api, form, { idempotencyKey: keys.get(id) })
      .then(result => { if (result.ok) keys.delete(id); return result; })
      .finally(() => inFlight.delete(id));`;

export const GUIDES: Guide[] = [
  {
    ticket: "BAL-141",
    intro: "Your first ticket, so we pair on it. Each step ticks itself off when you do it. Stuck? Open the hint. Still stuck? I'll show you that step.",
    steps: [
      {
        id: "see", title: "See the bug yourself",
        how: "In Preview, search App studio to find the frontend internship, then Payments for the finance one. What does each card say about pay?",
        why: "You can't know you fixed something until you've seen it broken.",
        hint: "Turn on Inspect (the button above the phone) and click a stipend. It tells you which function wrote that text, what it was given and what it returned.",
        show: [{ kind: "preview", query: "App studio", inspect: "stipendLabel" }],
        check: { kind: "seen", any: ["inspect:stipendLabel", "pq:nash*", "pq:sanad*"] },
      },
      {
        id: "find", title: "Find the code that writes it",
        how: "Every label on screen is made by a function somewhere. Inspect names it and its file; press Open in editor. Or type stipendLabel into Search in files.",
        why: "Follow the screen to the code. It's faster than reading every file.",
        hint: "The stipend on a card comes from stipendLabel in src/internships/format.js.",
        show: [{ kind: "open", path: "src/internships/format.js", find: "export function stipendLabel" }],
        check: { kind: "seen", any: ["open:src/internships/format.js"] },
      },
      {
        id: "read", title: "Read it, and what it calls",
        how: "Read stipendLabel line by line. Hold Ctrl (Cmd on a Mac) and click formatJod to jump to it. What unit does formatJod expect, and what unit is listing.stipend in?",
        why: "Most bugs are a mismatch between what a function expects and what it gets.",
        hint: "The README says money is stored in fils: 1 JOD = 1000 fils. formatJod takes fils and divides by 1000 itself. So what does stipend / 1000 do before it gets there?",
        show: [{ kind: "open", path: "src/lib/money.js", find: "export function formatJod" }],
        check: { kind: "seen", any: ["open:src/lib/money.js", "def:formatJod"] },
      },
      {
        id: "branch", title: "Start a branch",
        how: "Main is what students run, so you never change it directly. Pick BAL-141 in the bar above the editor and press Start branch.",
        hint: "The branch bar is the white strip above the code. Your edits stay on the branch until your pull request merges.",
        show: [{ kind: "branch" }],
        check: { kind: "branch" },
      },
      {
        id: "test", title: "Write a test that fails",
        how: "Open tests/format.test.js and add a test with the PSUT student's case: a paid listing with stipend 200000 should read JOD 200 a month. Run the tests. Yours should be red.",
        why: "Red proves your test can catch the bug. Green after your fix proves you fixed it.",
        hint: "Copy the it block that's already in the file, then change its name, the input and the expected text. Or Inspect the app studio stipend and press Write a test for this.",
        show: [{ kind: "test", path: "tests/format.test.js", code: `  it("shows a monthly stipend in dinars", () => {
    expect(stipendLabel({ paid: true, stipend: 200000 })).toBe("JOD 200 a month");
  });` }],
        check: { kind: "red" },
      },
      {
        id: "fix", title: "Fix it, then the second complaint", fix: true,
        how: "Change stipendLabel so formatJod gets the stipend as it is. Then the UJ student's case: a paid listing with no amount (stipend null) should say Paid, amount not shared. Test that too, and run until everything is green.",
        hint: "Remove the / 1000. For null, return the text early, before formatting, the same way the line above handles unpaid listings.",
        show: [
          { kind: "suggest", path: "src/internships/format.js", from: FORMAT_FROM, to: FORMAT_TO },
          { kind: "test", path: "tests/format.test.js", code: `  it("says when a paid listing did not share the amount", () => {
    expect(stipendLabel({ paid: true, stipend: null })).toBe("Paid, amount not shared");
  });` },
        ],
        check: { kind: "green" },
      },
      {
        id: "check", title: "Check it in the app",
        how: "Look at the app studio and payments startup listings in Preview again. That's what students will see.",
        hint: "The preview runs your branch, so it changes as soon as you edit.",
        show: [{ kind: "preview", query: "Payments", inspect: "stipendLabel" }],
        check: { kind: "seen", any: ["checked:BAL-141"] },
      },
      {
        id: "pr", title: "Open a pull request",
        how: "Press Open pull request. The title says what changes for students. The description says what was wrong, what you changed, and how you tested it.",
        why: "I review from the description first. Tell me what to look for.",
        hint: "For example: Show stipends in dinars, not fils. Then a line on the cause (formatJod got dinars instead of fils), what you changed, and that you tested it with new tests and in the preview.",
        show: [{ kind: "go", view: { name: "handbook", page: "prs" } }],
        check: { kind: "pr" },
      },
      {
        id: "merge", title: "Answer the review and merge",
        how: "CI runs every test and I review your code. Reply to every comment, push fixes to the same branch, and merge when it's green and approved.",
        hint: "If CI is red, open Checks to see which behaviour failed. If I ask for changes, fix them on the branch and press Push.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
  {
    ticket: "BAL-152",
    intro: "Same loop as yesterday, on a bug that only shows up at certain times. The plan is here when you want it.",
    steps: [
      {
        id: "see", title: "Make it happen at the student's time",
        how: "Set the phone clock above the preview to Monday 5 October, 00:40, and search QA. What does the Junior QA tester badge say? Its deadline was Sunday.",
        why: "This bug depends on the time. Test at noon and you'll think it works.",
        hint: "Inspect the badge to see what deadlineLabel was given and what it returned. Then try 13:00 the same day and compare.",
        show: [{ kind: "preview", clock: "2026-10-05T00:40", query: "QA", inspect: "deadlineLabel" }],
        check: { kind: "seen", any: ["clock:2026-10-05T00*", "clock:2026-10-05T01*", "clock:2026-10-05T02*"] },
      },
      {
        id: "ask", title: "Get the facts from the people who have them",
        how: "Ask Salma for the times the three students applied, and Qais how deadlines and server clocks work. Say what it's for.",
        hint: "Messages, pick the person, choose Request, then write what you need and why. Their replies come with attachments.",
        show: [{ kind: "go", view: { name: "messages", thread: "swais" } }],
        check: { kind: "asked" },
      },
      {
        id: "find", title: "Find the code",
        how: "Inspect the badge, or search for deadlineLabel. Read daysLeft and dayNumber.",
        hint: "src/internships/deadline.js. dayNumber divides the time since 1970 by the length of a day. Which calendar is that counting in, Amman's or UTC's?",
        show: [{ kind: "open", path: "src/internships/deadline.js", find: "function dayNumber" }],
        check: { kind: "seen", any: ["open:src/internships/deadline.js"] },
      },
      {
        id: "helper", title: "Look for a helper before writing date code",
        how: "Search the code for Amman or TIMEZONE. Someone may have solved this already, somewhere else.",
        why: "Date and time code is easy to get wrong. Reuse what the team already tested.",
        hint: "src/lib/time.js has ammanDate(), which gives the Amman date for any moment, and daysBetween(). Ctrl+click them to read how they work.",
        show: [{ kind: "search", query: "ammanDate" }, { kind: "open", path: "src/lib/time.js", find: "export function ammanDate" }],
        check: { kind: "seen", any: ["open:src/lib/time.js", "def:ammanDate", "search:amman*", "search:timezone*"] },
      },
      {
        id: "test", title: "Branch, then a test at 00:40",
        how: "Start a branch for BAL-152 and add a test to tests/deadline.test.js: at 00:40 on 5 October, a listing whose deadline was 4 October is closed. Run it. Red.",
        hint: "The file already has an at() helper for times: isOpen({ deadline: \"2026-10-04\" }, at(\"2026-10-05T00:40:00+03:00\")) should be false.",
        show: [{ kind: "branch" }, { kind: "test", path: "tests/deadline.test.js", code: `  it("is closed at 00:40 in Amman the night after the deadline", () => {
    expect(isOpen({ deadline: "2026-10-04" }, at("2026-10-05T00:40:00+03:00"))).toBe(false);
  });` }],
        check: { kind: "red" },
      },
      {
        id: "fix", title: "Count days on the Amman calendar", fix: true,
        how: "Make daysLeft count days between today's Amman date and the deadline, using the helpers from src/lib/time.js. Then check the labels just after midnight on other days too, not only isOpen.",
        hint: "Import ammanDate and daysBetween at the top. daysLeft can then be one line: the days between ammanDate(now) and the deadline.",
        show: [
          { kind: "suggest", path: "src/internships/deadline.js", from: DEADLINE_HEAD, to: `import { ammanDate, daysBetween } from "../lib/time.js";\n\n${DEADLINE_HEAD}` },
          { kind: "suggest", path: "src/internships/deadline.js", from: DEADLINE_FROM, to: DEADLINE_TO },
        ],
        check: { kind: "green" },
      },
      {
        id: "check", title: "Check it at 00:40 and at noon",
        how: "In Preview, set the clock to 00:40 on 5 October: the QA card should be gone. Then try noon on the 4th: it should say Closes today.",
        hint: "Closed listings don't show on the list at all.",
        show: [{ kind: "preview", clock: "2026-10-05T00:40", query: "QA" }],
        check: { kind: "seen", any: ["checked:BAL-152"] },
      },
      {
        id: "pr", title: "Pull request, review, merge",
        how: "Say in the description why it happened only after midnight, and how you tested it.",
        hint: "Reviewers love a one line cause: dayNumber counted UTC days, so from 00:00 to 03:00 Amman time the app was a day behind.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
  {
    ticket: "PR-57",
    intro: "Today you're the reviewer. Here's how I'd go through Qais's pull request.",
    steps: [
      {
        id: "read", title: "Read the description first",
        how: "Open #57. What problem does it solve, and how does Qais say he tested it?",
        hint: "Pull requests, then #57. If you can't tell what it's for, that's already your first comment.",
        show: [{ kind: "go", view: { name: "pulls", pr: 57 } }],
        check: { kind: "prSeen", pr: 57 },
      },
      {
        id: "files", title: "Read every changed file",
        how: "Open Files changed. For each change ask: what input would break this?",
        hint: "Start with src/billing/promo.js; it's where the money is calculated.",
        show: [{ kind: "go", view: { name: "pulls", pr: 57, tab: "files" } }],
        check: { kind: "seen", any: ["files:57"] },
      },
      {
        id: "numbers", title: "Try real numbers, then comment on the lines",
        how: "Money is in fils. Work out UJ15 on the monthly price, 4990, by hand. Then think about dates: when does a code really expire? Hover a line and press + to comment.",
        hint: "4990 × 0.85 = 4241.5. Can a payment be half a fils? Open src/lib/provider.js to see what the payment provider accepts. And you fixed a date bug yesterday: is expires compared in Amman time?",
        show: [{ kind: "open", path: "src/lib/provider.js", find: "Number.isInteger" }],
        check: { kind: "commented", pr: 57 },
      },
      {
        id: "verdict", title: "Label your comments, then a verdict",
        how: "Mark what must change before merging as blocking. Submit the review: request changes if anything blocking is open.",
        hint: "A good comment says what breaks and suggests a fix: With UJ15 this gives 4241.5; the provider only takes whole fils. Round it here?",
        show: [{ kind: "go", view: { name: "handbook", page: "review" } }],
        check: { kind: "reviewed", pr: 57 },
      },
      {
        id: "reply", title: "Answer Qais",
        how: "He'll push back on some comments. Agree, explain with an example, or let it go, but answer each one.",
        hint: "If he says prices are always whole, show him the UJ15 example.",
        show: [{ kind: "go", view: { name: "pulls", pr: 57 } }],
        check: { kind: "replied", pr: 57 },
      },
    ],
  },
  {
    ticket: "BAL-160",
    intro: "A feature, so understanding comes first: data, then a design doc, then code. Here's the order I'd go in.",
    steps: [
      {
        id: "ask", title: "Ask Qais for real searches",
        how: "Ask Qais for the searches that returned nothing, and say it's for BAL-160.",
        why: "Real searches that failed are your best test cases.",
        hint: "Messages, Qais, Request. Suhail knows how students type in Arabic, if you want that too.",
        show: [{ kind: "go", view: { name: "messages", thread: "swais" } }],
        check: { kind: "asked" },
      },
      {
        id: "find", title: "Find out how search works today",
        how: "Inspect the results count in Preview, or open src/search/filters.js and src/search/normalize.js. Which listing fields does search look at? Compare with src/data/listings.js.",
        hint: "matches() joins the English title and company only. Listings also have titleAr, companyAr and tags.",
        show: [{ kind: "open", path: "src/search/filters.js", find: "const text = normalize" }],
        check: { kind: "seen", any: ["open:src/search/filters.js", "inspect:search"] },
      },
      {
        id: "letters", title: "Compare one failing search letter by letter",
        how: "Take اداره اعمال from Qais's list and the title it should find, متدرب إدارة أعمال. Which letters differ? Then read the handbook page on Arabic text.",
        hint: "إ against ا, and ة against ه. The handbook page Arabic text in our code has the full table, and src/lib/arabic.js already has stripTashkeel for the marks.",
        show: [{ kind: "go", view: { name: "handbook", page: "arabic" } }],
        check: { kind: "seen", any: ["handbook:arabic", "open:src/lib/arabic.js", "def:stripTashkeel"] },
      },
      {
        id: "design", title: "Write the design doc",
        how: "One page: problem, what the data says, what you'll change, what you won't, how you'll test it. Then share it with me.",
        hint: "Put the real searches in the data section, and one rule per letter in the proposal.",
        show: [{ kind: "go", view: { name: "docs", doc: "design" } }],
        check: { kind: "doc", doc: "design", state: "submitted" },
      },
      {
        id: "agree", title: "Settle my comments",
        how: "Change the doc or answer me, then mark it agreed.",
        hint: "You don't have to agree with everything. Say why in the doc.",
        show: [{ kind: "go", view: { name: "docs", doc: "design" } }],
        check: { kind: "doc", doc: "design", state: "approved" },
      },
      {
        id: "test", title: "Branch, then tests from Qais's searches",
        how: "Start a branch and add tests to tests/filters.test.js: each real search should find the listing a student expects. Run them. Red.",
        hint: "The file has an ids() helper. For each search, check that ids(search(LISTINGS, { query })) contains the id of the listing a student would expect; the ids are in src/data/listings.js.",
        show: [{ kind: "branch" }, { kind: "test", path: "tests/filters.test.js", code: `  it("finds Arabic searches however common letters are typed", () => {
    expect(ids(search(LISTINGS, { query: "اداره اعمال" }))).toContain("aqaba-business");
    expect(ids(search(LISTINGS, { query: "محاسبه" }))).toContain("zarqa-accounting");
    expect(ids(search(LISTINGS, { query: "بيانات تحليل" }))).toContain("petra-data");
  });` }],
        check: { kind: "red" },
      },
      {
        id: "fields", title: "Search the Arabic fields too", fix: true,
        how: "Make matches() look at titleAr, companyAr and the tags as well as the English title and company.",
        hint: "Put all the fields in one list and join them into one text, the way the code joins title and company today.",
        show: [{ kind: "suggest", path: "src/search/filters.js", from: FILTERS_TEXT_FROM, to: FILTERS_TEXT_TO }],
        check: { kind: "contains", path: "src/search/filters.js", pattern: "titleAr" },
      },
      {
        id: "normalize", title: "Normalise letters on both sides", fix: true,
        how: "In normalize.js, remove tashkeel with stripTashkeel from src/lib/arabic.js, treat أ إ آ as ا, ة as ه and ى as ي, and squash repeated spaces. normalize() runs on the query and on the listing text, so both sides match.",
        hint: "One replace per rule, with a character class: .replace(/[أإآ]/g, \"ا\"). Ctrl+click replace to see how it works.",
        show: [{ kind: "suggest", path: "src/search/normalize.js", from: NORMALIZE_FROM, to: NORMALIZE_TO }],
        check: { kind: "contains", path: "src/search/normalize.js", pattern: "ة|\\\\u0629" },
      },
      {
        id: "words", title: "Every word, in any order", fix: true,
        how: "Split the query into words, and keep a listing only if every word is somewhere in its text. Run the tests until they're green, English ones included.",
        hint: ".split(\" \").filter(Boolean) gives you the words. .every(word => text.includes(word)) checks them all.",
        show: [
          { kind: "suggest", path: "src/search/filters.js", from: FILTERS_QUERY_FROM, to: FILTERS_QUERY_TO },
          { kind: "suggest", path: "src/search/filters.js", from: FILTERS_MATCH_FROM, to: FILTERS_MATCH_TO },
        ],
        check: { kind: "green" },
      },
      {
        id: "check", title: "Try it in the app",
        how: "Search برمجه, اداره اعمال and data analyst in Preview. Arabic should find results, and English should work exactly as before.",
        hint: "Type the searches the way students do: no hamza, ه at the end.",
        show: [{ kind: "preview", query: "اداره اعمال", inspect: "search" }],
        check: { kind: "seen", any: ["checked:BAL-160"] },
      },
      {
        id: "pr", title: "Small pull request, review, merge",
        how: "Link the design doc in the description and list the searches you tested.",
        hint: "If it grew big, say which parts I should look at first.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
  {
    ticket: "BAL-170",
    intro: "Week two: you lead. My plan is here if you want it.",
    steps: [
      {
        id: "see", title: "Share a search and open it",
        how: "In Preview, pick a city, a field and Paid, search R&D, press Share this search, then Open as a student. What survived?",
        hint: "Compare the filters you picked with what the link opened.",
        show: [{ kind: "preview", query: "R&D design", share: true }],
        check: { kind: "seen", any: ["share"] },
      },
      {
        id: "ask", title: "Ask how links are written here",
        how: "Ask Qais how the app writes flags like paid in links, or Suhail for the links the career centres sent.",
        hint: "Conventions matter: old links already use q and city.",
        show: [{ kind: "go", view: { name: "messages", thread: "swais" } }],
        check: { kind: "asked" },
      },
      {
        id: "read", title: "Read the former intern's version",
        how: "Open src/search/query.js. What happens to R&D in toQuery? What happens to the filters it leaves out?",
        hint: "& starts a new parameter in a link, so R&D becomes q=R plus a stray D.",
        show: [{ kind: "open", path: "src/search/query.js", find: "export function toQuery" }],
        check: { kind: "seen", any: ["open:src/search/query.js"] },
      },
      {
        id: "test", title: "Branch, then a round trip test",
        how: "A link should give back exactly the filters that made it. Write that as a test in a new file, tests/query.test.js. Run it. Red.",
        hint: "expect(fromQuery(toQuery(filters))).toEqual(filters), with every filter set and text like R&D.",
        show: [{ kind: "branch" }, { kind: "test", path: "tests/query.test.js", code: `  it("keeps every filter and the search text", () => {
    const filters = { query: "R&D design", city: "Irbid", field: "software", paid: true, remote: false };
    expect(fromQuery(toQuery(filters))).toEqual(filters);
  });`, create: `import { describe, it, expect } from "vitest";
import { toQuery, fromQuery } from "../src/search/query.js";

describe("share links", () => {
});
` }],
        check: { kind: "red" },
      },
      {
        id: "write", title: "Write links with URLSearchParams", fix: true,
        how: "Let URLSearchParams write the link, so every special character is escaped for you. Leave empty filters out and write true as 1.",
        hint: "new URLSearchParams(), then .set(\"q\", filters.query) for each filter that has a value, then .toString(). Ctrl+click URLSearchParams for the reference.",
        show: [{ kind: "suggest", path: "src/search/query.js", from: QUERY_TO_FROM, to: QUERY_TO_TO }],
        check: { kind: "contains", path: "src/search/query.js", pattern: "new URLSearchParams\\(\\)" },
      },
      {
        id: "read-safe", title: "Read links safely", fix: true,
        how: "Read all five filters back. Only accept cities and fields from CITIES and FIELDS, paid and remote from 1 or true, and ignore anything else.",
        hint: "Import CITIES and FIELDS from src/data/listings.js. CITIES.includes(city) tells you if a city is real.",
        show: [
          { kind: "suggest", path: "src/search/query.js", from: QUERY_HEAD, to: `import { CITIES, FIELDS } from "../data/listings.js";\n\n${QUERY_HEAD}` },
          { kind: "suggest", path: "src/search/query.js", from: QUERY_FROM_FROM, to: QUERY_FROM_TO },
        ],
        check: { kind: "green" },
      },
      {
        id: "check", title: "Share an Arabic search in the app",
        how: "Share برمجة ويب in Irbid with Paid on, and open the link.",
        hint: "Everything you picked should come back.",
        show: [{ kind: "preview", query: "برمجة", share: true }],
        check: { kind: "seen", any: ["checked:BAL-170"] },
      },
      {
        id: "pr", title: "Pull request, review, merge",
        how: "Say what happens to old links that only have q and city.",
        hint: "Old links keep working because the names didn't change.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
  {
    ticket: "INC-7",
    intro: "Production is down for some students. Calm and in order: what changed, what fails, then the fix.",
    steps: [
      {
        id: "changed", title: "Start from what changed",
        how: "Open INC-7 on the Board, then Evidence. When did the errors start, and what was deployed just before?",
        hint: "Look at the markers on the chart and the deploy list on the right.",
        show: [{ kind: "go", view: { name: "observe" } }],
        check: { kind: "seen", any: ["observe"] },
      },
      {
        id: "evidence", title: "Filter to errors and pin evidence",
        how: "Filter the logs to ERROR. Which codes fail and which succeed? Pin the lines that prove it to INC-7.",
        hint: "Look at the amount in the failing lines. Is it a whole number?",
        show: [{ kind: "go", view: { name: "observe" } }],
        check: { kind: "notes", min: 2 },
      },
      {
        id: "find", title: "Find where that amount is made",
        how: "Search the code for applyPromo and read how it calculates the price.",
        hint: "src/billing/promo.js, the return line in applyPromo. The provider wants whole fils.",
        show: [{ kind: "open", path: "src/billing/promo.js", find: "return { price: price *" }],
        check: { kind: "seen", any: ["open:src/billing/promo.js"] },
      },
      {
        id: "test", title: "Branch, then a regression test with UJ15",
        how: "Add a test to tests/promo.test.js: UJ15 on 4990 must give a whole number of fils. Run it. Red.",
        hint: "The file already has a today date. Number.isInteger(price) is one way to check; an exact amount is another.",
        show: [{ kind: "branch" }, { kind: "test", path: "tests/promo.test.js", code: `  it("charges a whole number of fils with UJ15", () => {
    expect(applyPromo(4990, "UJ15", today).price).toBe(4242);
  });` }],
        check: { kind: "red" },
      },
      {
        id: "fix", title: "Round to whole fils", fix: true,
        how: "Round the discounted price to a whole number of fils, in promo.js where it's calculated, not where it's displayed. Decide which way to round and say why in the pull request.",
        hint: "Math.round around the calculation. Ctrl+click Math.round for how it handles .5.",
        show: [{ kind: "suggest", path: "src/billing/promo.js", from: PROMO_FROM, to: PROMO_TO }],
        check: { kind: "green" },
      },
      {
        id: "ship", title: "Fast review, merge, watch the errors",
        how: "Open the pull request, get it approved and merge. Then watch the chart on INC-7.",
        hint: "The errors should stop at your fix's marker.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
      {
        id: "postmortem", title: "Postmortem",
        how: "On INC-7, Postmortem: let me draft it from your notes, then make it true and sign it.",
        hint: "Blameless: what in our process let this through, never who.",
        show: [{ kind: "go", view: { name: "docs", doc: "postmortem" } }],
        check: { kind: "doc", doc: "postmortem", state: "signed" },
      },
    ],
  },
  {
    ticket: "BAL-181",
    intro: "A timing bug. Reproduce it on purpose first; luck is not a test.",
    steps: [
      {
        id: "see", title: "Reproduce it on Slow 3G",
        how: "Switch the preview network to Slow 3G and type برمجة quickly. Watch the line that says which search the results are for.",
        hint: "Try it a few times. Salma says it happens about half the time.",
        show: [{ kind: "preview", network: "slow", query: "برمجة" }],
        check: { kind: "seen", any: ["net:slow"] },
      },
      {
        id: "read", title: "Read createSearch",
        how: "Open src/search/client.js. If two searches are on their way, which one calls render last?",
        hint: "Every response calls render, in the order they arrive, not the order they were sent.",
        show: [{ kind: "open", path: "src/search/client.js", find: "export function createSearch" }],
        check: { kind: "seen", any: ["open:src/search/client.js"] },
      },
      {
        id: "test", title: "Branch, then a test with chosen delays",
        how: "In a new file, tests/client.test.js, make the old search slower than the new one on purpose, and check what was rendered last. Run it. Red.",
        hint: "A fake load that resolves after a delay you pick: query => later(query === \"برم\" ? 80 : 10, [query]). vi.fn() records every render.",
        show: [{ kind: "branch" }, { kind: "test", path: "tests/client.test.js", code: `  it("shows the newest search when an older one finishes last", async () => {
    const render = vi.fn();
    const search = createSearch(query => later(query === "برم" ? 80 : 10, [query]), render);
    await Promise.all([search("برم"), search("برمجة")]);
    expect(render.mock.calls.at(-1)[1]).toBe("برمجة");
  });`, create: `import { describe, it, expect, vi } from "vitest";
import { createSearch } from "../src/search/client.js";

const later = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms));

describe("createSearch", () => {
});
` }],
        check: { kind: "red" },
      },
      {
        id: "fix", title: "Only the newest search may render", fix: true,
        how: "Give each search a number. When its results arrive, render only if it's still the newest. Errors should still reach the caller.",
        hint: "A counter outside the inner function: let latest = 0. Each search keeps its own number and compares it with latest when the results arrive.",
        show: [{ kind: "suggest", path: "src/search/client.js", from: CLIENT_FROM, to: CLIENT_TO }],
        check: { kind: "green" },
      },
      {
        id: "check", title: "Slow 3G again",
        how: "Type fast on Slow 3G a few times. The header should always match the box.",
        hint: "Older searches still finish late; they just don't change the screen.",
        show: [{ kind: "preview", network: "slow", query: "برمجة" }],
        check: { kind: "seen", any: ["checked:BAL-181"] },
      },
      {
        id: "pr", title: "Explain your choice in the pull request",
        how: "There's more than one good answer (a counter, or cancelling old requests). Say which you chose and why.",
        hint: "Qais said load() accepts an AbortSignal, if you'd rather cancel.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
  {
    ticket: "BAL-188",
    intro: "Someone else's half finished work. Read what they decided before changing it.",
    steps: [
      {
        id: "read", title: "Read #70, my comments and the TODO",
        how: "What did Qais decide, what did I flag, and what does his TODO say?",
        hint: "Two comments on src/apply/submit.js, and a TODO about idempotency keys in the description.",
        show: [{ kind: "go", view: { name: "pulls", pr: 70 } }],
        check: { kind: "prSeen", pr: 70 },
      },
      {
        id: "checkout", title: "Check out his branch and run the tests",
        how: "Check out #70 from the pull request page or the branch bar, then run the tests. What does his test prove, and what doesn't it check?",
        hint: "His test only clicks twice while everything works. Nothing tests a request that fails.",
        show: [{ kind: "go", view: { name: "pulls", pr: 70 } }],
        check: { kind: "checkedOut", pr: 70 },
      },
      {
        id: "see", title: "Make a request fail in the app",
        how: "In Preview, turn on Next request times out, apply, then apply again. What does the student see?",
        hint: "After a timeout, every click says Already sending until the page reloads.",
        show: [{ kind: "preview", query: "Sahab" }],
        check: { kind: "seen", any: ["timeout"] },
      },
      {
        id: "test", title: "A test for a failed request",
        how: "Add a test to tests/submit.test.js: after a failed request, the student can apply again. Run it. Red.",
        hint: "A fake api whose first post rejects and second resolves.",
        show: [{ kind: "test", path: "tests/submit.test.js", code: `  it("lets the student try again after a request fails", async () => {
    let calls = 0;
    const api = { post: () => (++calls === 1 ? Promise.reject(new Error("network timeout")) : Promise.resolve({ id: "app_1" })) };
    const apply = createApplier(api);
    const form = { listingId: "petra-data", phone: "0791234567" };
    await apply(form).catch(() => null);
    const second = await apply(form);
    expect(second.ok).toBe(true);
  });` }],
        check: { kind: "red" },
      },
      {
        id: "fix", title: "Never get stuck, one send per listing", fix: true,
        how: "Whatever happens to a request, clear the in flight state afterwards. Keep it per listing, and give a second click the same result as the first.",
        hint: "Keep the promise for each listing in a Map, return it to a second click, and remove it in .finally().",
        show: [{ kind: "suggest", path: "src/apply/submit.js", from: APPLIER_FROM, to: APPLIER_TO }],
        check: { kind: "contains", path: "src/apply/submit.js", pattern: "finally" },
      },
      {
        id: "key", title: "Retries reuse the same key", fix: true,
        how: "Ask Qais how the API avoids duplicates on retry, then send an idempotency key that stays the same when the student tries again after a failure.",
        hint: "Pass options through submitApplication to api.post, and keep one key per listing until it succeeds.",
        show: [
          { kind: "suggest", path: "src/apply/submit.js", from: "export async function submitApplication(api, form) {", to: "export async function submitApplication(api, form, options = {}) {" },
          { kind: "suggest", path: "src/apply/submit.js", from: `  const created = await api.post("/applications", { listingId: form.listingId, phone, note: form.note || "" });`, to: `  const created = await api.post("/applications", { listingId: form.listingId, phone, note: form.note || "" }, options);` },
          { kind: "suggest", path: "src/apply/submit.js", from: KEY_FROM, to: KEY_TO },
        ],
        check: { kind: "green" },
      },
      {
        id: "ship", title: "Mark ready, push, merge before the demo",
        how: "Say in #70 what you changed from Qais's approach and why, mark it ready, and merge once it's approved and green.",
        hint: "If you couldn't finish something, write down what's left in the description.",
        show: [{ kind: "pr" }],
        check: { kind: "merged" },
      },
    ],
  },
];

export const GUIDE_BY_TICKET = Object.fromEntries(GUIDES.map(g => [g.ticket, g])) as Partial<Record<TicketId, Guide>>;
