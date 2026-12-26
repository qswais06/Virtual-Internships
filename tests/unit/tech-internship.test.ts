import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { FRAMEWORK_SOURCE } from "@/components/workplace/tech/runtime/framework";
import { BEFORE_61, HISTORY, INITIAL_MAIN, type Files } from "@/components/workplace/tech/content/repo";
import { AUTHORED_PRS, INC7_HANDOFF, PR57_FOLLOW_UP, PR_BY_NUMBER } from "@/components/workplace/tech/content/prs";
import { HIDDEN_TESTS, REQUESTABLES, TICKETS, type TicketId } from "@/components/workplace/tech/content/tickets";
import { PEOPLE } from "@/components/workplace/tech/content/people";
import { DAYS, DOC_SPECS } from "@/components/workplace/tech/content/program";
import { HANDBOOK, HOW_WE_WORK } from "@/components/workplace/tech/content/handbook";
import { DAY_MESSAGES, HANDOFF_MESSAGE, WELCOME_MESSAGES } from "@/components/workplace/tech/content/events";
import { GUIDES, GUIDE_BY_TICKET } from "@/components/workplace/tech/content/guides";
import { REFERENCE, refFor } from "@/components/workplace/tech/content/reference";
import { addTest, ensureImport, findDef, literal, testCode } from "@/components/workplace/tech/code/inspect";
import { FILMS } from "@/components/workplace/tech/director/script";
import { initialState, reducer, versionOf, type Action, type State } from "@/components/workplace/tech/store";
import { canShowFix, carryOver, focusTicket, guideMode, guideProgress, isCarried, mergeBlockers, prFor, stage, taskDone, ticketStatus } from "@/components/workplace/tech/selectors";
import { designComments, eodReply, guideMatches, matchIssue, reviewPr, unfinishedAt } from "@/components/workplace/tech/ai";
import { merge3, hasConflictMarkers } from "@/components/workplace/tech/lib/diff";

// The engineering internship's code is real code: these checks run the repo's tests and the
// hidden CI suites in Node with the same framework the browser sandbox uses. Reference fixes
// live only here, never in the client bundle.

type Result = { file: string; name: string; ok: boolean; error?: string };
const run = promisify(execFile);

const RUNNER = `import * as fw from "./__vitest.mjs";
const tests = JSON.parse(process.argv[2]);
fw.__reset();
const loadErrors = [];
for (const t of tests) {
  fw.__setFile(t);
  try { await import("./" + t); } catch (e) { loadErrors.push(t + ": " + e.message); }
}
const results = await fw.__run();
process.stdout.write(JSON.stringify({ results, loadErrors }));
`;

// Each suite runs in its own Node process, the way each browser run gets a fresh worker.
async function runSuite(files: Files, tests: string[]): Promise<{ results: Result[]; loadErrors: string[] }> {
  const dir = mkdtempSync(path.join(tmpdir(), "tech-repo-"));
  try {
    writeFileSync(path.join(dir, "__vitest.mjs"), FRAMEWORK_SOURCE);
    writeFileSync(path.join(dir, "__runner.mjs"), RUNNER);
    for (const [file, code] of Object.entries(files)) {
      const target = path.join(dir, file);
      mkdirSync(path.dirname(target), { recursive: true });
      const depth = file.split("/").length - 1;
      const shim = (depth ? "../".repeat(depth) : "./") + "__vitest.mjs";
      writeFileSync(target, file.endsWith(".js") ? code.replace(/from\s*["']vitest["']/g, `from "${shim}"`) : code);
    }
    const { stdout } = await run(process.execPath, [path.join(dir, "__runner.mjs"), JSON.stringify(tests)], { cwd: dir, timeout: 20_000 });
    return JSON.parse(stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const visible = (files: Files) => Object.keys(files).filter(f => /^tests\/.*\.test\.js$/.test(f));
const withHidden = (files: Files, ...ids: TicketId[]) => {
  const out = { ...files };
  for (const id of ids) { const h = HIDDEN_TESTS[id]!; out[h.path] = h.code; }
  return out;
};
const apply = (files: Files, changes: { path: string; after: string | null }[]) => {
  const out = { ...files };
  for (const c of changes) { if (c.after === null) delete out[c.path]; else out[c.path] = c.after; }
  return out;
};
const failing = (r: { results: Result[] }) => r.results.filter(x => !x.ok);

// main as it stands on each day, built from the authored pull requests.
const main4 = apply(apply(INITIAL_MAIN, PR_BY_NUMBER[57].changes), PR57_FOLLOW_UP);
const main7 = apply(main4, PR_BY_NUMBER[66].changes);
const main9 = apply(main7, PR_BY_NUMBER[70].changes);

const FIX: Record<string, Files> = {
  "BAL-141": { "src/internships/format.js": `import { formatJod } from "../lib/money.js";
export function stipendLabel(listing) {
  if (!listing.paid) return "Unpaid";
  if (listing.stipend === null || listing.stipend === undefined) return "Paid, amount not shared";
  return formatJod(listing.stipend) + " a month";
}
` },
  "BAL-152": { "src/internships/deadline.js": `import { ammanDate, daysBetween } from "../lib/time.js";
export function daysLeft(deadline, now = new Date()) { return daysBetween(ammanDate(now), deadline); }
export function isOpen(listing, now = new Date()) { return daysLeft(listing.deadline, now) >= 0; }
export function deadlineLabel(listing, now = new Date()) {
  const left = daysLeft(listing.deadline, now);
  if (left < 0) return "Closed";
  if (left === 0) return "Closes today";
  if (left === 1) return "Closes tomorrow";
  return left + " days left";
}
` },
  "BAL-160": {
    "src/search/normalize.js": `export function normalize(text) {
  return String(text ?? "").toLowerCase()
    .replace(/[\\u064B-\\u0652\\u0670\\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\\s+/g, " ").trim();
}
`,
    "src/search/filters.js": `import { normalize } from "./normalize.js";
export function matches(listing, filters) {
  const words = normalize(filters.query).split(" ").filter(Boolean);
  if (words.length) {
    const text = normalize([listing.title, listing.titleAr, listing.company, listing.companyAr].concat(listing.tags || []).join(" "));
    if (!words.every(w => text.includes(w))) return false;
  }
  if (filters.city && listing.city !== filters.city) return false;
  if (filters.field && listing.field !== filters.field) return false;
  if (filters.paid && !listing.paid) return false;
  if (filters.remote && !listing.remote) return false;
  return true;
}
export function search(listings, filters) { return listings.filter(l => matches(l, filters)); }
`,
  },
  "BAL-170": { "src/search/query.js": `import { CITIES, FIELDS } from "../data/listings.js";
const yes = v => v === "1" || v === "true";
export function toQuery(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.city) params.set("city", filters.city);
  if (filters.field) params.set("field", filters.field);
  if (filters.paid) params.set("paid", "1");
  if (filters.remote) params.set("remote", "1");
  const s = params.toString();
  return s ? "?" + s : "";
}
export function fromQuery(search) {
  const params = new URLSearchParams(search);
  const city = params.get("city") || "", field = params.get("field") || "";
  return { query: params.get("q") || "", city: CITIES.includes(city) ? city : "", field: FIELDS.includes(field) ? field : "", paid: yes(params.get("paid")), remote: yes(params.get("remote")) };
}
` },
  "INC-7": { "src/billing/promo.js": `import { PROMOS } from "../data/promos.js";
export function findPromo(code) {
  const wanted = String(code || "").trim().toUpperCase();
  return PROMOS.find(promo => promo.code === wanted) || null;
}
export function applyPromo(price, code, now = new Date()) {
  const promo = findPromo(code);
  if (!promo) return { price, error: "That code does not exist" };
  if (now > new Date(promo.expires)) return { price, error: "That code has expired" };
  return { price: Math.round(price * (100 - promo.percent) / 100), code: promo.code };
}
` },
  "BAL-181": { "src/search/client.js": `export function createSearch(load, render) {
  let latest = 0;
  return async function search(query) {
    const mine = ++latest;
    const results = await load(query);
    if (mine === latest) render(results, query);
    return results;
  };
}
` },
  "BAL-188": { "src/apply/submit.js": `import { normalizePhone } from "./phone.js";
export async function submitApplication(api, form, options) {
  const phone = normalizePhone(form.phone);
  if (!phone) return { ok: false, error: "Enter a Jordanian mobile number" };
  const created = await api.post("/applications", { listingId: form.listingId, phone, note: form.note || "" }, options);
  return { ok: true, id: created.id };
}
export function createApplier(api) {
  const inFlight = new Map(), keys = new Map();
  return function apply(form) {
    const id = form.listingId;
    if (inFlight.has(id)) return inFlight.get(id);
    if (!keys.has(id)) keys.set(id, id + "-" + Math.random().toString(36).slice(2));
    const attempt = submitApplication(api, form, { idempotencyKey: keys.get(id) })
      .then(result => { if (result.ok) keys.delete(id); return result; })
      .finally(() => inFlight.delete(id));
    inFlight.set(id, attempt);
    return attempt;
  };
}
` },
};

const START: Record<TicketId, Files | null> = { "BAL-140": null, "BAL-141": INITIAL_MAIN, "BAL-152": INITIAL_MAIN, "PR-57": null, "BAL-160": main4, "BAL-170": main4, "INC-7": main7, "BAL-181": main7, "BAL-188": main9 };

describe("tech internship: the codebase", () => {
  it("passes its own tests on main as the intern finds it, and on main each later day", async () => {
    for (const files of [INITIAL_MAIN, main4, main7, main9]) {
      const run = await runSuite(files, visible(files));
      expect(run.loadErrors).toEqual([]);
      expect(failing(run)).toEqual([]);
      expect(run.results.length).toBeGreaterThan(8);
    }
  });

  it("reproduces the worked example: the Arabic digits test fails before #61 and passes after", async () => {
    const before = await runSuite({ ...BEFORE_61, "tests/phone.test.js": INITIAL_MAIN["tests/phone.test.js"] }, ["tests/phone.test.js"]);
    expect(failing(before).map(r => r.name)).toEqual(["normalizePhone > accepts a number typed with Arabic digits"]);
    const after = await runSuite(INITIAL_MAIN, ["tests/phone.test.js"]);
    expect(failing(after)).toEqual([]);
  });

  for (const ticket of Object.keys(HIDDEN_TESTS) as TicketId[]) {
    it(`${ticket}: CI fails on the starting code and passes with a correct fix`, async () => {
      const start = START[ticket]!;
      const hidden = HIDDEN_TESTS[ticket]!.path;
      const before = await runSuite(withHidden(start, ticket), [hidden]);
      expect(before.loadErrors).toEqual([]);
      expect(failing(before).length).toBeGreaterThan(0);
      const fixed = { ...start, ...FIX[ticket] };
      const after = await runSuite(withHidden(fixed, ticket), [hidden, ...visible(fixed)]);
      expect(after.loadErrors).toEqual([]);
      expect(failing(after)).toEqual([]);
    });
  }

  it("keeps #57's bug hidden from its own tests: the display test passes, the charge fails", async () => {
    const run = await runSuite(main4, ["tests/promo.test.js"]);
    expect(failing(run)).toEqual([]);
    const ci = await runSuite(withHidden(main7, "INC-7"), [HIDDEN_TESTS["INC-7"]!.path]);
    expect(failing(ci).some(r => /PaymentError|whole number/.test(r.error ?? ""))).toBe(true);
  });

  it("lets every fix live together on one main", async () => {
    let files = main9;
    for (const fix of Object.values(FIX)) files = { ...files, ...fix };
    const all = withHidden(files, ...(Object.keys(HIDDEN_TESTS) as TicketId[]));
    const run = await runSuite(all, [...Object.values(HIDDEN_TESTS).map(h => h!.path), ...visible(files)]);
    expect(run.loadErrors).toEqual([]);
    expect(failing(run)).toEqual([]);
  });
});

describe("tech internship: content", () => {
  it("follows the copy rule: no em or en dashes and no hyphenated compounds in what people read or hear", () => {
    const offences: string[] = [];
    const skip = new Set(["id", "path", "branch", "keywords", "code", "after", "before", "changes", "ticket", "from", "thread", "tint", "initials", "sprite", "visual", "lines", "kind", "when", "pr", "rows", "added", "missing"]);
    const walk = (v: unknown, where: string) => {
      if (typeof v === "string") {
        if (/[–—]/.test(v)) offences.push(`${where}: dash in "${v.slice(0, 60)}"`);
        const compound = v.match(/\b[a-z]{2,}-[a-z]{2,}\b/);
        if (compound) offences.push(`${where}: "${compound[0]}"`);
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!skip.has(k)) walk(x, `${where}.${k}`);
    };
    walk(TICKETS.map(t => ({ title: t.title, report: t.report, acceptance: t.acceptance, teaching: t.teaching, hints: t.hints, rules: t.rules.map(r => r.comment) })), "tickets");
    walk(REQUESTABLES.map(r => ({ title: r.title, reply: r.reply, attachment: r.attachment })), "requestables");
    walk(PEOPLE, "people"); walk(DAYS, "days"); walk(DOC_SPECS, "docs"); walk(HOW_WE_WORK, "cards"); walk(HANDBOOK, "handbook");
    walk([...WELCOME_MESSAGES, ...DAY_MESSAGES].map(m => m.text), "messages");
    walk(AUTHORED_PRS.map(p => ({ title: p.title, body: p.body, conversation: p.conversation, threads: p.threads?.map(t => t.body), planted: p.planted?.map(i => ({ title: i.title, reply: i.reply })) })), "prs");
    walk(Object.values(FILMS).flat().map(b => ({ text: b.text, chapter: b.chapter })), "films");
    walk(GUIDES.map(g => ({ intro: g.intro, steps: g.steps.map(x => ({ title: x.title, how: x.how, why: x.why, hint: x.hint })) })), "guides");
    walk(REFERENCE.map(r => ({ what: r.what, note: r.note })), "reference");
    walk([INC7_HANDOFF.title, INC7_HANDOFF.body, HANDOFF_MESSAGE.text], "handoff");
    expect(offences).toEqual([]);
  });

  it("builds main's history from real changes", () => {
    const rebuilt: Files = {};
    for (const commit of HISTORY) for (const c of commit.changes) { if (c.after === null) delete rebuilt[c.path]; else rebuilt[c.path] = c.after; }
    expect(rebuilt).toEqual(INITIAL_MAIN);
  });

  it("anchors teammate review threads and planted issues to real lines", () => {
    for (const pr of AUTHORED_PRS) {
      for (const t of pr.threads ?? []) {
        const after = pr.changes.find(c => c.path === t.path)?.after ?? "";
        expect(after.split("\n").length, `#${pr.number} ${t.path}`).toBeGreaterThanOrEqual(t.line);
      }
      for (const issue of pr.planted ?? []) {
        const after = pr.changes.find(c => c.path === issue.path)?.after ?? "";
        expect(after.split("\n")[issue.lines[0] - 1]?.trim().length, `#${pr.number} ${issue.id}`).toBeGreaterThan(0);
      }
    }
    expect(PR_BY_NUMBER[70].threads!.map(t => main9["src/apply/submit.js"].split("\n")[t.line - 1].trim())).toEqual(["sending = false;", "if (sending) return { ok: false, error: \"Already sending\" };"]);
    expect(PR_BY_NUMBER[57].changes.find(c => c.path === "src/billing/promo.js")!.after!.split("\n")[11]).toContain("1 - promo.percent / 100");
  });

  it("gives every ticket's requests an owner and keywords", () => {
    for (const r of REQUESTABLES) {
      expect(TICKETS.some(t => t.id === r.ticket)).toBe(true);
      expect(r.keywords.length).toBeGreaterThan(3);
    }
  });
});

// ── the workspace rules: days, branches, pull requests, merges
const act = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const pass = (head: string) => ({ status: "passed" as const, results: [{ file: "tests/x.test.js", name: "x", ok: true, ms: 1 }], loadErrors: [], head, at: 1, suites: [] });

describe("tech internship: the workspace", () => {
  it("brings teammates' pull requests on their days and merges them into main", () => {
    let s = initialState(1);
    expect(s.prs.map(p => [p.number, p.status])).toEqual([[61, "merged"]]);
    s = act(s, { type: "jump", day: 3, now: 2 });
    expect(s.prs.find(p => p.number === 57)?.status).toBe("open");
    s = act(s, { type: "jump", day: 4, now: 3 });
    expect(s.prs.find(p => p.number === 57)?.status).toBe("merged");
    expect(s.repo.main["src/billing/promo.js"]).toContain("toUpperCase");
    expect(s.repo.main["src/billing/promo.js"]).toContain("1 - promo.percent / 100");
    expect(s.repo.commits.at(-1)?.message).toBe("Promo codes for university partners (#57)");
    s = act(s, { type: "jump", day: 7, now: 4 });
    expect(s.repo.main["src/config.js"]).toContain("promoCodes: true");
    expect(s.messages.some(m => m.id === "d7-swais")).toBe(true);
    s = act(s, { type: "jump", day: 8, now: 5 });
    const draft = s.prs.find(p => p.number === 70)!;
    expect(draft.draft).toBe(true);
    expect(draft.threads.map(t => t.quote?.trim())).toEqual(["sending = false;", "if (sending) return { ok: false, error: \"Already sending\" };"]);
  });

  it("runs the loop: branch, change, pull request, CI, approval, merge", () => {
    let s = act(initialState(1), { type: "startBranch", name: "fix/stipend-label", ticket: "BAL-141" });
    expect(act(s, { type: "edit", path: "README.md", content: "x" }).repo.work["README.md"]).toBe("x");
    expect(act(initialState(1), { type: "edit", path: "README.md", content: "x" }).repo.work["README.md"]).not.toBe("x");
    s = act(s, { type: "edit", path: "src/internships/format.js", content: "export const stipendLabel = () => \"Unpaid\";\n" }, { type: "openPr", title: "Show stipends in dinars", body: "Tested with a new test." });
    const pr = prFor(s, "BAL-141")!;
    expect(pr.number).toBe(62);
    expect(Object.keys(pr.head)).toEqual(["src/internships/format.js"]);
    expect(ticketStatus(s, "BAL-141")).toBe("review");
    expect(mergeBlockers(s, pr)).toEqual(["CI hasn't run on the latest changes.", "It needs an approval from a reviewer."]);
    const head = versionOf(pr.head);
    s = act(s, { type: "ci", number: 62, run: pass(head) }, { type: "review", number: 62, event: { id: "r", author: "mentor", verdict: "approve", body: "", at: 2, mode: "guide", head } });
    expect(mergeBlockers(s, s.prs.find(p => p.number === 62)!)).toEqual([]);
    s = act(s, { type: "merge", number: 62, at: 3 });
    expect(s.repo.main["src/internships/format.js"]).toContain("Unpaid");
    expect(s.repo.branch).toBeNull();
    expect(ticketStatus(s, "BAL-141")).toBe("done");
    expect(taskDone(s, { id: "x", title: "", detail: "", minutes: 1, open: { name: "today" }, rule: { kind: "merged", ticket: "BAL-141" } }, 1)).toBe(true);
  });

  it("blocks a merge for stale approvals, red CI, open blocking comments and conflicts with main", () => {
    let s = act(initialState(1), { type: "startBranch", name: "b", ticket: "BAL-141" }, { type: "edit", path: "src/config.js", content: "export const TIMEZONE = \"Asia/Amman\";\n" }, { type: "openPr", title: "t", body: "b" });
    const head = versionOf(s.prs.find(p => p.number === 62)!.head);
    s = act(s, { type: "ci", number: 62, run: pass(head) }, { type: "review", number: 62, event: { id: "r", author: "mentor", verdict: "approve", body: "", at: 2, mode: "guide", head } });
    s = act(s, { type: "edit", path: "src/config.js", content: "export const TIMEZONE = \"UTC\";\n" }, { type: "pushPr", number: 62 });
    expect(mergeBlockers(s, s.prs.find(p => p.number === 62)!)).toEqual(["CI hasn't run on the latest changes.", "It needs an approval from a reviewer."]);
    s = act(s, { type: "thread", number: 62, thread: { id: "t1", path: "src/config.js", line: 1, author: "mentor", kind: "blocking", body: "Why UTC?", at: 1, replies: [] } });
    expect(mergeBlockers(s, s.prs.find(p => p.number === 62)!)).toContain("1 blocking comment is not resolved.");
    s = act(s, { type: "resolve", number: 62, thread: "t1", resolved: true });
    expect(mergeBlockers(s, s.prs.find(p => p.number === 62)!)).not.toContain("1 blocking comment is not resolved.");
    s = act(s, { type: "jump", day: 7, now: 9 });
    expect(mergeBlockers(s, s.prs.find(p => p.number === 62)!).some(b => b.startsWith("Main changed src/config.js"))).toBe(true);
  });

  it("pulls main into a branch with a three way merge, and marks real conflicts", () => {
    const base = "a\nb\nc\nd\ne\n";
    expect(merge3(base, "A\nb\nc\nd\ne\n", "a\nb\nc\nd\nE\n").text).toBe("A\nb\nc\nd\nE\n");
    const clash = merge3(base, "a\nB1\nc\nd\ne\n", "a\nB2\nc\nd\ne\n");
    expect(clash.conflicts).toBe(1);
    expect(hasConflictMarkers(clash.text)).toBe(true);
    let s = act(initialState(1), { type: "jump", day: 3, now: 1 }, { type: "startBranch", name: "b", ticket: "BAL-152" });
    s = act(s, { type: "edit", path: "src/billing/checkout.js", content: s.repo.work["src/billing/checkout.js"].replace("// Starts a Premium payment.", "// Starts a Premium payment, in fils.") }, { type: "jump", day: 4, now: 2 }, { type: "syncMain" });
    expect(s.repo.work["src/billing/checkout.js"]).toContain("in fils.");
    expect(s.repo.work["src/billing/checkout.js"]).toContain("applyPromo");
    expect(s.repo.work["src/billing/promo.js"]).toBeDefined();
  });

  it("lets the intern take over Qais's draft and finish it as a helper", () => {
    let s = act(initialState(1), { type: "jump", day: 9, now: 1 }, { type: "checkoutPr", number: 70 });
    expect(s.repo.branch?.pr).toBe(70);
    expect(s.repo.work["src/apply/submit.js"]).toContain("createApplier");
    s = act(s, { type: "edit", path: "src/apply/submit.js", content: s.repo.work["src/apply/submit.js"].replace("sending = false;\n    return result;", "return result;") }, { type: "pushPr", number: 70 });
    const pr = s.prs.find(p => p.number === 70)!;
    expect(pr.helper).toBe("intern");
    expect(mergeBlockers(s, pr)).toContain("It's still a draft.");
  });

  it("ticks tasks off from the work itself", () => {
    let s = act(initialState(1), { type: "send", message: { id: "m", thread: "nsour", from: "intern", text: "Hi", at: 1, day: 1 }, coffee: "nsour" });
    const rule = (r: Parameters<typeof taskDone>[1]["rule"]) => taskDone(s, { id: "x", title: "", detail: "", minutes: 1, open: { name: "today" }, rule: r }, s.day);
    expect(rule({ kind: "coffee", min: 1 })).toBe(true);
    expect(rule({ kind: "asked", ticket: "BAL-152" })).toBe(false);
    s = act(s, { type: "send", message: { id: "m2", thread: "nsour", from: "intern", text: "times", at: 2, day: 2, request: { ticket: "BAL-152", need: "times", why: "check" } } });
    expect(rule({ kind: "asked", ticket: "BAL-152" })).toBe(true);
    expect(rule({ kind: "doc", doc: "design", state: "submitted" })).toBe(false);
    s = act(s, { type: "doc", doc: "design", patch: { submittedAt: 3 } });
    expect(rule({ kind: "doc", doc: "design", state: "submitted" })).toBe(true);
  });
});

describe("tech internship: written guidance", () => {
  it("recognises which planted issue in #57 a review comment is about", () => {
    expect(matchIssue({ path: "src/billing/promo.js", line: 12, body: "This can give half a fils, round it" })?.id).toBe("fils");
    expect(matchIssue({ path: "tests/promo.test.js", line: 2, body: "Should codes be uppercase and trimmed? \" uj15\" fails" })?.id).toBe("case");
    expect(matchIssue({ path: "src/billing/promo.js", line: 11, body: "expires is compared in UTC, not Amman" })?.id).toBe("expiry");
    expect(matchIssue({ path: "src/data/promos.js", line: 3, body: "Nice naming" })).toBeNull();
  });

  it("reviews like your mentor without AI: no test means changes, a clean fix gets approved", async () => {
    let s = act(initialState(1), { type: "startBranch", name: "b", ticket: "BAL-141" }, { type: "edit", path: "src/lib/money.js", content: "// changed\n" }, { type: "openPr", title: "t", body: "b" });
    const noTest = await reviewPr(s, s.prs.find(p => p.number === 62)!);
    expect(noTest.verdict).toBe("changes");
    expect(noTest.comments.some(c => c.kind === "blocking" && /formatJod is shared/.test(c.body))).toBe(true);
    s = act(initialState(1), { type: "startBranch", name: "b", ticket: "BAL-141" }, { type: "edit", path: "src/internships/format.js", content: "// fixed, null handled\n" }, { type: "edit", path: "tests/format.test.js", content: "// test\n" }, { type: "openPr", title: "t", body: "Tested in the preview" });
    const pr = s.prs.find(p => p.number === 62)!;
    s = act(s, { type: "ci", number: 62, run: pass(versionOf(pr.head)) });
    const ok = await reviewPr(s, s.prs.find(p => p.number === 62)!);
    expect(ok.verdict).toBe("approve");
    expect(ok.mode).toBe("guide");
  });

  it("matches requests to what each teammate actually has", () => {
    expect(guideMatches("nsour", "The times those three students applied", "to check what the badge said around midnight", "BAL-152", []).map(r => r.id)).toContain("r152-times");
    expect(guideMatches("swais", "How are deadlines stored, and what time zone do servers use?", "the badge is wrong after midnight", "BAL-152", []).map(r => r.id)).toEqual(["r152-clock"]);
    expect(guideMatches("nsour", "What's your favourite colour?", "", "", [])).toEqual([]);
  });

  it("comments on a thin design doc and agrees with a complete one", async () => {
    const thin = await designComments(initialState(1), { problem: "Search is bad", data: "", proposal: "Fix it", out: "", testing: "", rollout: "" });
    expect(thin.agree).toBe(false);
    const full = await designComments(initialState(1), {
      problem: "31 percent of Arabic searches return nothing", data: "Qais's log: برمجه 24 times, اداره اعمال 16, تسويق رقمى 12",
      proposal: "Search titleAr, companyAr and tags; normalise أ إ آ to ا, ة to ه, ى to ي, remove tashkeel and tatweel; match every word in any order",
      out: "Spelling mistakes and transliteration", testing: "One test per query from the zero result log, and the English tests stay green", rollout: "Behind a flag",
    });
    expect(full.agree).toBe(true);
  });
});

// ── help: the mentor's plans, Inspect, carried work
describe("tech internship: your mentor's plans", () => {
  for (const guide of GUIDES) {
    const start = START[guide.ticket];
    if (!start || !HIDDEN_TESTS[guide.ticket]) continue;
    it(`${guide.ticket}: following the plan gives a red test first, then green CI`, async () => {
      const files: Files = { ...start };
      let red = false;
      for (const step of guide.steps) {
        for (const show of step.show ?? []) {
          if (show.kind === "test") {
            const current = files[show.path] ?? show.create;
            expect(current, `${guide.ticket} ${step.id}: ${show.path} exists or is created`).toBeDefined();
            files[show.path] = addTest(current!, show.code).content;
          } else if (show.kind === "suggest") {
            expect(files[show.path], `${guide.ticket} ${step.id}: the suggestion starts from the real code`).toContain(show.from);
            files[show.path] = files[show.path].replace(show.from, show.to);
          }
        }
        if (step.check.kind === "red") {
          const run = await runSuite(files, visible(files));
          expect(run.loadErrors).toEqual([]);
          expect(failing(run).length, `${guide.ticket}: the plan's test fails before the fix`).toBeGreaterThan(0);
          red = true;
        }
      }
      expect(red).toBe(true);
      const after = await runSuite(withHidden(files, guide.ticket), [HIDDEN_TESTS[guide.ticket]!.path, ...visible(files)]);
      expect(after.loadErrors).toEqual([]);
      expect(failing(after)).toEqual([]);
    });
  }

  it("points every Ctrl+click the plans mention at a reference entry", () => {
    for (const name of ["replace", "URLSearchParams", "round", "Math", "includes", "split", "every", "filter", "expect", "toBe", "describe", "AbortController", "finally"]) expect(refFor(name), name).not.toBeNull();
    expect(new Set(REFERENCE.map(r => r.id)).size).toBe(REFERENCE.length);
  });

  it("ticks steps from the work, marks skipped ones, and fades over the two weeks", () => {
    let s = initialState(1);
    expect(focusTicket(s)).toBe("BAL-141");
    expect(guideMode(s, "BAL-141")).toBe("full");
    expect(guideProgress(s, "BAL-141").current).toBe(0);
    s = act(s, { type: "seen", keys: ["open:src/internships/format.js"] });
    const p = guideProgress(s, "BAL-141");
    expect(p.steps[0].skipped).toBe(true);
    expect(p.steps[1].done).toBe(true);
    expect(p.current).toBe(2);
    s = act(s, { type: "seen", keys: ["inspect:stipendLabel"] }, { type: "startBranch", name: "fix/stipend-label", ticket: "BAL-141" });
    expect(guideProgress(s, "BAL-141").steps.slice(0, 2).every(x => x.done)).toBe(true);
    expect(canShowFix(s, "BAL-141")).toBe(false);
    s = act(s, { type: "helpRun", ticket: "BAL-141", red: true, green: false, at: 1 }, { type: "helpRun", ticket: "BAL-141", red: false, green: false, at: 2 });
    expect(canShowFix(s, "BAL-141")).toBe(true);
    expect(guideProgress(s, "BAL-141").steps.find(x => x.step.id === "test")?.done).toBe(true);
    expect(guideMode(act(initialState(1), { type: "jump", day: 2, now: 1 }), "BAL-152")).toBe("line");
    expect(guideMode(act(initialState(1), { type: "jump", day: 6, now: 1 }), "BAL-170")).toBe("pill");
    expect(guideMode(act(s, { type: "help", ticket: "BAL-141", patch: { open: "pill" } }), "BAL-141")).toBe("pill");
  });
});

describe("tech internship: Inspect writes a test from what's on screen", () => {
  it("writes the exact call with a placeholder that fails, and imports what it needs", () => {
    const code = testCode({ id: "x", fn: "stipendLabel", file: "src/internships/format.js", call: "", args: [], result: "JOD 0.200 a month", test: { path: "tests/format.test.js", name: "shows the stipend for the app studio", expect: `expect(stipendLabel(${literal({ paid: true, stipend: 200000 })})).toBe`, placeholder: "CHANGE ME: what should a student see?", imports: [] } })!;
    expect(code).toContain('expect(stipendLabel({ paid: true, stipend: 200000 })).toBe("CHANGE ME: what should a student see?");');
    expect(code).toContain('// In the app today, this returned "JOD 0.200 a month".');
    const out = addTest(INITIAL_MAIN["tests/format.test.js"], code);
    expect(out.content.split("\n")[out.line - 1].trim()).toBe('it("shows the stipend for the app studio", () => {');
    expect(addTest(out.content, code).content).toBe(out.content);
    const imported = ensureImport(INITIAL_MAIN["tests/money.test.js"], "toFils", "../src/lib/money.js");
    expect(imported).toBe(INITIAL_MAIN["tests/money.test.js"]);
    expect(ensureImport(INITIAL_MAIN["tests/format.test.js"], "formatJod", "../src/lib/money.js")).toContain('import { formatJod } from "../src/lib/money.js";');
    expect(literal(new Date("2026-10-05T00:40:00+03:00"))).toBe('new Date("2026-10-05T00:40:00+03:00")');
    expect(findDef(INITIAL_MAIN["src/internships/format.js"], "stipendLabel")).toBe(5);
    expect(findDef(INITIAL_MAIN["src/lib/arabic.js"], "toWesternDigits")).toBeGreaterThan(0);
  });

  it("finds the failing test's line in the run", async () => {
    const files = { ...INITIAL_MAIN, "tests/format.test.js": addTest(INITIAL_MAIN["tests/format.test.js"], '  it("dinars", () => {\n    expect(stipendLabel({ paid: true, stipend: 200000 })).toBe("JOD 200 a month");\n  });').content };
    const run = await runSuite(files, ["tests/format.test.js"]);
    const fail = run.results.find(r => !r.ok) as Result & { where?: string };
    expect(fail.error).toContain('expected "JOD 0.200 a month" to be "JOD 200 a month"');
    expect(fail.where).toMatch(/format\.test\.js:\d+:\d+/);
  });
});

describe("tech internship: when work isn't finished", () => {
  const endDay = (s: State, day: number) => act(s, { type: "eod", day, entry: { fields: { did: "worked on it" }, at: day } }, { type: "advance", now: day + 1 });

  it("carries an unmerged ticket to the next morning, with your mentor's plan open and fixes unlocked", async () => {
    let s = act(initialState(1), { type: "startBranch", name: "fix/stipend-label", ticket: "BAL-141" }, { type: "helpRun", ticket: "BAL-141", red: true, green: false, at: 1 });
    expect(unfinishedAt(s, 1).map(u => u.name)).toEqual(["BAL-141"]);
    expect(stage(s, "BAL-141")).toBe("a failing test written, fix not done yet");
    const reply = await eodReply(s, 1, { unfinished: "Test is red, fix not done", did: "Watched the walkthrough", found: "The stipend is divided twice" });
    expect(reply.text).toContain("BAL-141");
    expect(reply.text).toContain("carries over");
    expect(reply.text).not.toMatch(/[–—]/);
    s = endDay(s, 1);
    expect(s.day).toBe(2);
    expect(carryOver(s).map(c => [c.task.id, c.status])).toEqual([["d1-bal141", "open"]]);
    expect(isCarried(s, "BAL-141")).toBe(true);
    expect(focusTicket(s)).toBe("BAL-141");
    expect(guideMode(s, "BAL-141")).toBe("full");
    expect(canShowFix(s, "BAL-141")).toBe(true);
  });

  it("closes a review that was overtaken by the merge, and never fails the intern", () => {
    let s = act(initialState(1), { type: "jump", day: 3, now: 1 });
    s = endDay(s, 3);
    expect(carryOver(s).find(c => c.task.id === "d3-review")?.status).toBe("missed");
  });

  it("lets Qais ship the incident fix if the intern's hasn't merged by the next morning", () => {
    let s = act(initialState(1), { type: "jump", day: 7, now: 1 });
    expect(s.repo.main["src/billing/promo.js"]).toContain("price * (1 - promo.percent / 100), code");
    s = endDay(s, 7);
    expect(s.repo.main["src/billing/promo.js"]).toContain("Math.round(price * (1 - promo.percent / 100))");
    expect(s.incident.fixedBy).toBe("swais");
    const swais = s.prs.find(p => p.ticket === "INC-7" && p.author === "swais")!;
    expect(swais.status).toBe("merged");
    expect(s.messages.find(m => m.id === "inc7-handoff")?.text).toContain(`#${swais.number}`);
    expect(carryOver(s).filter(c => c.day === 7).map(c => [c.task.id, c.status])).toEqual([["d7-fix", "handed"], ["d7-postmortem", "open"]]);
    expect(focusTicket(s)).not.toBe("INC-7");
  });

  it("keeps Qais's fix out when the intern already shipped one", () => {
    let s = act(initialState(1), { type: "jump", day: 7, now: 1 }, { type: "startBranch", name: "fix/promo-whole-fils", ticket: "INC-7" });
    s = act(s, { type: "edit", path: "src/billing/promo.js", content: s.repo.work["src/billing/promo.js"].replace("price * (1 - promo.percent / 100)", "Math.round(price * (1 - promo.percent / 100))") }, { type: "openPr", title: "Round to whole fils", body: "INC-7" });
    const pr = s.prs.find(p => p.ticket === "INC-7" && p.author === "intern")!;
    s = act(s, { type: "ci", number: pr.number, run: pass(versionOf(pr.head)) }, { type: "review", number: pr.number, event: { id: "r", author: "mentor", verdict: "approve", body: "", at: 2, mode: "guide", head: versionOf(pr.head) } }, { type: "merge", number: pr.number, at: 3 });
    s = endDay(s, 7);
    expect(s.prs.some(p => p.author === "swais" && p.ticket === "INC-7")).toBe(false);
    expect(s.messages.some(m => m.id === "inc7-handoff")).toBe(false);
  });

  it("delivers your mentor's check in only while no pull request is open", () => {
    let s = act(initialState(1), { type: "schedule", pending: [{ id: "c1", dueAt: 1, unlessPr: "BAL-141", message: { thread: "mentor", from: "mentor", text: "How's it going?" } }] });
    expect(act(s, { type: "deliver", ids: ["c1"], now: 2 }).messages.some(m => m.text === "How's it going?")).toBe(true);
    s = act(s, { type: "startBranch", name: "b", ticket: "BAL-141" }, { type: "edit", path: "README.md", content: "x" }, { type: "openPr", title: "t", body: "b" });
    expect(act(s, { type: "deliver", ids: ["c1"], now: 2 }).messages.some(m => m.text === "How's it going?")).toBe(false);
  });

  it("has a plan for every ticket with a branch or a review", () => {
    for (const t of TICKETS.filter(x => x.id !== "BAL-140")) expect(GUIDE_BY_TICKET[t.id], t.id).toBeDefined();
  });
});
