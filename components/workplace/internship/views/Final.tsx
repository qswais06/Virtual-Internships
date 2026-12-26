"use client";
import { useState } from "react";
import { Award, Send } from "lucide-react";
import { CASE_BY_ID, CATEGORIES } from "../content/program";
import { LEADS, ROLES } from "../content/people";
import { useStore } from "../store";
import { applicantById, hosts, squadChecks } from "../selectors";
import { finalReview } from "../ai";
import { useNav } from "../nav";
import Avatar from "../ui/Avatar";
import a from "../app.module.css";
import p from "../panel.module.css";

export default function Final() {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const [sending, setSending] = useState(false);
  const f = state.final;
  const hostList = hosts(state);
  const submitted = Boolean(f.submittedAt);
  const set = (patch: Partial<typeof f>) => dispatch({ type: "final", patch });

  async function submit() {
    if (sending) return;
    setSending(true);
    set({ submittedAt: Date.now() });
    nav.toast("Cohort 1 plan sent to your manager.");
    const review = await finalReview({ state: { ...state, final: { ...f, submittedAt: Date.now() } }, useAi: state.ai === true });
    set({ review: { text: review.text, mode: review.mode, at: Date.now() } });
    setSending(false);
  }

  return (
    <div className={a.page} style={{ maxWidth: 1000 }}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Final deliverable · day 10</p>
          <h1 className={a.h1}>Cohort 1 plan</h1>
          <p className={a.lede}>Everything you built, in one document for your manager and the sponsor. Write the summary and the risks; the rest is assembled from your work, so fix anything that looks wrong at its source.</p>
        </div>
      </div>
      <article className={a.planDoc}>
        <p className={a.eyebrow}>Balesh SWAT · Cohort 1: Full House</p>
        <div className={p.field}>
          <label htmlFor="final-summary" style={{ fontSize: 15 }}>Summary for the sponsor</label>
          <textarea id="final-summary" dir="auto" rows={6} value={f.summary} disabled={submitted} onChange={e => set({ summary: e.target.value })} placeholder="Four to six sentences: which businesses, what each squad will work on, and why you are confident in the plan." />
        </div>
        {hostList.map(h => {
          const c = CASE_BY_ID[h], d = state.debriefs[h], sq = state.squads[h], k = state.kickoffs[h];
          const lead = LEADS.find(l => l.id === sq?.lead);
          const fails = squadChecks(state, h).filter(ch => !ch.ok);
          return (
            <section key={h} className={a.planHost}>
              <h2>{c.name}</h2>
              <p style={{ margin: 0 }}><strong>{d?.category ? CATEGORIES[d.category].label : "Category not set"}.</strong> {d?.bottleneck || "No bottleneck written."}</p>
              <p style={{ margin: "6px 0 0" }}><strong>Target:</strong> {k?.kpi || d?.kpi || "not set"}{k?.baseline ? `, from ${k.baseline}` : ""}{k?.target ? ` to ${k.target}` : ""}.</p>
              <h3>Squad</h3>
              <ul>{(sq?.members ?? []).map(m => <li key={m.id}><strong>{applicantById[m.id]?.name}</strong>{m.role ? `, ${ROLES[m.role].label}` : ""}: {m.reason || "no reason given"}</li>)}</ul>
              {fails.length > 0 && <p style={{ margin: 0, fontSize: 13, color: "#9A3412" }}>Rules not yet met: {fails.map(x => x.label.toLowerCase()).join(", ")}.</p>}
              <h3>Lead</h3>
              <p style={{ margin: 0 }}>{lead ? <><strong>{lead.name}</strong>: {sq?.leadReason || "no reason given"}</> : "No lead chosen."}</p>
              {k?.text && <><h3>Kickoff brief</h3><p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14 }}>{k.text}</p></>}
            </section>
          );
        })}
        {hostList.length === 0 && <p>No hosts yet. Lock in your shortlist first.</p>}
        <h2>Risks and open questions</h2>
        <div className={p.field}><textarea aria-label="Risks and open questions" dir="auto" rows={6} value={f.risks} disabled={submitted} onChange={e => set({ risks: e.target.value })} placeholder="What could go wrong, what you would agree with each owner and lead first, and what you still don't know." /></div>
        <h2>Looking back</h2>
        <div className={p.field}><textarea aria-label="Reflection" dir="auto" rows={4} value={f.reflection} disabled={submitted} onChange={e => set({ reflection: e.target.value })} placeholder="One decision you are proud of, one you would make differently, and what you learned about how real businesses work." /></div>
        {!submitted && <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}><button className={p.primary} disabled={f.summary.trim().length < 80 || f.risks.trim().length < 40 || !hostList.length || sending} onClick={() => void submit()}><Send size={15} />Send the plan to your manager</button></div>}
      </article>
      {submitted && (
        <div style={{ display: "grid", gap: 18, marginTop: 22 }}>
          <div className={a.feedback}>
            <div className={a.feedbackHead}><Avatar person="manager" size={44} /><div><strong>Your manager&apos;s final review</strong><small>{f.review ? (f.review.mode === "ai" ? "AI written, as your manager" : "Written guidance") : "Reading your plan..."}</small></div></div>
            {f.review?.text ?? "Your manager is reading the plan."}
          </div>
          {f.review && (
            <div className={a.certificate}>
              <Award size={30} />
              <h2>SWAT operations internship, completed</h2>
              <p>Balesh Career Lab simulation. Ten workdays: six business cases investigated, a host shortlist, {hostList.length} squads built from 18 applicants, leads matched and kickoff briefs written. This is a simulation record, not employment or a verified placement.</p>
              <div><button className={p.secondary} onClick={() => nav.go({ name: "mywork" })}>See everything in My work</button></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
