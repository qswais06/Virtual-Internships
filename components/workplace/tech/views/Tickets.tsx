"use client";
import { useState, type DragEvent } from "react";
import { ArrowRight, Code2, FileText, GitPullRequest, Pin, Send, Trash2 } from "lucide-react";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import AttachmentView from "../ui/AttachmentView";
import { REQUESTABLES, TICKET_BY_ID, type Ticket, type TicketId } from "../content/tickets";
import { PEOPLE, TEAM, type PersonId } from "../content/people";
import { newId, useStore, type CompanyTask, type Repro, type State } from "../store";
import { useNav } from "../nav";
import { useCtx } from "../hooks";
import { branchChanges, mergeBlockers, plannedDay, prFor, stage, ticketStatus, ticketsFor, type TicketStatus } from "../selectors";
import { merge, openPullRequest, push, sendToPerson, startBranch, type Ctx } from "../actions";
import { GuideChecklist } from "../code/Guide";
import { GUIDE_BY_TICKET } from "../content/guides";
import type { DocKind } from "../content/program";
import Observe from "./Observe";
import p from "../../internship/panel.module.css";
import v from "../places.module.css";
import { useCompany } from "../../console/intern/CompanyLink";

const COLUMNS: { id: Exclude<TicketStatus, "done">; label: string; empty: string }[] = [
  { id: "todo", label: "To do", empty: "Nothing waiting." },
  { id: "doing", label: "In progress", empty: "Drag a card here to start a branch." },
  { id: "review", label: "In review", empty: "Drag a card here to open its pull request." },
];
const STATUS_LABEL: Record<TicketStatus, string> = { todo: "To do", doing: "In progress", review: "In review", done: "Done" };
const KIND: Record<string, string> = { bug: "Bug", feature: "Feature", incident: "Incident", review: "Review" };
const DOC_OF: Partial<Record<TicketId, DocKind>> = { "BAL-160": "design", "INC-7": "postmortem" };
type Tab = "brief" | "repro" | "evidence" | "activity";

// A move on the board does the real thing, or bounces back and says what is missing.
export async function moveTicket(ctx: Ctx, id: TicketId, to: TicketStatus): Promise<{ ok: boolean; text: string; go?: "code" | number }> {
  const state = ctx.getState();
  const from = ticketStatus(state, id);
  const t = TICKET_BY_ID[id];
  const branch = state.repo.branch;
  if (from === to) return { ok: true, text: "" };
  const order: TicketStatus[] = ["todo", "doing", "review", "done"];
  if (order.indexOf(to) < order.indexOf(from)) return { ok: false, text: `${id} can't move back by hand. Its status follows the work: ${from === "review" ? "close the pull request in Code" : from === "doing" ? "discard the branch in Code" : "it is already finished"} to change it.` };
  if (id === "BAL-140") return { ok: false, text: "BAL-140 is your mentor's walkthrough fix. Watch it from Today; it moves when #61 merges." };
  if (t.kind === "review") {
    if (to === "doing") { ctx.dispatch({ type: "seenPr", number: 57 }); return { ok: true, text: "Opened #57. Read it and leave your review in Code, under Reviews.", go: 57 }; }
    return { ok: false, text: "This review is done when you submit your review of #57. Open it in Code, under Reviews.", go: 57 };
  }
  if (to === "doing") {
    if (branch && branch.ticket !== id) return { ok: false, text: `You're on ${branch.name}. Merge or discard it before starting ${id}.` };
    if (id === "BAL-188") { if (!branch) ctx.dispatch({ type: "checkoutPr", number: 70 }); return { ok: true, text: "Checked out Qais's branch swais/apply-once. Your pushes update #70.", go: "code" }; }
    if (!branch) startBranch(ctx, id);
    return { ok: true, text: `Branch ${t.branch || id.toLowerCase()} started for ${id}.`, go: "code" };
  }
  if (to === "review") {
    if (branch?.ticket !== id) return { ok: false, text: from === "todo" ? `Start ${id} first: move it to In progress, then change the code.` : `${id} needs its branch checked out to send it for review.` };
    if (!branchChanges(state).length) return { ok: false, text: `Nothing has changed on ${branch.name} yet. Fix it in Code, with a test, then move it here.` };
    const pr = prFor(state, id);
    if (pr && pr.status === "open") { await push(ctx, pr.number); return { ok: true, text: `Pushed your changes to #${pr.number}. CI is running.`, go: pr.number }; }
    const repro = state.room?.repro?.[id];
    const body = [`${id}.`, repro?.steps ? `How to reproduce: ${repro.steps}` : "", repro?.expect ? `Expected: ${repro.expect}` : "", "Tested with a new test and in the preview."].filter(Boolean).join("\n");
    const number = await openPullRequest(ctx, `${t.title} (${id})`, body);
    return { ok: true, text: `Opened #${number}. Edit its description in Code if you want to say more.`, go: number };
  }
  // to done
  const pr = prFor(state, id);
  if (!pr || pr.status !== "open") return { ok: false, text: `${id} needs a pull request and a review before it is done.` };
  const blockers = mergeBlockers(state, pr);
  if (blockers.length) return { ok: false, text: `#${pr.number} can't merge yet. ${blockers[0]}` };
  merge(ctx, pr.number);
  return { ok: true, text: `Merged #${pr.number} into main. ${id} is done.` };
}

type Event = { day: number; at: number; text: string };
function activity(state: State, t: Ticket): Event[] {
  const out: Event[] = [{ day: t.day, at: state.started[t.day] ?? 0, text: `Reported by ${PEOPLE[t.from].name}` }];
  for (const n of state.notes.filter(x => x.ticket === t.id)) out.push({ day: n.day, at: n.at, text: n.kind === "text" ? "You wrote a note" : `You pinned ${n.source}` });
  for (const m of state.messages.filter(x => x.from === "intern" && x.request?.ticket === t.id)) out.push({ day: m.day, at: m.at, text: `You asked ${PEOPLE[m.thread].name.split(" ")[0]}: ${m.request!.need}` });
  for (const r of REQUESTABLES.filter(x => x.ticket === t.id && state.received.includes(x.id))) out.push({ day: state.day, at: 0, text: `${PEOPLE[r.from].name.split(" ")[0]} sent ${r.title.toLowerCase()}` });
  const pr = prFor(state, t.id);
  if (pr) {
    out.push({ day: pr.openedDay, at: 0, text: `Pull request #${pr.number} opened` });
    for (const r of pr.reviews) out.push({ day: pr.openedDay, at: r.at, text: `${r.author === "intern" ? "You" : r.author === "mentor" ? "Your mentor" : PEOPLE[r.author as PersonId]?.name ?? r.author} ${r.verdict === "approve" ? "approved" : r.verdict === "changes" ? "asked for changes" : "commented"}` });
    if (pr.ci && pr.ci.status !== "running") out.push({ day: pr.openedDay, at: pr.ci.at, text: `CI ${pr.ci.status === "passed" ? "passed" : "failed"} on the latest push` });
    if (pr.status === "merged") out.push({ day: pr.mergedDay ?? state.day, at: Number.MAX_SAFE_INTEGER, text: `Merged into main${pr.mergedAt ? `, ${pr.mergedAt}` : ""}` });
  }
  if (state.repo.branch?.ticket === t.id) out.push({ day: state.day, at: 1, text: `Working on ${state.repo.branch.name}` });
  const b = state.room?.blocked?.[t.id];
  if (b) out.push({ day: state.day, at: Date.now(), text: `Marked blocked: waiting on ${PEOPLE[b.who].name.split(" ")[0]}` });
  return out.sort((x, y) => x.day - y.day || x.at - y.at);
}

export default function Tickets({ initial, tab: initialTab }: { initial?: TicketId; tab?: Tab }) {
  const { state } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const visible = ticketsFor(state);
  const [selected, setSelected] = useState<TicketId>(initial ?? visible.filter(t => t.id !== "BAL-140" && ticketStatus(state, t.id) !== "done").slice(-1)[0]?.id ?? visible.slice(-1)[0]?.id ?? "BAL-141");
  const [tab, setTab] = useState<Tab>(initialTab ?? (initial === "INC-7" ? "evidence" : "brief"));
  const [notice, setNotice] = useState<{ ok: boolean; text: string; go?: "code" | number } | null>(null);
  const [dragging, setDragging] = useState<TicketId | null>(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = TICKET_BY_ID[selected];
  const status = ticketStatus(state, selected);
  const pr = prFor(state, selected);
  const blocked = state.room?.blocked?.[selected];

  async function move(id: TicketId, to: TicketStatus) {
    if (busy) return;
    setBusy(true);
    const out = await moveTicket(ctx, id, to);
    setBusy(false);
    setSelected(id);
    if (out.text) setNotice(out);
  }
  const drop = (to: TicketStatus) => (e: DragEvent) => { e.preventDefault(); const id = (e.dataTransfer.getData("text/plain") || dragging) as TicketId; setDragging(null); if (id) void move(id, to); };
  const allow = (e: DragEvent) => e.preventDefault();
  const done = visible.filter(x => ticketStatus(state, x.id) === "done");
  const shownDone = doneOpen ? done : done.slice(-3);

  // Tickets from the company running the cohort, once their day has come. They open in the
  // company panel, with the brief the company approved.
  const company = useCompany();
  const arrived = (state.company?.tasks ?? []).filter(c => (state.company?.delivered ?? []).includes(c.id));
  const companyCard = (c: CompanyTask) => (
    <button key={c.id} className={v.ticket} onClick={() => company?.openPanel("tasks", c.id)} aria-label={`${c.code}: ${c.title}. From ${state.company?.name ?? "the company"}.`}>
      <span className={v.row}><span className={v.mono}>{c.code}</span><span className={v.kind}>{state.company?.name ?? "Company"}</span></span>
      <strong>{c.title}</strong>
      <small className={v.muted}>From {state.company?.name ?? "the company"} · day {c.day}</small>
    </button>
  );
  const card = (x: Ticket) => {
    const b = state.room?.blocked?.[x.id];
    return (
      <button key={x.id} className={v.ticket} aria-current={x.id === selected ? "true" : undefined} draggable onDragStart={e => { e.dataTransfer.setData("text/plain", x.id); setDragging(x.id); }} onDragEnd={() => setDragging(null)}
        onClick={() => { setSelected(x.id); setNotice(null); }} aria-label={`${x.id}: ${x.title}. Drag to another column to move it.`}>
        <span className={v.row}><span className={v.mono}>{x.id}</span>{x.priority === "Urgent" && <span className={v.urgent}>Urgent</span>}<span className={v.kind} data-kind={x.kind}>{KIND[x.kind]}</span></span>
        <strong>{x.title}</strong>
        <small className={v.muted}>From {PEOPLE[x.from].name.split(" ")[0]} · day {x.day}</small>
        {b && <small className={v.blocked}>Blocked: waiting on {PEOPLE[b.who].name.split(" ")[0]}</small>}
      </button>
    );
  };

  return (
    <div className={v.boardPage}>
      <section className={v.boardSide} aria-label="Board" data-tour="board">
        <div className={v.head}>
          <h1 className={v.h1}>Board</h1>
          <p className={v.lede}>Drag a card or change its status. A move does the real thing.</p>
        </div>
        {notice && <div className={v.notice} role="status" data-ok={notice.ok}><span>{notice.text}</span>{notice.go !== undefined && <button onClick={() => nav.go(notice.go === "code" ? { name: "code" } : { name: "pulls", pr: notice.go as number })}>{notice.go === "code" ? "Open Code" : `Open #${notice.go}`}</button>}<button onClick={() => setNotice(null)} aria-label="Dismiss">OK</button></div>}
        <div className={v.columns}>
          {COLUMNS.map(col => {
            const list = visible.filter(x => ticketStatus(state, x.id) === col.id);
            // Company tickets that have arrived wait in To do until a reviewer marks them done.
            const fromCompany = col.id === "todo" ? arrived.filter(c => c.doneDay == null) : [];
            return (
              <div key={col.id} className={v.column} onDragOver={allow} onDrop={drop(col.id)} data-drop={Boolean(dragging)}>
                <h2><span>{col.label}</span><b>{list.length + fromCompany.length}</b></h2>
                {fromCompany.map(companyCard)}
                {list.map(card)}
                {!list.length && !fromCompany.length && <p className={v.empty}>{col.empty}</p>}
              </div>
            );
          })}
        </div>
        <div className={v.doneList} onDragOver={allow} onDrop={drop("done")} data-drop={Boolean(dragging)}>
          <h2><span>DONE</span><b>{done.length}</b></h2>
          {shownDone.map(x => <button key={x.id} onClick={() => setSelected(x.id)} aria-current={x.id === selected ? "true" : undefined}><span className={v.mono}>{x.id}</span><span>{x.title}</span></button>)}
          {arrived.filter(c => c.doneDay != null).map(c => <button key={c.id} onClick={() => company?.openPanel("tasks", c.id)}><span className={v.mono}>{c.code}</span><span>{c.title}</span></button>)}
          {!done.length && <p className={v.empty}>Drop a card here to merge it, once it is approved.</p>}
          {done.length > 3 && <button className={p.linkButton} onClick={() => setDoneOpen(o => !o)} aria-expanded={doneOpen}>{doneOpen ? "Show fewer" : `Show all ${done.length}`}</button>}
        </div>
      </section>

      <aside className={v.ticketPane} aria-label={`Ticket ${t.id}`} data-tour="ticket-detail">
        <div className={v.row}>
          <span className={v.mono}>{t.id}</span>{t.priority === "Urgent" && <span className={v.urgent}>Urgent</span>}<span className={v.kind} data-kind={t.kind}>{KIND[t.kind]}</span>
          <span className={v.grow} />
          <label className={v.statusPick}><span>Status</span>
            <select value={status} onChange={e => void move(selected, e.target.value as TicketStatus)} aria-label="Status" disabled={busy}>
              {(Object.keys(STATUS_LABEL) as TicketStatus[]).map(k => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
            </select>
          </label>
        </div>
        <h2 className={v.h2}>{t.title}</h2>
        <dl className={v.facts}>
          <div><dt>Reported by</dt><dd>{PEOPLE[t.from].name}, {PEOPLE[t.from].role.toLowerCase()}</dd></div>
          <div><dt>Planned</dt><dd>Day {plannedDay(t.id)}</dd></div>
          <div><dt>Where it stands</dt><dd>{status === "done" ? "Done" : stage(state, t.id)}</dd></div>
          {pr && <div><dt>Linked</dt><dd><button className={p.linkButton} onClick={() => nav.go({ name: "pulls", pr: pr.number })}>Pull request #{pr.number} ({pr.status})</button></dd></div>}
        </dl>
        {GUIDE_BY_TICKET[t.id] && <div className={v.stages} aria-label="Your mentor's plan"><GuideChecklist ticket={t.id} /></div>}

        <div className={v.tabs} role="tablist" aria-label="Ticket sections">
          {([["brief", "Brief"], ["repro", "Reproduce"], ["evidence", "Evidence"], ["activity", "Activity"]] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}{id === "evidence" && state.notes.some(n => n.ticket === t.id) ? <b>{state.notes.filter(n => n.ticket === t.id).length}</b> : null}</button>
          ))}
        </div>

        <div className={v.tabBody}>
          {tab === "brief" && <Brief t={t} />}
          {tab === "repro" && <ReproForm key={t.id} id={t.id} />}
          {tab === "evidence" && <Evidence key={t.id} id={t.id} />}
          {tab === "activity" && <ol className={v.trail}>{activity(state, t).map((e, i) => <li key={i}><span className={v.mono}>DAY {e.day}</span><span>{e.text}</span></li>)}</ol>}
        </div>

        <div className={v.paneFoot}>
          {t.kind === "review" ? <button className={p.primary} onClick={() => nav.go({ name: "pulls", pr: 57 })}><GitPullRequest size={14} />Open #57 in Code</button>
            : t.id === "BAL-140" ? <button className={p.secondary} onClick={() => nav.go({ name: "pulls", pr: 61 })}><GitPullRequest size={14} />See your mentor&apos;s #61</button>
            : <button className={p.primary} onClick={() => nav.go({ name: "code" })}><Code2 size={14} />Continue in Code</button>}
          {DOC_OF[t.id] && state.day >= (t.id === "INC-7" ? 7 : 4) && <button className={p.secondary} onClick={() => nav.go({ name: "docs", doc: DOC_OF[t.id] })}><FileText size={14} />{t.id === "INC-7" ? "Postmortem" : "Design doc"}</button>}
          {t.id === "BAL-188" && state.day >= 10 && <button className={p.secondary} onClick={() => nav.go({ name: "docs", doc: "release" })}><FileText size={14} />Release notes and demo</button>}
          <BlockToggle id={t.id} blocked={blocked} from={t.from} />
        </div>
      </aside>
    </div>
  );
}

function Brief({ t }: { t: Ticket }) {
  const { state } = useStore();
  const ctx = useCtx();
  const [need, setNeed] = useState("");
  const [why, setWhy] = useState("");
  const [sent, setSent] = useState(false);
  const received = REQUESTABLES.filter(r => r.ticket === t.id && state.received.includes(r.id));
  const first = PEOPLE[t.from].name.split(" ")[0];
  return (
    <div className={v.stack}>
      <div className={v.report}>
        <Person id={t.from} size={34} />
        <div>{t.report.map(r => <p key={r} dir="auto"><Rich text={r} /></p>)}</div>
      </div>
      {t.acceptance && <div><h3 className={v.h3}>What the first release needs</h3><ul className={v.criteria}>{t.acceptance.map(c => <li key={c}>{c}</li>)}</ul></div>}
      {received.length > 0 && <div className={v.stack}><h3 className={v.h3}>What people sent you</h3>{received.map(r => <div key={r.id}><small className={v.muted}>From {PEOPLE[r.from].name.split(" ")[0]}</small><AttachmentView a={r.attachment} /></div>)}</div>}
      {t.kind !== "review" && (
        <form className={v.ask} onSubmit={async e => { e.preventDefault(); if (!need.trim()) return; await sendToPerson(ctx, t.from, { need, why, message: "", ticket: t.id }); setNeed(""); setWhy(""); setSent(true); }}>
          <label htmlFor="ask-need">Ask {first} about this ticket</label>
          <input id="ask-need" dir="auto" value={need} onChange={e => setNeed(e.target.value)} placeholder="What do you need?" />
          <input aria-label="Why you need it" dir="auto" value={why} onChange={e => setWhy(e.target.value)} placeholder="And why? It helps them send the right thing." />
          <div className={v.row}><button className={p.primary} disabled={!need.trim()}><Send size={14} />Send</button><small className={v.muted}>{sent ? `Sent. ${first}'s reply lands in the team room and your notifications.` : "The reply lands in the team room and your notifications."}</small></div>
        </form>
      )}
    </div>
  );
}

function ReproForm({ id }: { id: TicketId }) {
  const { state, dispatch } = useStore();
  const saved = state.room?.repro?.[id];
  const [r, setR] = useState<Repro>(saved ?? { steps: "", expect: "", actual: "", seen: false });
  const save = (next: Repro) => { setR(next); dispatch({ type: "room", patch: { repro: { ...(state.room?.repro ?? {}), [id]: next } } }); };
  return (
    <div className={v.stack}>
      <p className={v.muted}>Write it so a teammate could make the bug happen without you.</p>
      <div className={p.field}><label htmlFor="r-steps">Steps</label><textarea id="r-steps" dir="auto" rows={3} value={r.steps} placeholder="1. Open a listing in the preview. 2. ..." onChange={e => save({ ...r, steps: e.target.value })} /></div>
      <div className={p.field}><label htmlFor="r-expect">What should happen</label><textarea id="r-expect" dir="auto" rows={2} value={r.expect} onChange={e => save({ ...r, expect: e.target.value })} /></div>
      <div className={p.field}><label htmlFor="r-actual">What happens instead</label><textarea id="r-actual" dir="auto" rows={2} value={r.actual} onChange={e => save({ ...r, actual: e.target.value })} /></div>
      <label className={v.check}><input type="checkbox" checked={r.seen} onChange={e => save({ ...r, seen: e.target.checked })} />I made it happen in the preview</label>
    </div>
  );
}

function Evidence({ id }: { id: TicketId }) {
  const { state, dispatch } = useStore();
  const [note, setNote] = useState("");
  const notes = state.notes.filter(n => n.ticket === id);
  return (
    <div className={v.stack} data-tour="notes">
      <p className={v.muted}>Pinned from Code, tests, logs and messages. Add one line on what each tells you. The postmortem and your demo are built from these.</p>
      {id === "INC-7" && state.day >= 7 && <div className={v.observe}><Observe embedded /></div>}
      {notes.map(n => (
        <div key={n.id} className={v.note}>
          <div className={v.row}><span className={v.mono}>{n.source}</span><small className={v.muted}>day {n.day}</small><span className={v.grow} /><button className={p.iconButton} style={{ width: 28, height: 28 }} aria-label="Delete note" onClick={() => dispatch({ type: "noteRemove", id: n.id })}><Trash2 size={13} /></button></div>
          {n.quote && (n.kind === "text" ? <div dir="auto">{n.quote}</div> : <pre className={v.mono}>{n.quote}</pre>)}
          {n.kind !== "text" && <input dir="auto" value={n.note} placeholder="What does this tell you?" aria-label="What this tells you" onChange={e => dispatch({ type: "noteUpdate", id: n.id, note: e.target.value })} />}
        </div>
      ))}
      {!notes.length && <p className={v.empty}>No evidence yet. Select lines in the editor and pin them here.</p>}
      <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="A hypothesis, an observation, a question..." aria-label="New note" dir="auto" rows={2} className={v.input} />
      <div><button className={p.secondary} disabled={!note.trim()} onClick={() => { dispatch({ type: "note", note: { id: newId("n"), ticket: id, kind: "text", quote: note.trim(), source: "Note", note: "", at: Date.now(), day: state.day } }); setNote(""); }}><Pin size={14} />Add note</button></div>
    </div>
  );
}

function BlockToggle({ id, blocked, from }: { id: TicketId; blocked?: { who: PersonId; why: string }; from: PersonId }) {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<PersonId>(from);
  const [why, setWhy] = useState("");
  const set = (next?: { who: PersonId; why: string }) => {
    const all = { ...(state.room?.blocked ?? {}) };
    if (next) all[id] = next; else delete all[id];
    dispatch({ type: "room", patch: { blocked: all } });
  };
  if (blocked) return <button className={p.ghost} onClick={() => set()} aria-pressed="true">Unblock (waiting on {PEOPLE[blocked.who].name.split(" ")[0]})</button>;
  if (!open) return <button className={p.ghost} onClick={() => setOpen(true)} aria-pressed="false">Mark blocked</button>;
  return (
    <form className={v.blockForm} onSubmit={e => { e.preventDefault(); if (why.trim().length < 4) return; set({ who, why: why.trim() }); setOpen(false); }}>
      <label>Waiting on<select value={who} onChange={e => setWho(e.target.value as PersonId)}>{TEAM.map(x => <option key={x} value={x}>{x === "manager" ? "Your manager" : x === "mentor" ? "Your mentor" : PEOPLE[x].name}</option>)}</select></label>
      <input value={why} onChange={e => setWhy(e.target.value)} placeholder="For what?" aria-label="What you are waiting for" />
      <button className={p.secondary} disabled={why.trim().length < 4}>Mark blocked<ArrowRight size={14} /></button>
    </form>
  );
}

