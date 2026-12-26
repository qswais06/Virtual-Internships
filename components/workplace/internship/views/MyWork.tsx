"use client";
import { ArrowRight, Download, FileText } from "lucide-react";
import HelpRecord from "../../assistant/HelpRecord";
import { CASES, CASE_BY_ID, CATEGORIES, DAYS } from "../content/program";
import { LEADS, ROLES } from "../content/people";
import { useStore, type State } from "../store";
import { applicantById, evidenceFor, hosts, kickoffWritten } from "../selectors";
import { useNav } from "../nav";
import a from "../app.module.css";
import p from "../panel.module.css";

const REC: Record<string, string> = { nominate: "Nominate", conditional: "Nominate with conditions", hold: "Hold" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const para = (s: string) => esc(s).replace(/\n/g, "<br>");

function portfolio(state: State) {
  const debriefs = CASES.filter(c => state.debriefs[c.id]).map(c => {
    const d = state.debriefs[c.id]!;
    return `<section><h3>${esc(c.name)}: ${esc(REC[d.recommendation] ?? "No recommendation")}${d.category ? ` · ${esc(CATEGORIES[d.category].label)}` : ""}</h3><p><b>Bottleneck.</b> ${para(d.bottleneck)}</p><p><b>Evidence.</b><br>${para(d.evidence)}</p><p><b>Still unknown.</b><br>${para(d.unknowns)}</p><p><b>Target.</b> ${para(d.kpi)}</p></section>`;
  }).join("");
  const squads = hosts(state).map(h => {
    const sq = state.squads[h], k = state.kickoffs[h], lead = LEADS.find(l => l.id === sq?.lead);
    return `<section><h3>${esc(CASE_BY_ID[h].name)}</h3><ul>${(sq?.members ?? []).map(m => `<li><b>${esc(applicantById[m.id]?.name ?? m.id)}</b>${m.role ? `, ${esc(ROLES[m.role].label)}` : ""}: ${esc(m.reason)}</li>`).join("")}</ul><p><b>Lead.</b> ${esc(lead?.name ?? "none")}${sq?.leadReason ? `: ${esc(sq.leadReason)}` : ""}</p>${k?.text ? `<p><b>Kickoff brief.</b><br>${para(k.text)}</p>` : ""}</section>`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SWAT internship portfolio</title><style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1c2430}h1{font-size:30px}h2{margin-top:36px;border-bottom:2px solid #1c2430;padding-bottom:4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;text-transform:uppercase;letter-spacing:.08em}h3{font-family:Helvetica,Arial,sans-serif;font-size:16px;margin-bottom:4px}section{margin-bottom:18px}.note{font-size:12px;color:#6b7280;font-family:Helvetica,Arial,sans-serif}</style></head><body>
  <h1>SWAT operations internship: my work</h1><p class="note">Balesh Career Lab simulation. Fictional businesses, applicants and figures. Not employment or a verified placement.</p>
  <h2>Case debriefs</h2>${debriefs || "<p>None yet.</p>"}
  <h2>Host shortlist memo</h2><p>${para(state.shortlist.memo || "Not written.")}</p>
  <h2>Squads, leads and kickoff briefs</h2>${squads || "<p>None yet.</p>"}
  <h2>Cohort 1 plan</h2><p><b>Summary.</b> ${para(state.final.summary)}</p><p><b>Risks.</b> ${para(state.final.risks)}</p><p><b>Reflection.</b> ${para(state.final.reflection)}</p>
  ${state.final.review ? `<h2>Final review from your manager</h2><p>${para(state.final.review.text)}</p>` : ""}
  </body></html>`;
}

export default function MyWork() {
  const { state } = useStore();
  const nav = useNav();
  const download = () => {
    const blob = new Blob([portfolio(state)], { type: "text/html" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "swat-internship-portfolio.html"; link.click(); URL.revokeObjectURL(link.href);
  };
  const eods = DAYS.filter(d => state.eod[d.day]);
  return (
    <div className={a.page} style={{ maxWidth: 1000 }}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Record</p>
          <h1 className={a.h1}>My work</h1>
          <p className={a.lede}>Everything you have produced so far, and the conversation with your manager. Download a copy for your portfolio at any point.</p>
        </div>
        <div><button className={p.primary} onClick={download}><Download size={15} />Download portfolio</button></div>
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        <section className={p.card}>
          <h3 className={p.cardTitle}>Case debriefs</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {CASES.filter(c => c.arrivesDay <= state.day).map(c => {
              const d = state.debriefs[c.id];
              return (
                <button key={c.id} onClick={() => nav.go({ name: "doc", doc: c.id })} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "8px 4px", borderBottom: "1px solid #EEF2F5" }}>
                  <FileText size={16} />
                  <span style={{ flex: 1 }}><strong style={{ fontSize: 14 }}>{c.name}</strong><span style={{ display: "block", fontSize: 12.5, color: "var(--muted-foreground)" }}>{evidenceFor(state, c.id).length} notes · {d?.signedAt ? `${REC[d.recommendation] ?? "No call"}${d.category ? `, ${CATEGORIES[d.category].label}` : ""}` : d ? "Draft" : "No debrief"}</span></span>
                  <ArrowRight size={15} />
                </button>
              );
            })}
          </div>
        </section>
        <section className={p.card}>
          <h3 className={p.cardTitle}>Deliverables</h3>
          <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
            <span>Host shortlist: {state.shortlist.finalAt ? "locked in" : state.shortlist.submittedAt ? "sent to your manager" : "not sent"}</span>
            <span>Squads: {hosts(state).map(h => `${CASE_BY_ID[h].name} (${state.squads[h]?.members.length ?? 0})`).join(", ") || "none yet"}</span>
            <span>Leads: {hosts(state).filter(h => state.squads[h]?.lead).length} of {hosts(state).length} matched</span>
            <span>Kickoff briefs: {hosts(state).filter(h => kickoffWritten(state, h)).length} written</span>
            <span>Cohort 1 plan: {state.final.submittedAt ? "sent" : "not sent"}</span>
            <span>Requests to the team: {state.messages.filter(m => m.request).length} sent, {state.received.length} documents received</span>
          </div>
        </section>
        <section className={p.card}>
          <h3 className={p.cardTitle}>End of day updates</h3>
          {eods.length === 0 && <p style={{ margin: 0, fontSize: 13.5, color: "var(--muted-foreground)" }}>Your daily updates to your manager and his replies will collect here.</p>}
          <div style={{ display: "grid", gap: 14 }}>
            {eods.map(d => {
              const e = state.eod[d.day];
              return (
                <div key={d.day} style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                  <strong>Day {d.day}: {d.title}</strong>
                  <p style={{ margin: "4px 0" }}><b>Did:</b> {e.did}</p>
                  {e.found && <p style={{ margin: "4px 0" }}><b>Found:</b> {e.found}</p>}
                  {e.need && <p style={{ margin: "4px 0" }}><b>Needed:</b> {e.need}</p>}
                  {e.reply && <p style={{ margin: "4px 0", color: "var(--brand-dark)" }}><b>Your manager:</b> {e.reply.text}</p>}
                </div>
              );
            })}
          </div>
        </section>
        <HelpRecord vi="swat" className={p.card} titleClassName={p.cardTitle} />
      </div>
    </div>
  );
}
