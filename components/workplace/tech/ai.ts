"use client";
import { PEOPLE, type PersonId } from "./content/people";
import { REQUESTABLES, TICKET_BY_ID, type TicketId } from "./content/tickets";
import { PR_BY_NUMBER, type PlantedIssue } from "./content/prs";
import { DAYS, DOC_SPECS } from "./content/program";
import { diffLines } from "./lib/diff";
import type { CiRun, Mode, PR, State, Thread, ThreadKind } from "./store";
import type { TestRun } from "./runtime/sandbox";
import { branchChanges, carryOver, isMine, plannedDay, stage, taskDone } from "./selectors";
import { GUIDE_BY_TICKET } from "./content/guides";
import { isLastDay, planFor } from "./days";

// Client calls to the local AI route, each with a written fallback so the internship works
// without AI. Fallback replies are labelled written guidance in the UI.

const ENDPOINT = "/api/dev/tech-internship";

async function post<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((out as { error?: string }).error ?? "AI unavailable");
  return out as T;
}

export async function aiAvailable(): Promise<boolean> {
  try { const r = await fetch(ENDPOINT, { cache: "no-store" }); return r.ok && (await r.json()).available === true; } catch { return false; }
}

// ── context builders
export function unifiedDiff(base: Record<string, string | null>, head: Record<string, string | null>) {
  return Object.keys(head).sort().map(path => {
    const lines = diffLines(base[path], head[path]);
    const body = lines.filter((l, i) => l.kind !== "same" || lines.slice(Math.max(0, i - 3), i + 4).some(x => x.kind !== "same"))
      .map(l => `${l.kind === "add" ? "+" : l.kind === "del" ? "-" : " "}${String(l.new ?? "").padStart(4)} | ${l.text}`).join("\n");
    return `--- ${path}${base[path] === null ? " (new file)" : head[path] === null ? " (deleted)" : ""}\n${body}`;
  }).join("\n\n");
}

export function testSummary(run: TestRun | CiRun | null | undefined) {
  if (!run) return "";
  const failed = run.results.filter(r => !r.ok);
  const lines = [`${run.results.length - failed.length} passed, ${failed.length} failed`];
  for (const f of failed.slice(0, 6)) lines.push(`FAIL ${f.file} > ${f.name}: ${(f.error ?? "").split("\n")[0]}`);
  for (const e of run.loadErrors.slice(0, 3)) lines.push(`LOAD ERROR ${e.file}: ${e.error.split("\n")[0]}`);
  if ("timedOut" in run && run.timedOut) lines.push(`Timed out while running: ${run.timedOut}`);
  return lines.join("\n");
}

const firstChangedLine = (pr: PR, path: string) => diffLines(pr.base[path], pr.head[path]).find(l => l.kind === "add")?.new ?? 1;

// ── The mentor in chat
function guideMentor(state: State, ticket: TicketId | null, message: string, lastRun: TestRun | null): string {
  const m = message.toLowerCase();
  const t = ticket ? TICKET_BY_ID[ticket] : null;
  const failed = lastRun?.results.filter(r => !r.ok) ?? [];
  if (/\b(branch|pull request|pr|merge|ci|review)\b/.test(m)) return "The loop is: start a branch from the ticket, change the code with a test, open a pull request, let CI run, answer my review, and merge when it's approved and green. Small pull requests get better reviews, so keep it to this ticket.";
  if (/\b(vitest|expect|assert)\b|how do i (write|add) a test|write a test/.test(m)) return "Copy the shape of an existing test in tests/: an it() with the exact case from the ticket, then expect(actual).toBe(expected). Run it before you fix anything and make sure it fails for the reason you expect. A test that passes on broken code proves nothing.";
  if (failed.length && /fail|red|error|why|broken|not pass/.test(m)) return `Your last run has ${failed.length} failing. Start with "${failed[0].name}": read the expected and received values in its message and ask why your code returns what it does. Add a console.log of the input and output if it helps; it shows up under the test results.`;
  if (!t) return "Pick up a ticket from Tickets first, then show me what you tried and what happened. I can see your changes and your last test run.";
  const changes = state.repo.branch?.ticket === t.id ? branchChanges(state).length : 0;
  const step = !state.notes.some(n => n.ticket === t.id) && !changes ? 0 : !changes ? 1 : !lastRun ? 2 : 3;
  return t.hints[Math.min(step, t.hints.length - 1)];
}

export async function mentorReply(args: { state: State; ticket: TicketId | null; message: string; history: { role: "intern" | "mentor"; text: string }[]; context: Record<string, string>; lastRun: TestRun | null }): Promise<{ text: string; mode: Mode }> {
  if (args.state.ai) {
    try {
      const out = await post<{ text: string }>({ kind: "mentor", ticket: args.ticket, message: args.message, history: args.history.slice(-14), context: args.context });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  return { text: guideMentor(args.state, args.ticket, args.message, args.lastRun), mode: "guide" };
}

// ── The mentor reviews the intern's pull request
export type ReviewOut = { verdict: "approve" | "changes" | "comment"; summary: string; comments: { path: string; line: number; kind: ThreadKind; body: string }[]; mode: Mode };

function guideReview(pr: PR): ReviewOut {
  const ticket = pr.ticket ? TICKET_BY_ID[pr.ticket] : null;
  const comments: ReviewOut["comments"] = [];
  const paths = Object.keys(pr.head);
  const src = paths.filter(p => p.startsWith("src/"));
  const tests = paths.filter(p => /^tests\//.test(p));
  const ci = pr.ci;
  const failing = ci?.results.filter(r => !r.ok) ?? [];
  const added = (path: string) => diffLines(pr.base[path], pr.head[path]).filter(l => l.kind === "add").map(l => l.text).join("\n");
  if (ci?.status === "failed" && src[0]) comments.push({ path: src[0], line: firstChangedLine(pr, src[0]), kind: "blocking", body: `CI is red: ${failing.slice(0, 3).map(f => `"${f.name.split(" > ").pop()}"`).join(", ")}${ci.loadErrors.length ? ` and ${ci.loadErrors.length} test file that did not load` : ""}. Read the first failure's expected and received values before changing more code.` });
  const general: string[] = [];
  for (const rule of ticket?.rules ?? []) {
    if (!(rule.path in pr.head)) {
      if (rule.missing && rule.kind === "blocking") general.push(rule.comment);
      continue;
    }
    const content = pr.head[rule.path] ?? "";
    const hit = rule.touched ? true : rule.added ? new RegExp(rule.added).test(added(rule.path)) : rule.missing ? !new RegExp(rule.missing).test(content) : false;
    if (hit) comments.push({ path: rule.path, line: firstChangedLine(pr, rule.path), kind: rule.kind, body: rule.comment });
  }
  if (ticket && ticket.kind !== "feature" && src.length && !tests.length) comments.push({ path: src[0], line: firstChangedLine(pr, src[0]), kind: "blocking", body: "There's no test with this fix. Add one that uses the reported case and fails without your change; otherwise nothing stops this coming back." });
  for (const p of src) {
    const a = added(p);
    if (/console\.log/.test(a)) comments.push({ path: p, line: diffLines(pr.base[p], pr.head[p]).find(l => l.kind === "add" && /console\.log/.test(l.text))?.new ?? 1, kind: "nit", body: "Leftover console.log; remove it before merging." });
    if (/TODO|FIXME/.test(a)) comments.push({ path: p, line: diffLines(pr.base[p], pr.head[p]).find(l => l.kind === "add" && /TODO|FIXME/.test(l.text))?.new ?? 1, kind: "question", body: "Is this TODO for this pull request or a follow up? If it's a follow up, put it on a ticket so it doesn't get lost." });
  }
  const blocking = comments.some(c => c.kind === "blocking") || general.length > 0;
  const describedTesting = /test|tested|preview|reproduc|checked/i.test(pr.body);
  if (!blocking && tests[0]) comments.push({ path: tests[0], line: firstChangedLine(pr, tests[0]), kind: "praise", body: "Good test: it uses the reported case, so it will catch this if it ever comes back." });
  const verdict = blocking || ci?.status === "failed" ? "changes" : "approve";
  const summary = verdict === "approve"
    ? `This does what ${ticket?.id ?? "the ticket"} needs and CI is green.${describedTesting ? "" : " Next time, say in the description how you tested it, including what you checked in the preview."} Approved; merge when you're ready.`
    : `Not yet. ${general.length ? `${general.join(" ")} ` : ""}${comments.some(c => c.kind === "blocking") ? "See the blocking comments on the code. " : ""}Push your changes and I'll look again.`;
  return { verdict, summary, comments: comments.slice(0, 6), mode: "guide" };
}

export async function reviewPr(state: State, pr: PR): Promise<ReviewOut> {
  if (state.ai) {
    try {
      const prior = pr.threads.filter(t => !t.draft).map(t => `${t.path} line ${t.line} (${t.kind}${t.resolved ? ", resolved" : ""}): ${t.body}${t.replies.map(r => `\n  ${r.author}: ${r.body}`).join("")}`).join("\n");
      const files = Object.entries(pr.head).filter(([, c]) => c !== null).map(([path, c]) => `--- ${path}\n${(c ?? "").split("\n").map((l, i) => `${String(i + 1).padStart(4)} | ${l}`).join("\n")}`).join("\n\n").slice(0, 16_000);
      const out = await post<{ verdict: ReviewOut["verdict"]; summary: string; comments: ReviewOut["comments"] }>({ kind: "review", ticket: pr.ticket, pr: { number: pr.number, title: pr.title, body: pr.body }, diff: unifiedDiff(pr.base, pr.head).slice(0, 24_000), files, ci: testSummary(pr.ci), threads: prior });
      const valid = out.comments.filter(c => c.path in pr.head && pr.head[c.path] !== null && c.line <= (pr.head[c.path] ?? "").split("\n").length);
      return { verdict: out.verdict, summary: out.summary, comments: valid, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  return guideReview(pr);
}

// Lowercase only the first letter, so names and acronyms (UTC, UJ15, Arabic) survive mid sentence.
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// ── the intern reviews #57: Qais answers, the mentor gives feedback
export function matchIssue(thread: Pick<Thread, "path" | "line" | "body">): PlantedIssue | null {
  const issues = PR_BY_NUMBER[57].planted ?? [];
  const text = thread.body.toLowerCase();
  const scored = issues.map(i => {
    const near = i.path === thread.path && thread.line >= i.lines[0] - 2 && thread.line <= i.lines[1] + 2;
    const words = i.keywords.filter(k => text.includes(k)).length;
    return { i, score: (near ? 2 : 0) + Math.min(words, 3) };
  }).filter(x => x.score >= 2).sort((a, b) => b.score - a.score);
  return scored[0]?.i ?? null;
}

export async function swaisReplies(state: State, threads: Thread[], verdict: string, summary: string): Promise<{ replies: { id: string; text: string }[]; mode: Mode }> {
  if (state.ai) {
    try {
      const out = await post<{ replies: { id: string; text: string }[] }>({ kind: "swais", verdict, summary, threads: threads.map(t => ({ id: t.id, path: t.path, line: t.line, kind: t.kind, body: t.body })) });
      if (out.replies.length) return { replies: out.replies, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const used = new Set<string>();
  return {
    mode: "guide",
    replies: threads.map(t => {
      const issue = matchIssue(t);
      if (issue && !used.has(issue.id)) { used.add(issue.id); return { id: t.id, text: issue.reply }; }
      if (issue) return { id: t.id, text: "Same as above, I think." };
      return { id: t.id, text: t.kind === "nit" ? "Fair, I'll tidy that." : "Thanks, I'll have a look. Not sure I'd change it for this pull request though." };
    }),
  };
}

export async function reviewFeedback(state: State, threads: Thread[], verdict: string, summary: string): Promise<{ text: string; mode: Mode }> {
  if (state.ai) {
    try {
      const out = await post<{ text: string }>({ kind: "reviewFeedback", verdict, summary, threads: threads.map(t => ({ path: t.path, line: t.line, kind: t.kind, body: t.body })) });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const issues = PR_BY_NUMBER[57].planted ?? [];
  const caught = new Map<string, Thread>();
  for (const t of threads) { const i = matchIssue(t); if (i && !caught.has(i.id)) caught.set(i.id, t); }
  const fils = issues.find(i => i.id === "fils")!;
  const parts: string[] = [];
  if (caught.has("fils")) parts.push(`You caught the one that matters most: ${lower(fils.title)}. That's exactly the kind of bug that passes every test and fails in production.${caught.get("fils")!.kind !== "blocking" ? " It deserved to be marked blocking, though, not left as a softer comment." : ""}`);
  else parts.push("The one I'd have flagged first: line 12 of promo.js can produce half a fils (UJ15 on 4990 is 4241.5), and the provider only takes whole fils. A habit that helps: for any money or date code, try two or three real inputs in your head or in a quick test, not just the one in the author's test.");
  const others = issues.filter(i => i.id !== "fils" && caught.has(i.id));
  if (others.length) parts.push(`Also good: ${others.map(i => lower(i.title)).join("; ")}.`);
  const missed = issues.filter(i => i.id !== "fils" && !caught.has(i.id));
  if (missed.length) parts.push(`You could also have mentioned: ${missed.map(i => lower(i.title)).join("; ")}.`);
  const blockingCount = threads.filter(t => t.kind === "blocking").length;
  parts.push(verdict === "approve" && blockingCount ? "One more thing: you approved while leaving a blocking comment. Request changes instead, so the merge waits for the fix." : verdict === "approve" && !caught.has("fils") ? "Next time, approve only once you'd be happy being on call for it tonight." : "Good call on the verdict, and your comments say what could go wrong, which is the useful part.");
  return { text: parts.join(" "), mode: "guide" };
}

// ── replies in PR threads
export async function threadReply(state: State, pr: PR, thread: Thread, author: "mentor" | "swais", code: string): Promise<{ text: string; mode: Mode }> {
  if (state.ai) {
    try {
      const out = await post<{ text: string }>({ kind: "thread", author, pr: pr.number, thread: { path: thread.path, line: thread.line, body: thread.body, replies: thread.replies.map(r => ({ author: r.author, body: r.body })) }, code });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const last = [...thread.replies].reverse().find(r => r.author === "intern")?.body.toLowerCase() ?? "";
  if (author === "swais") {
    const issue = matchIssue(thread);
    if (issue?.id === "fils" && /4241|half|whole|round|\.5/.test(last)) return { text: "Hmm, OK, I see it with the 4241.5 example. Can I do the rounding as a follow up? Your manager wants this merged today and the flag is off until Monday anyway.", mode: "guide" };
    return { text: "Thanks, that makes sense.", mode: "guide" };
  }
  if (/disagree|don't think|dont think|because|instead|on purpose/.test(last)) return { text: "Fair enough, that's a reasonable call, and you explained it. Resolve the thread if you're happy with it.", mode: "guide" };
  if (/fixed|changed|pushed|added|done|updated/.test(last)) return { text: "Thanks. I'll check it against the new push; resolve the thread once CI is green.", mode: "guide" };
  return { text: "Good question. Look at the line again with the reported case in mind; if you still think it's fine, say why and resolve it.", mode: "guide" };
}

// ── teammates answer messages and requests
// Whole words only, so "store" does not match inside "stored".
function scoreRequestable(r: (typeof REQUESTABLES)[number], text: string) {
  return r.keywords.filter(k => new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`, "i").test(text)).length;
}

export function guideMatches(person: PersonId, need: string, why: string, ticket: TicketId | "", received: string[]) {
  const text = `${need} ${why}`.toLowerCase();
  const scored = REQUESTABLES.filter(r => r.from === person && !received.includes(r.id)).map(r => ({ r, s: scoreRequestable(r, text) + (r.ticket === ticket ? 1 : 0) })).filter(x => x.s >= 2);
  const forTicket = ticket ? scored.filter(x => x.r.ticket === ticket) : [];
  return (forTicket.length ? forTicket : scored).sort((a, b) => b.s - a.s).slice(0, 2).map(x => x.r);
}

export async function personReply(args: { state: State; person: PersonId; need: string; why: string; message: string; ticket: TicketId | ""; history: string }): Promise<{ text: string; matches: string[]; mode: Mode }> {
  const { state, person, need, why, message, ticket } = args;
  if (state.ai) {
    try {
      const out = await post<{ text: string; matches: string[] }>({ kind: "reply", person, need, why, message, history: args.history });
      if (out.text) return { text: out.text, matches: out.matches.filter(id => !state.received.includes(id)), mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const p = PEOPLE[person];
  if (!need) {
    const first = !state.messages.some(m => m.thread === person && m.from === "intern" && m.text !== message);
    if (first) return { text: `${p.hello.split(". ").slice(0, 1).join(". ")}. I own ${p.owns.charAt(0).toLowerCase()}${p.owns.slice(1)} If you need something from me for a ticket, tell me what and what it's for.`, matches: [], mode: "guide" };
    return { text: "Thanks! If you need something specific from me, say what it is and what it's for, and I'll see what I have.", matches: [], mode: "guide" };
  }
  const matches = guideMatches(person, need, why, ticket, state.received);
  if (matches.length) return { text: matches[0].reply, matches: matches.map(r => r.id), mode: "guide" };
  const elsewhere = (Object.keys(PEOPLE) as PersonId[]).filter(o => o !== person).map(o => ({ o, m: guideMatches(o, need, why, ticket, state.received) })).find(x => x.m.length);
  if (elsewhere) return { text: `I don't have that, sorry. ${PEOPLE[elsewhere.o].name.split(" ")[0]} does: ask them, and say what it's for.`, matches: [], mode: "guide" };
  return { text: why.trim().length < 12 ? "Happy to help. What's it for? If I know the decision you're making, I can find the right thing." : "I don't think I have anything like that. If it exists, Qais would know.", matches: [], mode: "guide" };
}

// ── design doc comments
export async function designComments(state: State, fields: Record<string, string>): Promise<{ text: string; agree: boolean; mode: Mode }> {
  if (state.ai) {
    try {
      const out = await post<{ comments: string; agree: boolean }>({ kind: "doc", fields });
      if (out.comments) return { text: out.comments, agree: out.agree, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const all = Object.values(fields).join("\n").toLowerCase();
  const checks = [
    { ok: /\d|برمج|اداره|امن|zero|searches|search log/.test(fields.data?.toLowerCase() ?? ""), miss: "The data section doesn't use Qais's numbers yet. Which real searches fail, and what do they have in common?" },
    { ok: /titlear|arabic title|companyar|tags/.test(all), miss: "Which fields will search look at? Today it only reads the English title and company; the Arabic title, the Arabic company name and the tags are ignored." },
    { ok: /hamza|أ|إ|آ|alef/.test(all), miss: "Say how you'll handle alef with hamza and madda (أ إ آ)." },
    { ok: /ة|taa|marbuta/.test(all) && /ى|maqsura/.test(all), miss: "Say how you'll treat ة and ه, and ى and ي, at the end of words." },
    { ok: /tashkeel|harakat|diacritic|tatweel|ـ/.test(all), miss: "What about tashkeel and tatweel? Suhail's notes say some keyboards add them." },
    { ok: /word|token|order/.test(all), miss: "How will multiword searches work, like بيانات تحليل in a different order?" },
    { ok: (fields.testing ?? "").trim().length > 40, miss: "The test plan needs real cases from the data, plus a check that English search doesn't change." },
    { ok: (fields.out ?? "").trim().length > 15, miss: "Write down what's out of scope (spelling mistakes, transliteration) so nobody expects it." },
  ];
  const missing = checks.filter(c => !c.ok);
  const agree = missing.length <= 2;
  const text = missing.length
    ? `Good start. A few gaps before you build: ${missing.slice(0, 4).map(c => c.miss).join(" ")} ${agree ? "None of these block you; fold them in and go ahead." : "Fill these in and send it back; it's a short doc, so this won't take long."}`
    : "This is a solid doc: it starts from real searches, covers the letters students actually type, keeps English unchanged and says what's out of scope. Build it.";
  return { text, agree, mode: "guide" };
}

// ── postmortem draft
export async function postmortemDraft(state: State, timeline: string): Promise<{ fields: Record<string, string>; mode: Mode }> {
  const notes = state.notes.filter(n => n.ticket === "INC-7");
  const notesText = notes.map(n => `${n.source}: ${n.quote}${n.note ? ` (${n.note})` : ""}`).join("\n");
  const chat = (state.chats["INC-7"] ?? []).map(m => `${m.role}: ${m.text}`).join("\n");
  const pr57 = state.prs.find(p => p.number === 57);
  const review = pr57?.threads.filter(t => t.author === "intern").map(t => `${t.path} line ${t.line} (${t.kind}): ${t.body}`).join("\n") ?? "";
  if (state.ai) {
    try {
      const out = await post<{ fields: Record<string, string> }>({ kind: "postmortem", notes: notesText, chat, timeline, review });
      if (out.fields?.summary) return { fields: out.fields, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const flagged = pr57?.threads.some(t => t.author === "intern" && matchIssue(t)?.id === "fils");
  const fix = state.prs.find(p => p.ticket === "INC-7" && p.status === "merged");
  return {
    mode: "guide",
    fields: {
      summary: "Students using the UJ15 promo code could not pay for Premium on Monday morning. The discount produced half a fils, and the payment provider only accepts whole fils.",
      impact: "Every Premium checkout with UJ15, monthly and semester, failed from 09:01 until the fix went out. 41 students wrote to support. PSUT20, YU10 and checkouts without a code were not affected.",
      timeline: timeline,
      cause: "applyPromo() calculated price * (1 - percent / 100). For UJ15 that gives 4241.5 fils on the monthly plan and 16991.5 on the semester plan. The code shipped in #57 on Wednesday behind a flag, and ran for the first time when #66 turned the flag on at 08:55. The only test used PSUT20, which happens to give a whole number, and another test checked the displayed price, which rounds.",
      detection: `The pager fired at 09:07 on the checkout error rate.${notesText ? ` Investigation notes:\n${notesText}` : ""}`,
      went: "Logs named the exact amount the provider refused, which pointed straight at the discount maths. The flag meant no other part of checkout changed.",
      better: flagged ? "The money problem was raised in review on #57, but the comment wasn't resolved before merging. Tests checked the displayed price rather than the charged amount, and only one code was tested." : "Tests checked the displayed price rather than the charged amount, and only one of three codes was tested. Nothing in review looked at amounts that aren't whole.",
      actions: `Round discounts to whole fils with a tested rule (done${fix ? ` in #${fix.number}` : ""}). Test every partner code against every plan in CI. Treat unresolved blocking review comments as merge blockers. Before turning on a payment flag, run one real checkout per code in staging.`,
    },
  };
}

// ── unfinished work and help, for the manager and the record
export type Unfinished = { name: string; ticket?: TicketId; late: number };
const KEY_RULES = new Set(["merged", "doc", "reviewed"]);
const docName = (doc: string) => (doc === "design" ? "the design doc" : doc === "postmortem" ? "the postmortem" : doc === "release" ? "the release notes" : "your demo");

export function unfinishedAt(state: State, day: number): Unfinished[] {
  const out: Unfinished[] = [];
  const add = (rule: (typeof DAYS)[number]["tasks"][number]["rule"]) => {
    if (rule.kind === "merged") out.push({ name: rule.ticket, ticket: rule.ticket, late: Math.max(0, day - plannedDay(rule.ticket)) });
    else if (rule.kind === "doc") out.push({ name: docName(rule.doc), late: 0 });
    else if (rule.kind === "reviewed") out.push({ name: `your review of #${rule.pr}`, late: 0 });
  };
  for (const c of carryOver(state)) if (c.status === "open") add(c.task.rule);
  for (const t of planFor(state, day).tasks) if (KEY_RULES.has(t.rule.kind) && !taskDone(state, t, day)) add(t.rule);
  return out;
}

export function helpText(state: State) {
  return (Object.entries(state.help) as [TicketId, NonNullable<State["help"][TicketId]>][])
    .filter(([, h]) => h.hints.length || h.shown.length)
    .map(([id, h]) => {
      const steps = GUIDE_BY_TICKET[id]?.steps ?? [];
      const title = (step: string) => steps.find(x => x.id === step)?.title.toLowerCase() ?? step;
      return `${id}: opened ${h.hints.length} hint${h.hints.length === 1 ? "" : "s"}${h.shown.length ? `; your mentor showed: ${h.shown.map(title).join(", ")}` : ""}`;
    }).join("; ");
}

export function lateText(state: State) {
  const merged = state.prs.filter(p => isMine(p) && p.status === "merged" && p.ticket && p.mergedDay && p.mergedDay > plannedDay(p.ticket)).map(p => `${p.ticket} planned for day ${plannedDay(p.ticket!)}, merged day ${p.mergedDay}`);
  const open = carryOver(state).filter(c => c.status !== "missed" && c.task.rule.kind === "merged").map(c => {
    const t = (c.task.rule as { ticket: TicketId }).ticket;
    return c.status === "handed" ? `${t} fix shipped by Qais after the morning` : `${t} planned for day ${c.day}, still open (${stage(state, t)})`;
  });
  const missed = carryOver(state).filter(c => c.status === "missed").map(c => c.task.title);
  return [...merged, ...open, ...missed.map(m => `${m}: missed`)].join("; ");
}

// ── The manager
export function recordText(state: State) {
  const mine = state.prs.filter(isMine);
  const lines = [
    `Pull requests: ${mine.map(p => `#${p.number} "${p.title}" (${p.status}${p.ticket ? `, ${p.ticket}` : ""}, ${p.reviews.filter(r => r.author !== "intern").length} reviews, CI ${p.ci?.status ?? "not run"})`).join("; ") || "none"}`,
    `Review of #57: ${state.prs.find(p => p.number === 57)?.reviews.filter(r => r.author === "intern").map(r => `${r.verdict}: ${r.body}`).join(" | ") || "not done"}; comments: ${state.prs.find(p => p.number === 57)?.threads.filter(t => t.author === "intern").map(t => `${t.kind}: ${t.body}`).join(" | ") || "none"}`,
    `Requests sent to teammates: ${state.messages.filter(m => m.from === "intern" && m.request).length}; teammates met: ${state.coffee.join(", ") || "none"}`,
    `Notes pinned: ${state.notes.length}; test runs: ${state.runs}`,
    `Late or carried over: ${lateText(state) || "nothing"}`,
    `Help from the mentor's written plans: ${helpText(state) || "none used"}`,
    `Docs: ${Object.entries(state.docs).map(([k, d]) => `${k}${d?.signedAt ? " signed" : d?.approvedAt ? " agreed" : d?.submittedAt ? " submitted" : " draft"}`).join(", ") || "none"}`,
    `Standups: ${Object.entries(state.eod).map(([d, e]) => `day ${d}: ${Object.values(e.fields).join(" / ").slice(0, 300)}`).join(" || ")}`,
  ];
  return lines.join("\n");
}

export async function eodReply(state: State, day: number, fields: Record<string, string>): Promise<{ text: string; mode: Mode }> {
  if (state.ai) {
    try {
      const open = unfinishedAt(state, day).map(u => `${u.name}${u.ticket ? ` (${stage(state, u.ticket)}${u.late ? `, ${u.late} day${u.late > 1 ? "s" : ""} late` : ""})` : ""}`).join("; ");
      const out = await post<{ text: string }>({ kind: isLastDay(state, day) ? "final" : "eod", day, fields: Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n"), record: recordText(state), unfinished: open });
      if (out.text) return { text: out.text, mode: "ai" };
    } catch { /* written guidance below */ }
  }
  const plan = planFor(state, day);
  const merged = state.prs.filter(p => isMine(p) && p.status === "merged" && p.mergedDay === day);
  const need = fields.blocked || fields.need || "";
  if (isLastDay(state, day)) {
    const all = state.prs.filter(p => isMine(p) && p.status === "merged");
    return { mode: "guide", text: `Thank you for these two weeks. You merged ${all.length} pull request${all.length === 1 ? "" : "s"}${all.length ? `, from ${lower(all[0].title)} to ${lower(all[all.length - 1].title)}` : ""}, reviewed Qais's promo codes, and were first on an incident. What I'll remember is how you worked: reproducing before fixing, asking people for what they had, and answering review comments. Two things for the next six months: write the pull request description before you start coding, so the reviewer sees your plan, and when something looks wrong in someone else's code, push until it's resolved, even if they're more senior. If you ever want to do this for real, talk to me.` };
  }
  const open = unfinishedAt(state, day);
  const first = open[0];
  let carry = "";
  if (first?.ticket) {
    const where = stage(state, first.ticket);
    carry = first.late >= 1
      ? `${first.ticket} is still open (${where}), ${first.late + 1} days after it was planned. Tomorrow, let your mentor show you the steps you're stuck on: merged with help is better than stuck alone. Then we'll pick the rest of the day up from there. `
      : `Thanks for being straight about ${first.ticket}. Where it stands: ${where}. ${day === 1 ? "First tickets nearly always take longer than the plan says, so don't worry about it. " : ""}It carries over: tomorrow, finish it with your mentor before anything new${day < 10 ? `, then ${lower(DAYS[day].title)}` : ""}. `;
  } else if (first) carry = `${first.name.charAt(0).toUpperCase()}${first.name.slice(1)} carries over to tomorrow morning; finish it before anything new. `;
  return {
    mode: "guide",
    text: `${merged.length ? `Good to see ${merged.map(p => `#${p.number}`).join(" and ")} merged today. ` : carry ? "" : "Thanks for the update. "}${carry}${need.trim() ? `On "${need.trim().slice(0, 80)}": write down what you tried and ask the person who owns it tomorrow morning; don't sit on it. ` : ""}${day < 10 && !carry ? `Tomorrow: ${lower(DAYS[day].title)}. Read the brief first thing.` : ""}${plan.oneOnOne ? " For next week, pick one habit to practise on purpose, for example writing the failing test before touching the code." : ""}`.trim(),
  };
}

export const DOC_TITLES = Object.fromEntries(Object.entries(DOC_SPECS).map(([k, v]) => [k, v.title]));
