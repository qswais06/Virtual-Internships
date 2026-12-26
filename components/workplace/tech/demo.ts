import { INCIDENT } from "./content/logs";
// A sample intern for demos: the engineering internship as it looks on a chosen day for someone
// who did all the earlier days' work. Built by replaying the same actions a real intern would take:
// each ticket is fixed by following the mentor's own plan (test first, then the fix), opened as a
// pull request, approved and merged, so main, the history and every page stay consistent.

import { COFFEE } from "./content/people";
import { REQUESTABLES, TICKET_BY_ID, type TicketId } from "./content/tickets";
import { GUIDE_BY_TICKET } from "./content/guides";
import { PR_BY_NUMBER } from "./content/prs";
import { DAYS, DOC_SPECS, type DocKind } from "./content/program";
import { addTest } from "./code/inspect";
import { initialState, reducer, versionOf, type Action, type State } from "./store";

const DOC_TEXT: Record<DocKind, Record<string, string>> = {
  design: {
    problem: "Students who type a search in Arabic get no results, even for listings that match. Support has messages about it every week, and Arabic is how most students search.",
    data: "The failing searches share three things: letters with marks (tashkeel), different forms of alef and taa marbuta, and the tatweel stretch character.",
    proposal: "Normalise both the query and the listing text the same way in src/search/normalize.js, using the arabic.js helpers, then match on the normalised text.",
    out: "Spelling mistakes and English to Arabic transliteration; they need a bigger change.",
    testing: "Tests built from real failed searches, plus checks that English search behaves exactly as before.",
    rollout: "Ship behind no flag; it only widens matches. Watch the empty results rate in the logs for a day.",
  },
  postmortem: {
    summary: "For part of the morning, students could not buy Premium with a promo code because the discount produced amounts in half fils, which the payment provider rejects.",
    impact: "Every checkout with a promo code failed from 09:01 until the fix went out.",
    timeline: "08:55 the promo flag went on. 09:01 errors started. The investigation pinned the half fils amounts in the logs, a test reproduced it, and the rounding fix shipped and errors went back to zero.",
    cause: "The discount was calculated in fils without rounding to a whole number, so some prices ended in half a fils.",
    detection: "The error alert and the observability chart, not a student report. A test on odd prices in #57 would have caught it earlier.",
    went: "Clear alert, quick reproduction with a failing test, small fix.",
    better: "Money rules were not written down where reviewers could check them.",
    actions: "Add a money rule to the review checklist; test discounts on odd prices; alert on payment rejections.",
  },
  release: { notes: "Stipends show correctly on every card.\nDeadlines close at the end of the day in Amman.\nArabic search finds matching listings.\nShare a search as a link." },
  demo: { broken: "Students searching in Arabic got nothing back.", did: "Normalised the query and listings the same way.", proof: "Tests from real searches and the preview.", next: "Handle common spelling mistakes." },
};

export function sampleState(target: number, now = Date.now(), keep?: Partial<Pick<State, "ai" | "pacing">>): State {
  const day = Math.max(1, Math.min(10, Math.round(target)));
  let s: State = { ...initialState(now), welcomed: true, ...keep };
  const act = (...actions: Action[]) => { for (const a of actions) s = reducer(s, a); };
  let seq = 0;
  const id = (p: string) => `demo-${p}-${++seq}`;

  // The mentor's plan for a ticket, applied the way its "show me" steps would apply it.
  const followPlan = (ticket: TicketId) => {
    for (const step of GUIDE_BY_TICKET[ticket]?.steps ?? []) for (const show of step.show ?? []) {
      const files = s.repo.work;
      if (show.kind === "test") {
        const current = typeof files[show.path] === "string" ? files[show.path] as string : show.create;
        if (typeof current !== "string") continue;
        const content = addTest(current, show.code).content;
        act(typeof files[show.path] === "string" ? { type: "edit", path: show.path, content } : { type: "createFile", path: show.path, content });
      } else if (show.kind === "suggest") {
        const current = files[show.path];
        if (typeof current === "string" && current.includes(show.from)) act({ type: "edit", path: show.path, content: current.replace(show.from, show.to) });
      }
    }
    act({ type: "helpRun", ticket, red: true, green: false, at: now }, { type: "helpRun", ticket, red: false, green: true, at: now });
  };

  const approveAndMerge = (number: number) => {
    const pr = s.prs.find(p => p.number === number);
    if (!pr) return;
    const head = versionOf(pr.head);
    act({ type: "ci", number, run: { status: "passed", results: [], loadErrors: [], head, at: now, suites: [] } },
      { type: "review", number, event: { id: id("rv"), author: "mentor", verdict: "approve", body: "Test first, small change, clear description. Approved.", at: now, mode: "guide", head }, publish: true },
      { type: "seenPr", number },
      { type: "merge", number, at: now });
  };

  const ship = (ticket: TicketId) => {
    if (s.repo.branch) act({ type: "discardBranch" });
    if (ticket === "BAL-188") {
      // Day 9: finish a teammate's half done pull request instead of starting again.
      act({ type: "seenPr", number: 70 }, { type: "checkoutPr", number: 70 });
      followPlan(ticket);
      act({ type: "pushPr", number: 70 });
      approveAndMerge(70);
      return;
    }
    const t = TICKET_BY_ID[ticket];
    act({ type: "startBranch", name: t.branch, ticket });
    followPlan(ticket);
    act({ type: "openPr", title: `${t.title} (${ticket})`, body: `${ticket}. Reproduced it first, wrote a test that failed, then fixed it. Checked in the preview.` });
    const number = s.repo.branch?.pr;
    if (number) approveAndMerge(number);
    if (ticket === "INC-7" && number) act({ type: "incident", patch: { fixedAt: INCIDENT.open + 44 * 60, fixPr: number, fixedBy: "intern" } });
  };

  const note = (ticket: TicketId, n: number, d: number) => {
    const report = TICKET_BY_ID[ticket].report;
    for (let i = 0; i < n; i++) act({ type: "note", note: { id: id("note"), ticket, kind: "text", quote: report[i % report.length].slice(0, 220), source: `${ticket}, the report`, note: i === 0 ? "Reproduced this in the preview." : "This is the part the fix has to cover.", at: now, day: d } });
  };

  const ask = (ticket: TicketId, d: number) => {
    const want = REQUESTABLES.find(r => r.ticket === ticket);
    const person = want?.from ?? "nsour";
    act({ type: "send", message: { id: id("msg"), thread: person, from: "intern", text: `For ${ticket}: could you send ${want ? want.title.toLowerCase() : "what you have"}? I want to reproduce it exactly before I change any code.`, at: now, day: d, request: { ticket, need: want?.title ?? "details", why: "To reproduce it before changing code." } } });
    if (want) {
      const pending = { id: id("reply"), dueAt: now, message: { thread: person, from: person, text: want.reply, attachments: [want.id] } };
      act({ type: "schedule", pending: [pending] }, { type: "deliver", ids: [pending.id], now });
    }
  };

  const review57 = (d: number) => {
    const pr = PR_BY_NUMBER[57];
    const issues = (pr.planted ?? []).filter(i => i.id === "fils" || i.id === "expiry");
    for (const issue of issues) act({ type: "thread", number: 57, thread: { id: `demo-${issue.id}`, path: issue.path, line: issue.lines[0], author: "intern", kind: issue.severity === "blocking" ? "blocking" : "question", body: issue.id === "fils" ? "A percentage discount on an odd price gives half a fils here. Should this round to whole fils before checkout?" : "This compares the expiry at midnight UTC. Does a code expire at the end of the day in Amman instead?", at: now, replies: [], issue: issue.id } });
    const live = s.prs.find(p => p.number === 57);
    if (live) act({ type: "review", number: 57, event: { id: id("rv"), author: "intern", verdict: "changes", body: "Two things before this merges: rounding to whole fils, and the expiry time zone.", at: now, mode: "guide", head: versionOf(live.head) }, publish: true });
    void d;
  };

  const answer57 = () => {
    for (const issue of (PR_BY_NUMBER[57].planted ?? []).filter(i => i.id === "fils" || i.id === "expiry")) {
      act({ type: "threadReply", number: 57, thread: `demo-${issue.id}`, reply: { id: id("rp"), author: "swais", body: issue.reply, at: now } },
        { type: "threadReply", number: 57, thread: `demo-${issue.id}`, reply: { id: id("rp"), author: "intern", body: "Thanks. Please add a ticket for it so it does not get lost.", at: now } });
    }
  };

  const writeDoc = (doc: DocKind, state: "submitted" | "approved" | "signed") => {
    const fields = Object.fromEntries(DOC_SPECS[doc].sections.map(sec => [sec.key, DOC_TEXT[doc][sec.key] ?? ""]));
    act({ type: "doc", doc, fields, patch: {
      updatedAt: now, submittedAt: now,
      ...(state === "approved" ? { approvedAt: now, comments: { text: "Clear problem and a tight scope. Agreed: build it.", mode: "guide" as const, at: now } } : {}),
      ...(state === "signed" ? { signedAt: now, drafted: "guide" as const } : {}),
    } });
  };

  const endDay = (d: number) => {
    const plan = DAYS.find(x => x.day === d)!;
    const done = plan.tasks.filter(t => t.rule.kind !== "eod").map(t => t.title).join("; ");
    const fields: Record<string, string> = plan.oneOnOne
      ? { well: `This week: ${done}.`, learned: "Reproduce first and let a failing test prove the bug before touching the code.", priorities: "Keep pull requests small and ask the person who owns the data early." }
      : { did: `${done}.`, found: plan.title, blocked: "" };
    act({ type: "heard", day: d }, { type: "eod", day: d, entry: { fields, at: now } }, { type: "eodReply", day: d, reply: { text: "Good day. You reproduced before fixing and kept the change small. Tomorrow's brief is ready in the morning.", mode: "guide", at: now } });
  };

  for (let d = 1; d < day; d++) {
    if (d > 1) act({ type: "jump", day: d, now });
    for (const task of DAYS.find(x => x.day === d)!.tasks) {
      const r = task.rule;
      switch (r.kind) {
        case "film": act({ type: "film", film: r.film }); break;
        case "cards": act({ type: "cards" }); break;
        case "coffee":
          for (const person of COFFEE.slice(0, r.min)) act({ type: "send", message: { id: id("hi"), thread: person, from: "intern", text: "Hi! I'm the new intern on the team this fortnight. Nice to meet you.", at: now, day: d }, coffee: person });
          break;
        case "merged": ship(r.ticket); break;
        case "investigated": note(r.ticket, 1, d); break;
        case "asked": ask(r.ticket, d); break;
        case "notes": note(r.ticket, r.min, d); break;
        case "opened": act({ type: "seenPr", number: r.pr }); break;
        case "reviewed": review57(d); break;
        case "replied": answer57(); break;
        case "doc": writeDoc(r.doc, r.state); break;
        case "eod": break;
      }
    }
    endDay(d);
  }
  if (day > 1) act({ type: "jump", day, now });
  return s;
}
