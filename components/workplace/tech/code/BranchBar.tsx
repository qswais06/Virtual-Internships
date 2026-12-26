"use client";
import { useState } from "react";
import { ArrowDownToLine, GitBranch, GitPullRequest, Play, Trash2, Upload } from "lucide-react";
import { TICKET_BY_ID, type TicketId } from "../content/tickets";
import { useStore } from "../store";
import { useNav } from "../nav";
import { useCtx, activeTicket } from "../hooks";
import { branchChanges, mainMoved, ticketStatus, ticketsFor } from "../selectors";
import { hasConflictMarkers } from "../lib/diff";
import { openPullRequest, push, startBranch } from "../actions";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

const TEMPLATE = "What this changes:\n\n\nWhy:\n\n\nHow I tested it:\n";

export default function BranchBar({ onRun, running }: { onRun: () => void; running: boolean }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const branch = state.repo.branch;
  const changes = branchChanges(state);
  const moved = mainMoved(state);
  const pr = branch?.pr ? state.prs.find(x => x.number === branch.pr) : undefined;
  const choices = ticketsFor(state).filter(t => t.kind !== "review" && t.id !== "BAL-140" && t.id !== "BAL-188" && ticketStatus(state, t.id) !== "done");
  const [choice, setChoice] = useState<TicketId | "">("");
  const pick = choice || activeTicket(state) || "";
  const [modal, setModal] = useState<null | { title: string; body: string }>(null);
  const [busy, setBusy] = useState(false);
  const pushed = pr ? changes.length === Object.keys(pr.head).length && changes.every(path => (state.repo.work[path] ?? null) === pr.head[path]) : false;
  const takeover = state.prs.find(x => x.number === 70 && x.status === "open");
  const markers = changes.filter(path => hasConflictMarkers(state.repo.work[path] ?? ""));

  async function submit() {
    if (!modal || !modal.title.trim() || busy) return;
    setBusy(true);
    const number = await openPullRequest(ctx, modal.title.trim(), modal.body.trim());
    setBusy(false);
    setModal(null);
    if (number) nav.go({ name: "pulls", pr: number });
  }

  if (!branch) {
    return (
      <div className={s.branchBar} data-tour="branch-bar">
        <GitBranch size={15} /><strong>main</strong><span className={s.muted}>is read only. Start a branch to change code.</span>
        <span className={s.grow} />
        {choices.length > 0 && (
          <>
            <select value={pick} onChange={e => setChoice(e.target.value as TicketId)} aria-label="Ticket for the new branch" style={{ fontSize: 13, padding: "6px 8px", borderRadius: 9, border: "1px solid #CBD5DD" }}>
              {choices.map(t => <option key={t.id} value={t.id}>{t.id}: {t.title}</option>)}
            </select>
            <button className={p.primary} disabled={!pick} onClick={() => { if (pick) { startBranch(ctx, pick); nav.toast(`Branch ${TICKET_BY_ID[pick].branch} started from main.`); } }} data-tour="start-branch"><GitBranch size={14} />Start branch</button>
          </>
        )}
        {takeover && state.day >= 9 && <button className={p.secondary} onClick={() => { dispatch({ type: "checkoutPr", number: 70 }); nav.toast("Checked out Qais's branch swais/apply-once. Your pushes update #70."); }}><ArrowDownToLine size={14} />Check out #70</button>}
        <button className={p.ghost} onClick={onRun} disabled={running}><Play size={14} />Run tests</button>
      </div>
    );
  }

  return (
    <div className={s.branchBar} data-tour="branch-bar">
      <GitBranch size={15} /><strong className={s.mono}>{branch.name}</strong>
      {branch.ticket && <span className={s.tag}>{branch.ticket}</span>}
      <span className={s.muted}>{changes.length ? `${changes.length} file${changes.length === 1 ? "" : "s"} changed` : "no changes yet"}</span>
      {markers.length > 0 && <span className={`${s.tag} ${s.tagRed}`}>Conflict markers in {markers.length} file{markers.length === 1 ? "" : "s"}</span>}
      <span className={s.grow} />
      {moved.length > 0 && <button className={p.secondary} onClick={() => { dispatch({ type: "syncMain" }); nav.toast(`Pulled main into ${branch.name}.`); }} title={`main changed ${moved.join(", ")}`}><ArrowDownToLine size={14} />Pull main ({moved.length} file{moved.length === 1 ? "" : "s"})</button>}
      <button className={p.ghost} onClick={onRun} disabled={running}><Play size={14} />Run tests</button>
      {!pr && <button className={p.primary} disabled={!changes.length} onClick={() => setModal({ title: "", body: TEMPLATE })} data-tour="open-pr"><GitPullRequest size={14} />Open pull request</button>}
      {pr && !pushed && <button className={p.primary} disabled={busy} onClick={async () => { setBusy(true); await push(ctx, pr.number); setBusy(false); nav.toast(`Pushed to #${pr.number}. CI is running.`); }}><Upload size={14} />Push to #{pr.number}</button>}
      {pr && <button className={p.secondary} onClick={() => nav.go({ name: "pulls", pr: pr.number })}><GitPullRequest size={14} />View #{pr.number}</button>}
      {!pr && <button className={p.ghost} aria-label="Discard this branch" title="Discard this branch" onClick={() => { if (window.confirm(`Discard ${branch.name} and every change on it?`)) dispatch({ type: "discardBranch" }); }}><Trash2 size={14} /></button>}

      {modal && (
        <div className={s.modalVeil} role="dialog" aria-modal="true" aria-label="Open a pull request">
          <div className={s.modal}>
            <h2>Open a pull request</h2>
            <p className={s.muted} style={{ margin: 0, fontSize: 13.5 }}>{changes.length} file{changes.length === 1 ? "" : "s"}: {changes.join(", ")}. CI runs as soon as it opens, then your mentor reviews it.</p>
            <label style={{ display: "grid", gap: 4, fontWeight: 600, fontSize: 13 }}>Title<input value={modal.title} onChange={e => setModal({ ...modal, title: e.target.value })} aria-label="Pull request title" placeholder={branch.ticket ? `What the change does, for ${branch.ticket}` : "What the change does"} /></label>
            <label style={{ display: "grid", gap: 4, fontWeight: 600, fontSize: 13 }}>Description<textarea value={modal.body} onChange={e => setModal({ ...modal, body: e.target.value })} aria-label="Pull request description" /></label>
            <div className={s.row}>
              <button className={p.primary} disabled={!modal.title.trim() || busy} onClick={() => void submit()}><GitPullRequest size={14} />{busy ? "Opening" : "Open pull request"}</button>
              <button className={p.ghost} onClick={() => setModal(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
