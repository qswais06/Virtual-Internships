"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Character from "@/components/workplace/Character";
import type { Design, Msg, PartKind } from "@/lib/sprint/types";

export const initials = (n: string) => { const w = n.trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)![0] : "")).toUpperCase(); };
const HUES = ["#bfe3eb", "#fbe3b3", "#c9ecd5", "#cfdcfb", "#f8d2d3", "#ddd6f3"];
export const hue = (i: number) => HUES[((i % HUES.length) + HUES.length) % HUES.length];
export const Face = ({ name, i, on }: { name: string; i: number; on?: boolean }) => <span className={`face ${on ? "on" : ""}`} style={{ background: hue(i) }} title={`${name}${on ? ", here now" : ""}`}>{initials(name)}</span>;

const TOKENS = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`?)|\b(async|await|function|const|let|for|of|if|return|try|catch|throw|new|continue|SELECT|FROM|WHERE|ORDER BY|LIMIT|UPDATE|SET|JOIN|ON|RETURNING|CREATE INDEX|AND|DESC)\b/g;
function paint(line: string): ReactNode[] {
  const out: ReactNode[] = []; let last = 0;
  for (const m of line.matchAll(TOKENS)) {
    out.push(line.slice(last, m.index), <span key={m.index} className={m[1] ? "cm" : m[2] ? "st" : "kw"}>{m[0]}</span>); last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}
export function Code({ file, label, code, mark, onLine }: { file: string; label?: string; code: string; mark?: (n: number, text: string) => string; onLine?: (n: number) => void }) {
  return (
    <div className="code"><header><span>{file}</span><span>{label}</span></header><div className="lines">
      {code.split("\n").map((t, i) => {
        const cls = `ln ${mark?.(i + 1, t) ?? ""}`, body = <><span>{i + 1}</span><span>{paint(t) }{t ? "" : " "}</span></>;
        return onLine ? <button key={i} type="button" className={cls} onClick={() => onLine(i + 1)} aria-label={`Line ${i + 1}: ${t.trim() || "empty"}`}>{body}</button> : <div key={i} className={cls}>{body}</div>;
      })}
    </div></div>
  );
}
export const changed = (other: string, cls: string) => { const set = new Set(other.split("\n").map(s => s.trim())); return (_: number, t: string) => (t.trim() && !set.has(t.trim()) ? cls : ""); };

export function Talk({ msgs, me, busy, lead, empty, onReply }: { msgs: Msg[]; me: string; busy?: boolean; lead?: string[]; empty?: string; onReply?: (m: Msg) => void }) {
  const end = useRef<HTMLDivElement>(null);
  const last = msgs.at(-1)?.id;
  useEffect(() => { const b = end.current?.parentElement; if (b) b.scrollTop = b.scrollHeight; }, [last, busy, lead?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="talk" role="log" aria-live="polite">
      {lead?.map((t, i) => <div key={i} className="msg">{t}</div>)}
      {!msgs.length && empty && <p className="soft">{empty}</p>}
      {msgs.map(m => {
        const mine = m.personId === me && m.role === "student", up = m.replyTo ? msgs.find(x => x.id === m.replyTo) : null;
        return (
          <div key={m.id} className={`msg ${mine ? "me" : ""} ${m.role === "human" || m.role === "scribe" ? "human" : ""}`}>
            {(onReply || m.role === "human") && !mine && <span className="by">{m.author}</span>}
            {up && <span className="quote">Reply to {up.author}: {up.text}</span>}
            {m.text}
            {onReply && m.role === "student" && !mine && <><br /><button className="link small" type="button" onClick={() => onReply(m)}>Reply</button></>}
          </div>
        );
      })}
      {busy && <div className="msg dots" aria-label="Writing"><i /><i /><i /></div>}
      <div ref={end} />
    </div>
  );
}
export function Who({ who, title, sub, speaking, thinking }: { who: "mentor" | "manager"; title: string; sub: string; speaking?: string | number; thinking?: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (speaking === undefined) return; const a = setTimeout(() => setOn(true), 0), b = setTimeout(() => setOn(false), 3200); return () => { clearTimeout(a); clearTimeout(b); }; }, [speaking]);
  return <div className="who"><div className="pic"><Character name={who} speaking={on} thinking={thinking} /></div><div><h3>{title}</h3><p className="soft small">{sub}</p></div></div>;
}

// ── Design drawing and document
const COLS: PartKind[] = ["people", "guard", "app", "data", "outside"];
export const KIND_NAME: Record<PartKind, string> = { people: "People", guard: "In front", app: "Our programs", data: "Data", outside: "Other companies" };
const FILL: Record<PartKind, [string, string]> = { people: ["#f5f8fb", "#b9c8d6"], guard: ["#fdf1d8", "#e5a83a"], app: ["#e2f3f7", "#1a93ac"], data: ["#e9effd", "#8aa5e6"], outside: ["#fdeeee", "#e59a9c"] };
const wrap = (s: string) => { const l: string[] = [""]; for (const w of s.split(" ")) { if ((l.at(-1) + " " + w).length > 17 && l.at(-1)) l.push(w); else l[l.length - 1] = `${l.at(-1)} ${w}`.trim(); } return l.slice(0, 3); };
export function Drawing({ doc }: { doc: Design }) {
  if (!doc.parts.length) return <div className="card soft">Nothing drawn yet.</div>;
  const cols = COLS.filter(k => doc.parts.some(p => p.kind === k)), rows = Math.max(...cols.map(k => doc.parts.filter(p => p.kind === k).length));
  const W = 960, H = Math.max(240, rows * 96 + 60), cw = W / cols.length, at = new Map<string, { x: number; y: number }>();
  cols.forEach((k, c) => { const ps = doc.parts.filter(p => p.kind === k); ps.forEach((p, r) => at.set(p.id, { x: cw * c + cw / 2, y: 40 + ((H - 50) * (r + 0.5)) / ps.length })); });
  return (
    <div className="draw"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Design with ${doc.parts.map(p => p.name).join(", ")}`}>
      <defs><marker id="lxa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#7d93a6" /></marker></defs>
      {cols.map((k, c) => <text key={k} x={cw * c + cw / 2} y={20} textAnchor="middle" fill="#5b6b7b" fontSize="14" fontWeight="500">{KIND_NAME[k]}</text>)}
      {doc.links.map((l, i) => {
        const a = at.get(l.from)!, b = at.get(l.to)!, same = Math.abs(a.x - b.x) < 5, dir = b.x > a.x ? 1 : -1;
        const x1 = same ? a.x : a.x + 68 * dir, x2 = same ? b.x : b.x - 70 * dir, y1 = same ? a.y + (b.y > a.y ? 28 : -28) : a.y, y2 = same ? b.y - (b.y > a.y ? 30 : -30) : b.y;
        return <g key={i}><path d={`M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`} stroke="#a9bccb" strokeWidth="2" fill="none" markerEnd="url(#lxa)" /></g>;
      })}
      {doc.parts.map(p => { const { x, y } = at.get(p.id)!, t = wrap(p.name); return <g key={p.id}><rect x={x - 68} y={y - 28} width="136" height="56" rx="14" fill={FILL[p.kind][0]} stroke={FILL[p.kind][1]} strokeWidth="1.5" />{t.map((s, i) => <text key={i} x={x} y={y + 5 + (i - (t.length - 1) / 2) * 16} textAnchor="middle" fontSize="14" fontWeight="600" fill="#0c1b2a">{s}</text>)}</g>; })}
    </svg></div>
  );
}
export function Doc({ doc }: { doc: Design }) {
  return (
    <div className="stack">
      <Drawing doc={doc} />
      <div className="doc stack">{doc.summary && <p>{doc.summary}</p>}
      {doc.links.some(l => l.label) && <details><summary>Connections</summary><ul className="small">{doc.links.map((l, i) => <li key={i}>{doc.parts.find(p => p.id === l.from)?.name} to {doc.parts.find(p => p.id === l.to)?.name}{l.label && `: ${l.label}`}</li>)}</ul></details>}
      {doc.flow.length > 0 && <section className="sec"><h3>When someone taps Buy</h3><ol>{doc.flow.map((f, i) => <li key={i}>{i + 1}. {f}</li>)}</ol></section>}
      {doc.decisions.length > 0 && <section className="sec"><h3>Decisions</h3><ul>{doc.decisions.map((d, i) => <li key={i}><b>{d.choice}</b><br /><span className="soft">{d.why || "No reason written yet"}</span></li>)}</ul></section>}
      {doc.edgeCases.length > 0 && <section className="sec"><h3>What could go wrong</h3><ul>{doc.edgeCases.map((d, i) => <li key={i}><b>{d.what}</b><br /><span className="soft">{d.handling || "Not handled yet"}</span></li>)}</ul></section>}
      {doc.openQuestions.length > 0 && <section className="sec"><h3>Still open</h3><ul>{doc.openQuestions.map((d, i) => <li key={i}>{d}</li>)}</ul></section>}</div>
    </div>
  );
}
export function DocEditor({ doc, onSave, onClose, busy }: { doc: Design; onSave: (d: Design) => void; onClose: () => void; busy: boolean }) {
  const [d, set] = useState<Design>(() => structuredClone(doc));
  const up = <K extends "parts" | "decisions" | "edgeCases" | "links">(k: K, i: number, v: Partial<Design[K][number]>) => set(x => ({ ...x, [k]: x[k].map((r, j) => (j === i ? { ...r, ...v } : r)) }));
  const drop = (k: "parts" | "decisions" | "edgeCases" | "links", i: number) => set(x => ({ ...x, [k]: x[k].filter((_, j) => j !== i) }));
  const del = (k: "parts" | "decisions" | "edgeCases" | "links", i: number) => <button type="button" className="btn alt sm" onClick={() => drop(k, i)}>Remove</button>;
  return (
    <div className="card stack">
      <div className="row"><h2 className="grow">Edit the design</h2><button className="btn alt sm" type="button" onClick={onClose}>Cancel</button><button className="btn sm" type="button" disabled={busy} onClick={() => onSave(d)}>Save</button></div>
      <label>Summary<textarea className="field" rows={2} value={d.summary} onChange={e => set({ ...d, summary: e.target.value })} /></label>
      <section className="sec"><h3>Parts</h3>{d.parts.map((p, i) => <div key={i} className="er"><input className="field" aria-label="Part name" value={p.name} onChange={e => up("parts", i, { name: e.target.value })} /><select className="field" aria-label="Part type" value={p.kind} onChange={e => up("parts", i, { kind: e.target.value as PartKind })}>{COLS.map(k => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select>{del("parts", i)}</div>)}
        <button type="button" className="btn alt sm" onClick={() => set({ ...d, parts: [...d.parts, { id: `p${Date.now()}`, name: "", kind: "app" }] })}>Add a part</button></section>
      <section className="sec"><h3>Connections</h3>{d.links.map((l, i) => <div key={i} className="er" style={{ gridTemplateColumns: "1fr 1fr 1fr auto" }}>{(["from", "to"] as const).map(k => <select key={k} className="field" aria-label={k === "from" ? "From" : "To"} value={l[k]} onChange={e => up("links", i, { [k]: e.target.value })}>{d.parts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>)}<input className="field" aria-label="What moves" value={l.label} onChange={e => up("links", i, { label: e.target.value })} />{del("links", i)}</div>)}
        {d.parts.length > 1 && <button type="button" className="btn alt sm" onClick={() => set({ ...d, links: [...d.links, { from: d.parts[0].id, to: d.parts[1].id, label: "" }] })}>Add a connection</button>}</section>
      <section className="sec"><h3>When someone taps Buy</h3><textarea className="field" aria-label="Steps, one per line" rows={5} value={d.flow.join("\n")} onChange={e => set({ ...d, flow: e.target.value.split("\n") })} /><p className="soft small">One step on each line</p></section>
      <section className="sec"><h3>Decisions</h3>{d.decisions.map((r, i) => <div key={i} className="er"><input className="field" aria-label="Decision" value={r.choice} onChange={e => up("decisions", i, { choice: e.target.value })} /><input className="field" aria-label="Reason" placeholder="Why?" value={r.why} onChange={e => up("decisions", i, { why: e.target.value })} />{del("decisions", i)}</div>)}
        <button type="button" className="btn alt sm" onClick={() => set({ ...d, decisions: [...d.decisions, { choice: "", why: "" }] })}>Add a decision</button></section>
      <section className="sec"><h3>What could go wrong</h3>{d.edgeCases.map((r, i) => <div key={i} className="er"><input className="field" aria-label="Problem" value={r.what} onChange={e => up("edgeCases", i, { what: e.target.value })} /><input className="field" aria-label="How it is handled" placeholder="How do you handle it?" value={r.handling} onChange={e => up("edgeCases", i, { handling: e.target.value })} />{del("edgeCases", i)}</div>)}
        <button type="button" className="btn alt sm" onClick={() => set({ ...d, edgeCases: [...d.edgeCases, { what: "", handling: "" }] })}>Add a problem</button></section>
    </div>
  );
}
