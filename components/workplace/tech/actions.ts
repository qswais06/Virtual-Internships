"use client";
import { TICKET_BY_ID, type TicketId } from "./content/tickets";
import { COFFEE, PEOPLE, type PersonId } from "./content/people";
import { newId, type Action, type Pending, type State, type Thread } from "./store";
import { carryOver, ciFiles, headVersion, isMine, mergeBlockers, plannedDay, simNow } from "./selectors";
import { designComments, eodReply, mentorReply, personReply, postmortemDraft, reviewFeedback, reviewPr, threadReply, swaisReplies } from "./ai";
import { testFiles, type Sandbox, type TestRun } from "./runtime/sandbox";
import { clockLabel } from "./content/logs";

// The team's side of the workflow: CI, reviews, replies and merges. Used by the workspace
// and by the narrated walkthroughs, which pass a sandbox store and no delays.

export type Ctx = { getState: () => State; dispatch: (a: Action) => void; sandbox: Sandbox | null; demo?: boolean; toast?: (t: string) => void };

const later = (ctx: Ctx, ms: number) => (ctx.demo ? Date.now() : Date.now() + ms);
const jitter = (min: number, max: number) => min + Math.random() * (max - min);

export function startBranch(ctx: Ctx, ticket: TicketId) {
  const t = TICKET_BY_ID[ticket];
  ctx.dispatch({ type: "startBranch", name: t.branch || `work/${ticket.toLowerCase()}`, ticket });
  // A mentor notices when someone has been quiet on a ticket for a while. Forty minutes after
  // the branch starts, the mentor checks in, unless a pull request is already open by then.
  if (ctx.demo || ctx.getState().pending.some(p => p.unlessPr === ticket)) return;
  ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: Date.now() + 40 * 60_000, unlessPr: ticket, message: { thread: "mentor", from: "mentor", text: `How's ${ticket} going? If you're stuck on a step, open its hint in my plan above the editor, or tell me what you tried and what happened. Ten minutes stuck is normal; an hour stuck on your own isn't.` } }] });
}

// The next morning. Anything that carried over comes first, and the mentor says so.
export function startDay(ctx: Ctx) {
  const before = ctx.getState().day;
  ctx.dispatch({ type: "advance", now: Date.now() });
  const state = ctx.getState();
  if (state.day === before) return;
  const open = carryOver(state).filter(c => c.status === "open");
  const ticket = open.map(c => (c.task.rule.kind === "merged" ? c.task.rule.ticket : null)).find((t): t is TicketId => Boolean(t));
  const doc = open.map(c => (c.task.rule.kind === "doc" ? c.task.rule.doc : null)).find(Boolean);
  let text = "";
  if (ticket) {
    const late = state.day - plannedDay(ticket);
    text = late >= 2
      ? `Morning. ${ticket} has been open for ${late} days now, so let's get it over the line together before anything new. Open Code: my plan is above the editor, with what you've already done ticked off. From today I'll show you any step you're stuck on, the fix included. Merged with help beats stuck alone.`
      : `Morning! ${ticket} is still open from yesterday, so let's finish it before anything new. Open Code: my plan for it is above the editor, with what you already did ticked off. Use the hints, and if a step still doesn't make sense, I'll show you.`;
  } else if (doc) {
    text = doc === "postmortem"
      ? "Morning. The INC-7 postmortem is still open from yesterday. Can we finish it this morning? Open INC-7 on the Board, then Postmortem: I'll draft it from your notes if you haven't already, then you make it true and sign it."
      : "Morning. Your design doc for BAL-160 isn't settled yet. Let's finish it first: it's short, and the code is easier once we agree on paper.";
  }
  if (text) ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: Date.now() + 2500, message: { thread: "mentor", from: "mentor", text } }] });
}

export async function runCi(ctx: Ctx, number: number) {
  const state = ctx.getState();
  const pr = state.prs.find(p => p.number === number);
  if (!pr || !ctx.sandbox) return;
  const head = headVersion(pr);
  const { files, suites } = ciFiles(state, pr);
  ctx.dispatch({ type: "ci", number, run: { status: "running", results: [], loadErrors: [], head, at: Date.now(), suites } });
  const run = await ctx.sandbox.test(files, [...new Set([...testFiles(files)])]);
  const now = ctx.getState().prs.find(p => p.number === number);
  if (!now || headVersion(now) !== head) return;
  const ok = !run.timedOut && !run.loadErrors.length && run.results.length > 0 && run.results.every(r => r.ok);
  ctx.dispatch({ type: "ci", number, run: { status: ok ? "passed" : "failed", results: run.results, loadErrors: run.loadErrors, head, at: Date.now(), suites, timedOut: run.timedOut } });
}

export async function requestReview(ctx: Ctx, number: number) {
  const state = ctx.getState();
  const pr = state.prs.find(p => p.number === number);
  if (!pr) return;
  const out = await reviewPr(state, pr);
  const at = Date.now(), head = headVersion(pr);
  const threads: Action[] = out.comments.map(c => ({ type: "thread", number, thread: { id: newId("t"), path: c.path, line: c.line, author: "mentor", kind: c.kind, body: c.body, at, replies: [], quote: (pr.head[c.path] ?? "").split("\n")[c.line - 1] } }));
  const verdict = out.verdict === "approve" ? "approved it" : out.verdict === "changes" ? "asked for changes" : "left some questions";
  const pending: Pending = {
    id: newId("p"), dueAt: later(ctx, jitter(4000, 9000)),
    actions: [...threads, { type: "review", number, event: { id: newId("rv"), author: "mentor", verdict: out.verdict, body: out.summary, at, mode: out.mode, head } }],
    message: { thread: "mentor", from: "mentor", text: `I reviewed #${number} and ${verdict}. Details are on the pull request.` },
  };
  ctx.dispatch({ type: "schedule", pending: [pending] });
}

// After a push: CI first, then the mentor looks again if the code changed since his last review.
export async function afterPush(ctx: Ctx, number: number) {
  await runCi(ctx, number);
  const pr = ctx.getState().prs.find(p => p.number === number);
  if (!pr || !isMine(pr)) return;
  const last = [...pr.reviews].reverse().find(r => r.author === "mentor");
  if (!last || last.head !== headVersion(pr)) await requestReview(ctx, number);
}

export async function openPullRequest(ctx: Ctx, title: string, body: string) {
  ctx.dispatch({ type: "openPr", title, body });
  const number = ctx.getState().repo.branch?.pr;
  if (number) await afterPush(ctx, number);
  return number;
}

export async function push(ctx: Ctx, number: number) {
  ctx.dispatch({ type: "pushPr", number });
  await afterPush(ctx, number);
}

export function merge(ctx: Ctx, number: number) {
  const state = ctx.getState();
  const pr = state.prs.find(p => p.number === number);
  if (!pr || mergeBlockers(state, pr).length) return false;
  const incidentAt = pr.ticket === "INC-7" ? simNow(state, Date.now()) : null;
  ctx.dispatch({ type: "merge", number, at: Date.now(), when: incidentAt !== null ? `Mon 12 Oct, ${clockLabel(incidentAt, false)}` : undefined });
  if (incidentAt !== null) {
    const at = incidentAt;
    ctx.dispatch({ type: "incident", patch: { fixedAt: at, fixPr: number, fixedBy: "intern" } });
    ctx.dispatch({ type: "schedule", pending: [
      { id: newId("p"), dueAt: later(ctx, 9000), message: { thread: "swais", from: "swais", text: `Out of my meeting. Errors are back to zero since your fix went out at ${clockLabel(at, false)}. Thank you for taking this. Can you and your mentor get the postmortem done today?` } },
      { id: newId("p"), dueAt: later(ctx, 14000), message: { thread: "mentor", from: "mentor", text: "Nice work this morning. I can draft the postmortem from your incident notes and our chat: open INC-7 on the Board, then Postmortem, and press Draft with your mentor. Then make it true and sign it." } },
    ] });
  }
  if (pr.number === 70) ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: later(ctx, 12000), message: { thread: "nsour", from: "nsour", text: "Just told the telecom provider it's fixed before their demo. Thank you!" } }] });
  return true;
}

// The intern replies in a review thread; the thread's author answers once.
export async function replyInThread(ctx: Ctx, number: number, threadId: string, body: string) {
  ctx.dispatch({ type: "threadReply", number, thread: threadId, reply: { id: newId("r"), author: "intern", body, at: Date.now() } });
  const state = ctx.getState();
  const pr = state.prs.find(p => p.number === number);
  const thread = pr?.threads.find(t => t.id === threadId);
  if (!pr || !thread) return;
  const responder = thread.author === "mentor" ? "mentor" : thread.author === "intern" && pr.number === 57 ? "swais" : thread.author === "swais" ? "swais" : null;
  if (!responder) return;
  const code = (pr.head[thread.path] ?? "").split("\n").slice(Math.max(0, thread.line - 4), thread.line + 3).join("\n");
  const out = await threadReply(state, pr, thread, responder, code);
  ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: later(ctx, jitter(5000, 11000)), actions: [{ type: "threadReply", number, thread: threadId, reply: { id: newId("r"), author: responder, body: out.text, at: Date.now(), mode: out.mode } }] }] });
}

// The intern submits their review of a teammate's pull request.
export async function submitReview(ctx: Ctx, number: number, verdict: "approve" | "changes" | "comment", summary: string) {
  const state = ctx.getState();
  const pr = state.prs.find(p => p.number === number);
  if (!pr) return;
  const drafts = pr.threads.filter(t => t.draft && t.author === "intern");
  ctx.dispatch({ type: "review", number, event: { id: newId("rv"), author: "intern", verdict, body: summary, at: Date.now(), mode: "guide", head: headVersion(pr) }, publish: true });
  if (number !== 57) return;
  const published: Thread[] = drafts.map(t => ({ ...t, draft: false }));
  const [replies, feedback] = await Promise.all([swaisReplies(ctx.getState(), published, verdict, summary), reviewFeedback(ctx.getState(), published, verdict, summary)]);
  const at = Date.now();
  ctx.dispatch({ type: "schedule", pending: [
    { id: newId("p"), dueAt: later(ctx, jitter(9000, 15000)), actions: replies.replies.map(r => ({ type: "threadReply", number, thread: r.id, reply: { id: newId("r"), author: "swais", body: r.text, at, mode: replies.mode } }) as Action), message: { thread: "swais", from: "swais", text: "Thanks for the review! I replied to your comments on #57." } },
    { id: newId("p"), dueAt: later(ctx, jitter(25000, 35000)), message: { thread: "mentor", from: "mentor", text: feedback.text } },
  ] });
}

export async function sendToPerson(ctx: Ctx, person: PersonId, input: { need: string; why: string; message: string; ticket: TicketId | "" }) {
  const state = ctx.getState();
  const isRequest = Boolean(input.need.trim());
  const text = isRequest ? `${input.need.trim()}${input.why.trim() ? `\n\nWhy: ${input.why.trim()}` : ""}` : input.message.trim();
  if (!text) return;
  const history = state.messages.filter(m => m.thread === person).slice(-8).map(m => `${m.from === "intern" ? "Intern" : PEOPLE[person].name}: ${m.text}`).join("\n");
  ctx.dispatch({ type: "send", message: { id: newId("m"), thread: person, from: "intern", text, at: Date.now(), day: state.day, request: isRequest ? { ticket: input.ticket, need: input.need.trim(), why: input.why.trim() } : undefined }, coffee: COFFEE.includes(person) ? person : undefined });
  if (person === "manager" || person === "mentor") {
    const reply = person === "mentor"
      ? (await mentorReply({ state: ctx.getState(), ticket: input.ticket || null, message: text, history: [], context: {}, lastRun: null })).text
      : "Got it, thanks. If it changes today's priorities, put it in your standup tonight and we'll sort it in the morning; if it's blocking you right now, say what you need from me.";
    ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: later(ctx, jitter(5000, 9000)), message: { thread: person, from: person, text: reply } }] });
    return;
  }
  const out = await personReply({ state: ctx.getState(), person, need: input.need, why: input.why, message: input.message, ticket: input.ticket, history });
  ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: later(ctx, jitter(7000, 16000)), message: { thread: person, from: person, text: out.text, attachments: out.matches } }] });
}

export async function askMentor(ctx: Ctx, key: string, ticket: TicketId | null, message: string, context: Record<string, string>, lastRun: TestRun | null) {
  const state = ctx.getState();
  const history = (state.chats[key] ?? []).map(m => ({ role: m.role, text: m.text }));
  ctx.dispatch({ type: "chat", key, msg: { id: newId("c"), role: "intern", text: message, at: Date.now(), mode: "guide" } });
  const out = await mentorReply({ state: ctx.getState(), ticket, message, history, context, lastRun });
  ctx.dispatch({ type: "chat", key, msg: { id: newId("c"), role: "mentor", text: out.text, at: Date.now(), mode: out.mode } });
}

export async function submitDesign(ctx: Ctx) {
  const state = ctx.getState();
  const fields = state.docs.design?.fields ?? {};
  ctx.dispatch({ type: "doc", doc: "design", patch: { submittedAt: Date.now(), comments: undefined, approvedAt: undefined } });
  const out = await designComments(state, fields);
  ctx.dispatch({ type: "schedule", pending: [{ id: newId("p"), dueAt: later(ctx, jitter(6000, 12000)), actions: [{ type: "doc", doc: "design", patch: { comments: { text: `${out.text}${out.agree ? "\n\nGood to build." : ""}`, mode: out.mode, at: Date.now() } } }], message: { thread: "mentor", from: "mentor", text: "I left comments on your design doc." } }] });
}

export async function draftPostmortem(ctx: Ctx, timeline: string) {
  const out = await postmortemDraft(ctx.getState(), timeline);
  ctx.dispatch({ type: "doc", doc: "postmortem", patch: { drafted: out.mode }, fields: out.fields });
}

export async function sendStandup(ctx: Ctx, day: number, fields: Record<string, string>) {
  ctx.dispatch({ type: "eod", day, entry: { fields, at: Date.now() } });
  const out = await eodReply(ctx.getState(), day, fields);
  ctx.dispatch({ type: "eodReply", day, reply: { text: out.text, mode: out.mode, at: Date.now() } });
}
