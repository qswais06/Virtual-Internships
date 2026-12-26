"use client";
import { useState } from "react";
import { Info, Lock, Send, Unlock, Wand2 } from "lucide-react";
import Avatar from "../ui/Avatar";
import type { CaseId } from "../types";
import { CASES, CASE_BY_ID, CATEGORIES, HOST_CRITERIA } from "../content/program";
import { useStore } from "../store";
import { fullyScored, scoreTotal } from "../selectors";
import { shortlistReview } from "../ai";
import { useNav } from "../nav";
import a from "../app.module.css";
import p from "../panel.module.css";

const REC_LABEL: Record<string, string> = { nominate: "Nominated", conditional: "With conditions", hold: "Hold" };

export default function Shortlist() {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const s = state.shortlist;
  const [sending, setSending] = useState(false);
  const [help, setHelp] = useState(false);
  const arrived = CASES.filter(c => c.arrivesDay <= state.day);
  const locked = Boolean(s.finalAt);
  const submitted = Boolean(s.submittedAt);

  const togglePick = (id: CaseId) => {
    if (locked) return;
    const picks = s.picks.includes(id) ? s.picks.filter(x => x !== id) : s.picks.length >= 4 ? s.picks : [...s.picks, id];
    dispatch({ type: "shortlist", patch: { picks, backup: s.backup === id ? "" : s.backup } });
  };

  function draftMemo() {
    const lines = s.picks.map((id, i) => {
      const d = state.debriefs[id];
      const c = CASE_BY_ID[id];
      return `${i + 1}. ${c.name}${d?.category ? ` (${CATEGORIES[d.category].label})` : ""}: ${d?.bottleneck || "describe the problem a squad would work on"}${d?.kpi ? ` The squad would measure: ${d.kpi}.` : ""}`;
    });
    const backup = s.backup ? `Backup: ${CASE_BY_ID[s.backup].name}, because ` : "Backup: ";
    dispatch({ type: "shortlist", patch: { memo: `Hosts I recommend for Cohort 1\n${lines.join("\n")}\n\n${backup}\n\nRisks and what I would agree with each owner first:\n\nNot recommended for now, and why:\n` } });
  }

  async function submit() {
    if (sending) return;
    setSending(true);
    dispatch({ type: "shortlist", patch: { submittedAt: Date.now() } });
    nav.toast("Shortlist sent to your manager. He is reading it now.");
    const review = await shortlistReview({ state: { ...state, shortlist: { ...s, submittedAt: Date.now() } }, useAi: state.ai === true });
    dispatch({ type: "shortlist", patch: { feedback: { text: review.text, mode: review.mode, at: Date.now() } } });
    setSending(false);
  }

  const canSubmit = s.picks.length >= 3 && s.picks.every(id => fullyScored(state, id)) && s.memo.trim().length > 120;

  return (
    <div className={a.page}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Deliverable · day 5</p>
          <h1 className={a.h1}>Host shortlist</h1>
          <p className={a.lede}>Score each business against the host checklist from the program brief, choose up to four hosts and one backup, and write your manager a short memo. Scores help you compare; they don&apos;t decide for you.</p>
        </div>
        <div><button className={p.secondary} onClick={() => setHelp(v => !v)}><Info size={15} />What the criteria mean</button></div>
      </div>
      {help && (
        <div className={p.card} style={{ marginBottom: 16, display: "grid", gap: 8 }}>
          {HOST_CRITERIA.map(c => <div key={c.id} style={{ fontSize: 13.5 }}><strong>{c.label}.</strong> {c.hint}</div>)}
          <div style={{ fontSize: 13, color: "var(--muted-foreground)" }}>1 means clearly not met, 5 means clearly met. A business can score well and still be a bad fit if one criterion is a dealbreaker, such as no one available to approve changes.</div>
        </div>
      )}
      <table className={a.scoreTable} data-tour="scorecard">
        <thead>
          <tr>
            <th>Business and your debrief</th>
            {HOST_CRITERIA.map(c => <th key={c.id} title={c.hint}>{c.label}</th>)}
            <th className={a.center}>Total</th>
            <th>Host</th>
            <th>Backup</th>
          </tr>
        </thead>
        <tbody>
          {arrived.map(c => {
            const d = state.debriefs[c.id];
            const scores = s.scores[c.id] ?? {};
            return (
              <tr key={c.id}>
                <td>
                  <strong style={{ display: "block", fontSize: 13.5 }}>{c.name}</strong>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                    {d?.signedAt ? `${REC_LABEL[d.recommendation] ?? "No call"}${d.category ? ` · ${CATEGORIES[d.category].label}` : ""}` : <button className={p.linkButton} style={{ padding: 0, fontSize: 12 }} onClick={() => nav.go({ name: "doc", doc: c.id })}>No signed debrief yet</button>}
                  </span>
                </td>
                {HOST_CRITERIA.map(cr => (
                  <td key={cr.id}>
                    <span className={a.scale} role="radiogroup" aria-label={`${c.name}: ${cr.label}`}>
                      {[1, 2, 3, 4, 5].map(v => <button key={v} role="radio" aria-checked={scores[cr.id] === v} disabled={locked} onClick={() => dispatch({ type: "score", doc: c.id, criterion: cr.id, value: v })}>{v}</button>)}
                    </span>
                  </td>
                ))}
                <td className={a.center}><strong>{scoreTotal(state, c.id)}</strong><span style={{ fontSize: 11, color: "var(--muted-foreground)" }}> / 30</span></td>
                <td><label className={a.pickBox}><input type="checkbox" checked={s.picks.includes(c.id)} disabled={locked || (!s.picks.includes(c.id) && s.picks.length >= 4)} onChange={() => togglePick(c.id)} />Host</label></td>
                <td><label className={a.pickBox}><input type="radio" name="backup" checked={s.backup === c.id} disabled={locked || s.picks.includes(c.id)} onChange={() => dispatch({ type: "shortlist", patch: { backup: c.id } })} />Backup</label></td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className={a.memoGrid}>
        <div className={p.card} style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Memo to your manager</h2>
            {!locked && <button className={p.ghost} style={{ marginLeft: "auto" }} onClick={draftMemo} disabled={!s.picks.length}><Wand2 size={14} />Start from my debriefs</button>}
          </div>
          <div className={p.field}>
            <textarea aria-label="Shortlist memo" dir="auto" rows={14} value={s.memo} disabled={locked} onChange={e => dispatch({ type: "shortlist", patch: { memo: e.target.value } })} placeholder="Which businesses, what each squad would work on, the risks, and why the others are not on the list." />
          </div>
          {!submitted && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <small style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{canSubmit ? "Ready to send." : "Pick at least three hosts, score them fully, and write a memo of a few lines."}</small>
              <button className={p.primary} style={{ marginLeft: "auto" }} disabled={!canSubmit || sending || state.day < 5} onClick={() => void submit()}><Send size={15} />Send to your manager</button>
            </div>
          )}
          {state.day < 5 && <small style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>The shortlist is due on Thursday (day 5). You can start scoring now.</small>}
        </div>
        <div style={{ display: "grid", gap: 14 }}>
          {s.feedback ? (
            <div className={a.feedback}>
              <div className={a.feedbackHead}><Avatar person="manager" size={40} /><div><strong>Your manager on your shortlist</strong><small>{s.feedback.mode === "ai" ? "AI written, as your manager" : "Written guidance"}</small></div></div>
              {s.feedback.text}
            </div>
          ) : submitted ? (
            <div className={a.feedback}><div className={a.feedbackHead}><Avatar person="manager" size={40} /><div><strong>Your manager is reading your shortlist</strong><small>His notes will appear here.</small></div></div></div>
          ) : (
            <div className={p.card} style={{ fontSize: 13.5, lineHeight: 1.55 }}>
              <strong style={{ display: "block", marginBottom: 6 }}>A good shortlist memo</strong>
              Names each host and the one problem its squad would work on. Says what the squad would measure. Is honest about the condition or risk you would agree with the owner first. Explains, briefly, why the others are not on the list.
            </div>
          )}
          {s.feedback && (
            <div className={p.card} style={{ display: "grid", gap: 10 }}>
              <strong style={{ fontSize: 14 }}>{locked ? "Hosts locked in" : "Lock in your hosts"}</strong>
              {!locked && <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>Change anything your manager&apos;s notes made you rethink, then lock in the hosts you will build squads for. {state.day < 6 && "This happens tomorrow morning."}</p>}
              <div className={p.field}><textarea aria-label="Note to your manager about your final hosts" dir="auto" rows={3} value={s.finalNote} disabled={locked} placeholder="What you changed, or why you kept it" onChange={e => dispatch({ type: "shortlist", patch: { finalNote: e.target.value } })} /></div>
              {locked
                ? <button className={p.secondary} onClick={() => dispatch({ type: "shortlist", patch: { finalAt: undefined } })}><Unlock size={14} />Unlock to change hosts</button>
                : <button className={p.primary} disabled={state.day < 6 || s.picks.length < 3} onClick={() => { dispatch({ type: "shortlist", patch: { finalAt: Date.now() } }); nav.toast("Hosts locked in. Applications are open in the squad builder."); }}><Lock size={14} />Lock in {s.picks.length} hosts</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
