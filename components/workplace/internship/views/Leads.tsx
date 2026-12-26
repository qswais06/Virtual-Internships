"use client";
import { useState } from "react";
import { CalendarCheck, Megaphone, X } from "lucide-react";
import type { CaseId } from "../types";
import { CASE_BY_ID } from "../content/program";
import { LEADS } from "../content/people";
import { useStore } from "../store";
import { hosts } from "../selectors";
import { useNav } from "../nav";
import Avatar from "../ui/Avatar";
import a from "../app.module.css";
import p from "../panel.module.css";
import s from "../people.module.css";

const TINTS = ["#7C4DBC", "#C2541C", "#2F6B53", "#B4682E", "#2E4F86", "#9C3D2E", "#3E4C59"];
const initials = (name: string) => name.split(" ").filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join("");

export default function Leads() {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const hostList = hosts(state);
  const [open, setOpen] = useState<string | null>(null);
  const assignedTo = (leadId: string) => hostList.find(h => state.squads[h]?.lead === leadId);
  const lead = LEADS.find(l => l.id === open);

  if (!hostList.length) {
    return <div className={a.page}><h1 className={a.h1}>Squad leads</h1><p className={a.lede}>Lock in your hosts and build squads first.</p><button className={p.primary} style={{ marginTop: 16 }} onClick={() => nav.go({ name: "shortlist" })}>Open the shortlist</button></div>;
  }

  return (
    <div className={a.page} style={{ maxWidth: 1400 }}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Deliverable · day 8</p>
          <h1 className={a.h1}>Squad leads</h1>
          <p className={a.lede}>Seven people said yes to leading a squad. Leads coach; they don&apos;t do the work. Read each profile, your manager&apos;s interview notes and the disclosures, then give every squad one lead and explain the match.</p>
        </div>
      </div>
      <div className={s.leadGrid}>
        <div className={s.leadCards}>
          {LEADS.map((l, i) => {
            const at = assignedTo(l.id);
            return (
              <button key={l.id} className={s.leadCard} data-assigned={Boolean(at)} onClick={() => setOpen(l.id)} data-tour={`lead-${l.id}`}>
                <div className={s.leadTop}>
                  <Avatar initials={initials(l.name)} tint={TINTS[i % TINTS.length]} size={48} />
                  <span><h3>{l.name}</h3><small>{l.title}</small></span>
                </div>
                <p>{l.headline}</p>
                <div className={s.skills}>{l.strengths.map(x => <span key={x}>{x}</span>)}</div>
                <div className={s.cardFoot} style={{ padding: 0 }}>
                  <span className={s.tag}><CalendarCheck size={11} style={{ verticalAlign: -1 }} /> {l.touchpoints.split(".")[0]}</span>
                  {at && <span className={`${s.tag} ${s.tagHere}`}>Leading {CASE_BY_ID[at].name}</span>}
                </div>
              </button>
            );
          })}
        </div>
        <div className={s.squadsList}>
          {hostList.map(h => {
            const sq = state.squads[h];
            return (
              <div key={h} className={s.squadItem}>
                <strong>{CASE_BY_ID[h].name}</strong>
                <small>{sq?.members.length ?? 0} students{state.debriefs[h]?.category ? ` · ${state.debriefs[h]!.category}` : ""}</small>
                <select aria-label={`Lead for ${CASE_BY_ID[h].name}`} value={sq?.lead ?? ""} onChange={e => dispatch({ type: "lead", host: h as CaseId, lead: e.target.value })}>
                  <option value="">Choose a lead</option>
                  {LEADS.map(l => <option key={l.id} value={l.id} disabled={Boolean(assignedTo(l.id)) && assignedTo(l.id) !== h}>{l.name}{assignedTo(l.id) && assignedTo(l.id) !== h ? " (assigned)" : ""}</option>)}
                </select>
                {sq?.lead && <textarea aria-label={`Why this lead for ${CASE_BY_ID[h].name}`} dir="auto" value={sq.leadReason} placeholder="Why this lead, for this business and this squad?" onChange={e => dispatch({ type: "leadReason", host: h as CaseId, reason: e.target.value })} />}
              </div>
            );
          })}
        </div>
      </div>
      {lead && (
        <aside className={p.drawer} aria-label={`${lead.name} profile`} style={{ width: "min(560px, 100vw)" }}>
          <div className={p.drawerHead}><strong>Lead candidate</strong><button className={p.iconButton} onClick={() => setOpen(null)} aria-label="Close"><X size={18} /></button></div>
          <div className={p.drawerBody}>
            <div className={s.profile}>
              <div className={s.profileHead}>
                <Avatar initials={initials(lead.name)} tint={TINTS[LEADS.indexOf(lead) % TINTS.length]} size={56} />
                <div><h2>{lead.name}</h2><p>{lead.title}</p></div>
              </div>
              <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6 }}>{lead.background}</p>
              <div className={s.facts}>
                <div><small>Audience</small><strong>{lead.audience}</strong></div>
                <div><small>Touchpoints</small><strong>{lead.touchpoints}</strong></div>
              </div>
              <div className={s.screen}><small>Coaching style</small>{lead.styleNote}</div>
              <div>
                <h4 style={{ margin: "4px 0 8px", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted-foreground)" }}>Your manager&apos;s interview notes</h4>
                <div className={s.qa}>{lead.interview.map(x => <div key={x.q}><b>{x.q}</b><p>{x.a}</p></div>)}</div>
              </div>
              <div className={s.screen} style={{ borderColor: "#7C4DBC", background: "#F6F3FD" }}><small style={{ color: "#5B21B6" }}>Reference</small>{lead.reference}</div>
              <div className={s.screen} style={{ borderColor: "#C2410C", background: "#FFF7ED" }}><small style={{ color: "#9A3412" }}><Megaphone size={11} style={{ verticalAlign: -1 }} /> Disclosures</small>{lead.disclosures}</div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
