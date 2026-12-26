"use client";
import { useState } from "react";
import { BadgeCheck, ListPlus, MessageCircle, PenLine } from "lucide-react";
import Character from "../../Character";
import type { CaseId, Category } from "../types";
import { CASE_BY_ID, CATEGORIES, COLORS } from "../content/program";
import { programBrief } from "../content/brief";
import { emptyDebrief, useStore, type Recommendation } from "../store";
import { evidenceFor } from "../selectors";
import p from "../panel.module.css";

const OPTIONS: { id: Recommendation; title: string; text: string }[] = [
  { id: "nominate", title: "Nominate as a host", text: "Ready for a squad in November." },
  { id: "conditional", title: "Nominate with conditions", text: "Worth it, if something is agreed first." },
  { id: "hold", title: "Hold for now", text: "Not ready for Cohort 1; maybe later." },
];

const KPI_IDEAS = (() => {
  const t = programBrief.exhibits[0];
  return t.kind === "table" ? t.rows.map(r => String(r[0])) : [];
})();

export default function DebriefEditor({ doc, onMentor }: { doc: CaseId; onMentor: () => void }) {
  const { state, dispatch } = useStore();
  const c = CASE_BY_ID[doc];
  const d = state.debriefs[doc] ?? emptyDebrief();
  const evidence = evidenceFor(state, doc);
  const [showInsert, setShowInsert] = useState(false);
  const set = (patch: Partial<typeof d>) => dispatch({ type: "debrief", doc, patch });
  const ready = Boolean(d.recommendation && d.category && d.bottleneck.trim().length >= 20);

  return (
    <div className={p.debrief}>
      <div className={p.debriefHead}>
        <div>
          <h2>{c.name} debrief</h2>
          <p>Your recommendation to your manager. {d.drafted ? "Your mentor drafted it from your conversation and notes; it should read like your thinking, so edit anything that does not." : "Talk it through with your mentor and press Wrap up, or write it yourself."}</p>
        </div>
        <div>
          <button className={p.secondary} onClick={onMentor}><MessageCircle size={15} />{d.drafted ? "Talk it over again" : "Wrap up with your mentor"}</button>
        </div>
      </div>

      <div className={p.card}>
        <h3 className={p.cardTitle}>Recommendation</h3>
        <div className={p.options}>
          {OPTIONS.map(o => <button key={o.id} className={p.option} aria-pressed={d.recommendation === o.id} onClick={() => set({ recommendation: o.id })}><strong>{o.title}</strong><span>{o.text}</span></button>)}
        </div>
      </div>

      <div className={p.card}>
        <h3 className={p.cardTitle}>What kind of problem would the squad work on?</h3>
        <div className={p.chips}>
          {(Object.keys(CATEGORIES) as Category[]).map(k => <button key={k} className={p.chipButton} aria-pressed={d.category === k} title={CATEGORIES[k].about} onClick={() => set({ category: k, secondary: d.secondary.filter(x => x !== k) })}>{CATEGORIES[k].label}</button>)}
        </div>
        <p className={p.fieldLabel} style={{ margin: "14px 0 6px", fontWeight: 500, fontSize: 12.5, color: "var(--muted-foreground)" }}>Also touches (optional)</p>
        <div className={p.chips}>
          {(Object.keys(CATEGORIES) as Category[]).filter(k => k !== d.category).map(k => (
            <button key={k} className={`${p.chipButton} ${p.chipSoft}`} aria-pressed={d.secondary.includes(k)} onClick={() => set({ secondary: d.secondary.includes(k) ? d.secondary.filter(x => x !== k) : [...d.secondary, k].slice(0, 2) })}>{CATEGORIES[k].label}</button>
          ))}
        </div>
      </div>

      <div className={p.card} style={{ display: "grid", gap: 16 }}>
        <div className={p.field}>
          <label htmlFor="db-bottleneck">The bottleneck, in one or two sentences</label>
          <textarea id="db-bottleneck" dir="auto" value={d.bottleneck} onChange={e => set({ bottleneck: e.target.value })} placeholder="What is actually holding this business back, as specifically as the evidence allows?" />
        </div>
        <div className={p.field}>
          <label htmlFor="db-evidence">Evidence</label>
          <small>One point per line, each saying where it comes from (an exhibit, a section, a reply).</small>
          <textarea id="db-evidence" dir="auto" value={d.evidence} onChange={e => set({ evidence: e.target.value })} rows={5} />
          <button className={p.linkButton} onClick={() => setShowInsert(v => !v)}><ListPlus size={14} />{showInsert ? "Hide my notes" : "Insert from my notes"}</button>
          {showInsert && (
            <div className={p.insertList}>
              {evidence.length === 0 && <span className={p.fieldLabel} style={{ fontWeight: 400, fontSize: 12.5 }}>No notes on this case yet.</span>}
              {evidence.map(e => {
                const where = e.anchor.kind === "cells" ? e.anchor.label : `"${e.anchor.quote.slice(0, 80)}${e.anchor.quote.length > 80 ? "..." : ""}"`;
                const line = `${e.note || COLORS[e.color].label} (${where})`;
                return <button key={e.id} onClick={() => set({ evidence: d.evidence.trim() ? `${d.evidence.trim()}\n${line}` : line })}><i style={{ background: COLORS[e.color].edge }} />{line}</button>;
              })}
            </div>
          )}
        </div>
        <div className={p.twoCol}>
          <div className={p.field}>
            <label htmlFor="db-unknowns">What we still don&apos;t know</label>
            <textarea id="db-unknowns" dir="auto" value={d.unknowns} onChange={e => set({ unknowns: e.target.value })} rows={4} />
          </div>
          <div className={p.field}>
            <label htmlFor="db-kpi">What the squad would measure</label>
            <input id="db-kpi" dir="auto" list="kpi-ideas" value={d.kpi} onChange={e => set({ kpi: e.target.value })} placeholder="One target, for example leftover share of daily production" />
            <datalist id="kpi-ideas">{KPI_IDEAS.map(k => <option key={k} value={k} />)}</datalist>
            <small>The program brief has a list of target ideas, but write the one that fits this business.</small>
          </div>
        </div>
      </div>

      {d.mentorNote && (
        <div className={p.mentorNote}>
          <div className={p.mentorAvatar}><Character name="mentor" /></div>
          <div><strong style={{ display: "block", fontSize: 12.5, marginBottom: 2 }}>Your mentor&apos;s note</strong>{d.mentorNote}</div>
        </div>
      )}

      <div className={p.card}>
        <div className={p.signRow}>
          {d.signedAt
            ? <span className={p.stamp}><BadgeCheck size={16} />Signed. Editing anything will unsign it.</span>
            : <span style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{ready ? "Happy with it? Signing tells your manager this is your recommendation." : "Choose a recommendation and a category, and describe the bottleneck to sign."}</span>}
          {!d.signedAt && <button className={p.primary} style={{ marginLeft: "auto" }} disabled={!ready} onClick={() => set({ signedAt: Date.now() })}><PenLine size={15} />Sign debrief</button>}
        </div>
      </div>
    </div>
  );
}
