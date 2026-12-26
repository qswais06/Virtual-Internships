"use client";
import { useState } from "react";
import { Wand2 } from "lucide-react";
import type { CaseId } from "../types";
import { CASE_BY_ID, CATEGORIES } from "../content/program";
import { LEADS, ROLES } from "../content/people";
import { useStore } from "../store";
import { applicantById, hosts, kickoffWritten } from "../selectors";
import { useNav } from "../nav";
import a from "../app.module.css";
import p from "../panel.module.css";
import s from "../people.module.css";

export default function Kickoff({ initialHost }: { initialHost?: CaseId }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const hostList = hosts(state);
  const [host, setHost] = useState<CaseId | undefined>(initialHost ?? hostList[0]);
  if (!host) return <div className={a.page}><h1 className={a.h1}>Kickoff briefs</h1><p className={a.lede}>Build your squads first.</p><button className={p.primary} style={{ marginTop: 16 }} onClick={() => nav.go({ name: "squads" })}>Open the squad builder</button></div>;
  const c = CASE_BY_ID[host];
  const k = state.kickoffs[host] ?? { kpi: "", baseline: "", target: "", text: "", updatedAt: 0 };
  const d = state.debriefs[host];
  const squad = state.squads[host];
  const lead = LEADS.find(l => l.id === squad?.lead);
  const set = (patch: Partial<typeof k>) => dispatch({ type: "kickoff", host, patch });

  function draft() {
    const members = (squad?.members ?? []).map(m => `${applicantById[m.id]?.name} (${m.role ? ROLES[m.role].label : "role to agree"})`).join(", ");
    set({
      kpi: k.kpi || d?.kpi || "",
      text: [
        `Welcome to the ${c.name} squad.`,
        ``,
        `The business. ${c.name} is a ${c.kind.toLowerCase()} in ${c.area}, run by ${c.owner.name}. [Two or three sentences a student needs before the first visit.]`,
        ``,
        `The problem we are here for. ${d?.bottleneck || "[One bottleneck, in plain words.]"}`,
        ``,
        `What we will measure. ${k.kpi || d?.kpi || "[One target]"}, starting from a baseline of [baseline] and aiming for [target] by the end of week four.`,
        ``,
        `Who is who. ${members || "[Squad members and roles]"}. Your lead is ${lead?.name ?? "[lead]"}. Your contact at the business is ${c.owner.name}.`,
        ``,
        `Week one. [The first visit, what to observe, what data to collect, the owner interview, and the target meeting on Thursday.]`,
        ``,
        `Rules that matter here. [Anything specific: no kitchen during production, no customer data, no filming, how to reach the owner.]`,
      ].join("\n"),
    });
  }

  return (
    <div className={a.page} style={{ maxWidth: 1320 }}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Deliverable · day 9</p>
          <h1 className={a.h1}>Kickoff briefs</h1>
          <p className={a.lede}>One page each squad reads before its first visit. Write it for a second year student who has never been inside this business: what it is, the one problem, what they will measure, who is who, and exactly what week one looks like.</p>
        </div>
      </div>
      <div className={s.hostTabs} role="tablist" aria-label="Squads">
        {hostList.map(h => <button key={h} role="tab" aria-selected={h === host} className={s.hostTab} onClick={() => setHost(h)}><i style={{ background: CASE_BY_ID[h].cover.accent }} />{CASE_BY_ID[h].name}<small>{kickoffWritten(state, h) ? "Written" : "To write"}</small></button>)}
      </div>
      <div className={s.kickGrid}>
        <div className={s.kickDoc}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h2>{c.name} squad: kickoff brief</h2>
            <button className={p.ghost} style={{ marginLeft: "auto" }} onClick={draft}><Wand2 size={14} />Start from my work</button>
          </div>
          <div className={s.kickTargets}>
            <div className={p.field}><label htmlFor="k-kpi">Target</label><input id="k-kpi" dir="auto" value={k.kpi} onChange={e => set({ kpi: e.target.value })} placeholder={d?.kpi || "What the squad will move"} /></div>
            <div className={p.field}><label htmlFor="k-base">Baseline</label><input id="k-base" dir="auto" value={k.baseline} onChange={e => set({ baseline: e.target.value })} placeholder="Where it is now" /></div>
            <div className={p.field}><label htmlFor="k-target">Aim by week four</label><input id="k-target" dir="auto" value={k.target} onChange={e => set({ target: e.target.value })} placeholder="Where it should get to" /></div>
          </div>
          <div className={p.field}>
            <label htmlFor="k-text">The brief</label>
            <textarea id="k-text" dir="auto" rows={20} value={k.text} onChange={e => set({ text: e.target.value })} placeholder="Write it for the students who will read it." style={{ fontSize: 15, lineHeight: 1.65 }} />
            <small>{k.text.trim().length} characters{/\[[^\]]+\]/.test(k.text) ? " · replace every [bracketed] prompt with your own words" : k.text.trim().length < 200 ? " · a useful brief is usually 250 to 450 words" : ""}</small>
          </div>
        </div>
        <div className={s.guide}>
          <div className={p.card} style={{ display: "grid", gap: 8, fontSize: 13.5, lineHeight: 1.5 }}>
            <strong>This squad</strong>
            <span style={{ color: "var(--muted-foreground)" }}>{d?.category ? CATEGORIES[d.category].label : "No category yet"}{d?.kpi ? ` · ${d.kpi}` : ""}</span>
            {(squad?.members ?? []).map(m => <span key={m.id}>{applicantById[m.id]?.name}: {m.role ? ROLES[m.role].label : <em>no role</em>}</span>)}
            <span>Lead: {lead?.name ?? <em>not chosen</em>}</span>
          </div>
          <div className={p.card} style={{ fontSize: 13.5, lineHeight: 1.55 }}>
            <strong style={{ display: "block", marginBottom: 6 }}>A brief students can act on</strong>
            Names one problem, not five. Gives a baseline the squad can check in week one, or says how they will get it. Says what is off limits at this business. Ends with a week one plan a student could follow without asking anyone.
          </div>
          <div className={p.card} style={{ fontSize: 13.5, lineHeight: 1.55 }}>
            <strong style={{ display: "block", marginBottom: 6 }}>The SWAT arc</strong>
            Week one: diagnose, two visits, baseline, target meeting on Thursday. Week two: design and start the fix by day ten. Week three: run it and log daily. Week four: measure and hand over.
          </div>
        </div>
      </div>
    </div>
  );
}
