"use client";
import { useState } from "react";
import { CheckCircle2, PenLine, Send, Sparkles } from "lucide-react";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import { DOC_SPECS, type DocKind } from "../content/program";
import { INCIDENT, clockLabel } from "../content/logs";
import { useStore } from "../store";
import { useNav } from "../nav";
import { useCtx } from "../hooks";
import { draftPostmortem, submitDesign } from "../actions";
import a from "../../internship/app.module.css";
import p from "../../internship/panel.module.css";
import s from "../tech.module.css";

const AVAILABLE: { doc: DocKind; from: number }[] = [{ doc: "design", from: 4 }, { doc: "postmortem", from: 7 }, { doc: "release", from: 10 }, { doc: "demo", from: 10 }];

export default function Docs({ initial }: { initial?: DocKind }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const open = AVAILABLE.filter(x => state.day >= x.from);
  const [kind, setKind] = useState<DocKind>(initial && open.some(x => x.doc === initial) ? initial : open[open.length - 1]?.doc ?? "design");
  const [busy, setBusy] = useState(false);
  const spec = DOC_SPECS[kind];
  const doc = state.docs[kind];
  const fields = doc?.fields ?? {};
  const filled = spec.sections.every(sec => (fields[sec.key] ?? "").trim().length >= 10);
  const timeline = () => {
    const fix = state.incident.fixedAt;
    return [`${clockLabel(INCIDENT.deploy, false)} #66 turns on promo codes`, `${clockLabel(INCIDENT.email, false)} UJ campaign email sent`, `${clockLabel(INCIDENT.start, false)} first refused checkout (UJ15, 4241.5 fils)`, "09:07 pager fires on the checkout error rate", `${clockLabel(INCIDENT.open, false)} investigation starts`, fix ? `${clockLabel(fix, false)} fix #${state.incident.fixPr} merged and deployed; errors stop` : "fix not deployed yet"].join("\n");
  };

  if (!open.length) return <div className={a.page}><div className={s.empty}>Docs open on day 4, with the design doc for Arabic search.</div></div>;

  return (
    <div className={a.page}>
      <div className={a.pageHead}><div><p className={a.eyebrow}>Team docs</p><h1 className={a.h1}>Docs</h1><p className={a.lede}>The writing that goes with the code: a design before building, a postmortem after an incident, release notes and your demo.</p></div></div>
      <div className={s.prTabs} role="tablist">
        {open.map(x => (
          <button key={x.doc} role="tab" aria-selected={kind === x.doc} onClick={() => setKind(x.doc)}>
            {DOC_SPECS[x.doc].title.split(":")[0]}
            {state.docs[x.doc]?.signedAt || state.docs[x.doc]?.approvedAt || (x.doc !== "design" && x.doc !== "postmortem" && state.docs[x.doc]?.submittedAt) ? <CheckCircle2 size={13} color="#1E8A55" /> : null}
          </button>
        ))}
      </div>
      <div className={s.docGrid}>
        <div className={s.docPaper} data-tour="doc">
          <h1>{spec.title}</h1>
          <span className={s.muted} style={{ fontSize: 13 }}>{spec.owner}{doc?.drafted ? ` · first draft by your mentor${doc.drafted === "guide" ? " (written guidance)" : ""}` : ""}{doc?.signedAt ? " · signed" : ""}</span>
          {spec.sections.map(sec => (
            <div key={sec.key} className={s.docSection}>
              <label htmlFor={`doc-${kind}-${sec.key}`}>{sec.label}</label>
              <small>{sec.prompt}</small>
              <textarea id={`doc-${kind}-${sec.key}`} dir="auto" value={fields[sec.key] ?? ""} onChange={e => dispatch({ type: "doc", doc: kind, patch: {}, fields: { [sec.key]: e.target.value } })} />
            </div>
          ))}
        </div>
        <div className={s.side}>
          {kind === "design" && (
            <>
              <div className={s.sideBox}>
                <h4>Review</h4>
                <span>{doc?.approvedAt ? "Agreed. Build it." : doc?.comments ? "Your mentor commented." : doc?.submittedAt ? "Sent to your mentor. Comments arrive in a minute." : "Write it, then send it to your mentor before you build."}</span>
                <button className={p.primary} disabled={!filled || busy || Boolean(doc?.approvedAt)} onClick={async () => { setBusy(true); await submitDesign(ctx); setBusy(false); nav.toast("Sent to your mentor for comments."); }}><Send size={14} />{doc?.comments ? "Send the revised doc" : "Send to your mentor"}</button>
                {!filled && <span className={s.muted} style={{ fontSize: 12 }}>Every section needs a few words first.</span>}
              </div>
              {doc?.comments && (
                <div className={s.comments}>
                  <span className={s.row}><Person id="mentor" size={22} /><b>Your mentor</b>{doc.comments.mode === "guide" && <span className={s.muted} style={{ fontSize: 12 }}>written guidance</span>}</span>
                  <Rich text={doc.comments.text} />
                  {!doc.approvedAt && <button className={p.secondary} onClick={() => dispatch({ type: "doc", doc: "design", patch: { approvedAt: Date.now() } })}><CheckCircle2 size={14} />I&apos;ve settled these comments</button>}
                </div>
              )}
            </>
          )}
          {kind === "postmortem" && (
            <div className={s.sideBox}>
              <h4>Postmortem</h4>
              <span>{doc?.signedAt ? "Signed. It goes to the whole team." : doc?.drafted ? "Your mentor drafted it from your notes. Make it true, then sign it." : "Your mentor drafts it from your incident notes, your chat with him and the timeline."}</span>
              {!doc?.drafted && <button className={p.primary} disabled={busy} onClick={async () => { setBusy(true); await draftPostmortem(ctx, timeline()); setBusy(false); }}><Sparkles size={14} />{busy ? "Drafting" : "Draft with your mentor"}</button>}
              {doc?.drafted && !doc.signedAt && <button className={p.primary} disabled={!filled} onClick={() => dispatch({ type: "doc", doc: "postmortem", patch: { signedAt: Date.now() } })}><PenLine size={14} />Sign the postmortem</button>}
              <span className={s.muted} style={{ fontSize: 12 }}>Blameless: describe what in the process let this through, never who.</span>
            </div>
          )}
          {(kind === "release" || kind === "demo") && (
            <div className={s.sideBox}>
              <h4>{kind === "release" ? "Release notes" : "Demo"}</h4>
              <span>{doc?.submittedAt ? "Shared with the team." : kind === "release" ? "Written for students and employers. Look at your merged pull requests in My work." : "Pick your most important change. Your manager reads this before your final one to one."}</span>
              <button className={p.primary} disabled={!filled || Boolean(doc?.submittedAt)} onClick={() => dispatch({ type: "doc", doc: kind, patch: { submittedAt: Date.now() } })}><Send size={14} />{doc?.submittedAt ? "Shared" : "Share with the team"}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
