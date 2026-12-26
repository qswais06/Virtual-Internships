"use client";
import { useEffect, useMemo, useState } from "react";
import { Pin } from "lucide-react";
import { INCIDENT, attempts, clockLabel, errorSeries, incidentLogs, type LogLine } from "../content/logs";
import { authorName } from "../content/people";
import { clock, newId, useStore } from "../store";
import { useNav } from "../nav";
import { simNow } from "../selectors";
import a from "../../internship/app.module.css";
import p from "../../internship/panel.module.css";
import s from "../tech.module.css";

const W = 760, H = 190, PAD = 28;

// Production on the morning of day 7: checkout errors, logs and deploys. Time runs from 09:40
// when the intern first opens this view. After their fix merges, new log lines come from the
// code they shipped.
export default function Observe({ embedded = false }: { embedded?: boolean }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const [now, setNow] = useState(clock);
  const [level, setLevel] = useState("");
  const [service, setService] = useState("");
  const [text, setText] = useState("");
  const [after, setAfter] = useState<Record<string, number | null>>({});

  useEffect(() => { if (!state.incident.openedAt) dispatch({ type: "incident", patch: { openedAt: clock() } }); }, [state.incident.openedAt, dispatch]);
  useEffect(() => { dispatch({ type: "seen", keys: ["observe"] }); }, [dispatch]);
  useEffect(() => { const t = window.setInterval(() => setNow(clock()), 5000); return () => window.clearInterval(t); }, []);

  const sim = simNow(state, now);
  const fixedAt = state.incident.fixedAt ?? null;

  // The fixed code's real amounts, for the log lines after the fix.
  useEffect(() => {
    if (fixedAt === null || !nav.sandbox) return;
    let live = true;
    (async () => {
      const out: Record<string, number | null> = {};
      for (const plan of ["monthly", "semester"]) {
        const r = await nav.sandbox!.call<{ ok: boolean; amount: number | null }>(state.repo.main, "checkout", { planId: plan, code: "UJ15", now: "2026-10-12T10:00:00+03:00" });
        out[plan] = r.value?.ok ? r.value.amount : null;
      }
      if (live) setAfter(out);
    })();
    return () => { live = false; };
  }, [fixedAt, nav.sandbox, state.repo.main]);

  const all = useMemo(() => incidentLogs(), []);
  const lines = useMemo(() => {
    const base = all.filter(l => l.t <= sim && !(fixedAt !== null && l.t >= fixedAt && (l.service === "billing" || l.service === "api")));
    if (fixedAt === null) return base;
    const post: LogLine[] = [{ id: "fix-deploy", t: fixedAt, level: "INFO", service: "deploy", msg: `deploy #${state.incident.fixPr ?? "?"} by ${state.incident.fixedBy === "swais" ? "swais" : "you"}: promo discount rounded to whole fils` }];
    for (const at of attempts().filter(x => x.t >= fixedAt && x.t <= sim)) {
      const amount = at.code === "UJ15" ? after[at.plan] : at.code ? Math.round(({ monthly: 4990, semester: 19990 }[at.plan]) * (1 - ({ PSUT20: 20, YU10: 10 } as Record<string, number>)[at.code] / 100)) : { monthly: 4990, semester: 19990 }[at.plan];
      post.push({ id: `post-${at.req}`, t: at.t, level: "INFO", service: "api", msg: `POST /premium/checkout plan=${at.plan} code=${at.code ?? "none"}` });
      post.push(amount === null || amount === undefined
        ? { id: `post-e-${at.req}`, t: at.t + 1, level: "ERROR", service: "billing", msg: `checkout failed plan=${at.plan} code=${at.code} after the fix: check the merged code` }
        : { id: `post-ok-${at.req}`, t: at.t + 1, level: "INFO", service: "billing", msg: `checkout ok plan=${at.plan} code=${at.code ?? "none"} amount=${amount}` });
    }
    return [...base, ...post].sort((x, y) => x.t - y.t);
  }, [all, sim, fixedAt, after, state.incident.fixPr, state.incident.fixedBy]);

  const filtered = lines.filter(l => (!level || l.level === level) && (!service || l.service === service) && (!text.trim() || l.msg.toLowerCase().includes(text.trim().toLowerCase()))).slice(-400).reverse();
  const series = errorSeries(fixedAt).filter(b => b.t <= sim);
  const max = Math.max(4, ...series.map(b => b.attempts));
  const x = (t: number) => PAD + ((t - INCIDENT.from) / (INCIDENT.to - INCIDENT.from)) * (W - PAD * 2);
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2);
  const bw = ((W - PAD * 2) / ((INCIDENT.to - INCIDENT.from) / 300)) * 0.8;
  const pinned = new Set(state.notes.filter(n => n.ticket === "INC-7").map(n => n.quote));
  const state3 = fixedAt === null ? "investigating" : sim - fixedAt < 600 ? "monitoring" : "resolved";
  const deploys = [...state.repo.commits].reverse().slice(0, 6);
  const fixLabel = state.incident.fixedBy === "swais" ? "Qais's fix" : "your fix";
  const markers = [{ t: INCIDENT.deploy, label: "#66 promo flag on" }, { t: INCIDENT.email, label: "UJ email" }, ...(fixedAt !== null ? [{ t: fixedAt, label: fixLabel }] : [])];

  return (
    <div className={embedded ? undefined : a.page}>
      {embedded ? <p className={s.muted} style={{ margin: "0 0 8px", fontSize: 12.5 }}>Production · Monday 12 October · {clockLabel(sim, false)} in Amman</p> : <div className={a.pageHead}><div><p className={a.eyebrow}>Production · Monday 12 October · {clockLabel(sim, false)} in Amman</p><h1 className={a.h1}>Observability</h1><p className={a.lede}>What students are hitting right now: checkout attempts and failures, logs from every service, and what was deployed when.</p></div></div>}
      <div className={s.status} data-state={state3} data-tour="incident-status">
        <strong>INC-7 · Premium checkout failures</strong>
        <span>{state3 === "investigating" ? "Investigating. Errors since 09:01." : state3 === "monitoring" ? `Fix deployed at ${clockLabel(fixedAt!, false)}. Monitoring.` : "Resolved. No checkout errors since the fix."}</span>
        <span className={s.grow} />
        {!embedded && <button className={p.secondary} onClick={() => nav.go({ name: "tickets", ticket: "INC-7" })}>Incident notes ({state.notes.filter(n => n.ticket === "INC-7").length})</button>}
      </div>

      <div className={s.chart} data-tour="error-chart">
        <div className={s.row} style={{ marginBottom: 6 }}><strong style={{ fontSize: 14 }}>Premium checkouts every 5 minutes</strong><span className={s.tag}>attempts</span><span className={`${s.tag} ${s.tagRed}`}>failed</span></div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Checkout attempts and failures over the morning">
          <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="#CBD5DD" />
          {series.map(b => (
            <g key={b.t}>
              <rect x={x(b.t)} y={y(b.attempts)} width={bw} height={H - PAD - y(b.attempts)} fill="#C9DCE6" rx={2} />
              {b.errors > 0 && <rect x={x(b.t)} y={y(b.errors)} width={bw} height={H - PAD - y(b.errors)} fill="#E5484D" rx={2} />}
            </g>
          ))}
          {markers.map((m, i) => (
            <g key={m.label}>
              <line x1={x(m.t)} x2={x(m.t)} y1={8 + i * 12} y2={H - PAD} stroke={m.label === fixLabel ? "#1BAF7A" : "#0C1B2A"} strokeDasharray="3 3" />
              <text x={x(m.t) + 4} y={16 + i * 12} fontSize="10.5" fill="#33414E">{m.label}</text>
            </g>
          ))}
          <line x1={x(sim)} x2={x(sim)} y1={PAD} y2={H - PAD} stroke="#2A78D6" />
          {[7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11].map(hh => <text key={hh} x={x(hh * 3600)} y={H - 10} fontSize="10" fill="#6B7884" textAnchor="middle">{clockLabel(hh * 3600, false)}</text>)}
        </svg>
      </div>

      <div className={s.detail} style={{ marginTop: 16, ...(embedded ? { gridTemplateColumns: "1fr" } : {}) }}>
        <div className={s.logs} data-tour="logs">
          <div className={s.logFilters}>
            <label>Level<select value={level} onChange={e => setLevel(e.target.value)} aria-label="Level"><option value="">All</option><option>ERROR</option><option>WARN</option><option>INFO</option></select></label>
            <label>Service<select value={service} onChange={e => setService(e.target.value)} aria-label="Service"><option value="">All</option>{["web", "api", "billing", "search", "mail", "deploy"].map(x => <option key={x}>{x}</option>)}</select></label>
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Filter text, for example UJ15" aria-label="Filter log text" />
            <span style={{ color: "#8FA3B1", fontSize: 12, marginLeft: "auto" }}>{filtered.length} lines, newest first</span>
          </div>
          <div className={`${s.logList} ${s.mono}`}>
            {filtered.map(l => {
              const quote = `${clockLabel(l.t)} ${l.level} ${l.service} ${l.msg}`;
              return (
                <div key={l.id} className={s.logLine} data-level={l.level} data-pinned={pinned.has(quote) ? "true" : undefined}>
                  <span>{clockLabel(l.t)}</span><span>{l.level}</span><span>{l.service}</span><span dir="auto">{l.msg}</span>
                  <button aria-label="Pin this line to INC-7" title="Pin to INC-7" onClick={() => { if (!pinned.has(quote)) { dispatch({ type: "note", note: { id: newId("n"), ticket: "INC-7", kind: "log", quote, source: "Logs", note: "", at: clock(), day: state.day } }); nav.toast("Pinned to INC-7."); } }}><Pin size={12} /></button>
                </div>
              );
            })}
          </div>
        </div>
        <div className={s.panel}>
          <h3>Recent deploys to main</h3>
          <div className={s.deploys}>
            {deploys.map(c => <div key={c.id + c.message} className={s.deploy}><span className={s.muted}>{c.when}</span><span><b>{c.message}</b><br /><span className={s.muted}>{authorName(c.author)}</span></span></div>)}
          </div>
          <button className={p.linkButton} onClick={() => nav.go({ name: "pulls" })}>Open history and diffs</button>
        </div>
      </div>
    </div>
  );
}
