"use client";
import { Clock, FileText, Smartphone, Table2, TerminalSquare, Wallet } from "lucide-react";
import type { Attachment } from "../content/tickets";
import s from "../tech.module.css";

// What a teammate sent: a table, a note, a log, or a phone screenshot.
export default function AttachmentView({ a }: { a: Attachment }) {
  if (a.kind === "table") return (
    <div className={s.attach}>
      <div className={s.attachHead}><Table2 size={14} />{a.title}</div>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr>{a.columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{a.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} dir="auto">{String(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {a.note && <div className={s.attachNote}>{a.note}</div>}
    </div>
  );
  if (a.kind === "text") return (
    <div className={s.attach}>
      <div className={s.attachHead}><FileText size={14} />{a.title}</div>
      <div className={s.attachBody} dir="auto">{a.body}</div>
    </div>
  );
  if (a.kind === "log") return (
    <div className={s.attach}>
      <div className={s.attachHead}><TerminalSquare size={14} />{a.title}</div>
      <div className={`${s.logLines} ${s.mono}`}>{a.lines.map((l, i) => <div key={i}>{l}</div>)}</div>
    </div>
  );
  return (
    <div className={s.attach}>
      <div className={s.attachHead}><Smartphone size={14} />{a.title}</div>
      <div className={s.shot}>
        <div><span>{a.time}</span><span>Balesh</span></div>
        <div style={{ padding: 8 }}>
          <div className={s.jobCard}>
            <div className={s.jobText}>
              <strong>{a.card.title}</strong>
              <span>{a.card.company}</span>
            </div>
            <div className={s.jobFoot}>
              <span className={s.pill} data-kind="pay" data-err={a.card.warn ? "true" : undefined}><Wallet size={11} />{a.card.stipend}</span>
              <span className={s.pill} data-kind={/today|tomorrow/i.test(a.card.badge) ? "soon" : "time"}><Clock size={11} />{a.card.badge}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
