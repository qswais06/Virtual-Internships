"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Design, PartKind } from "@/lib/sprint/types";
import { AutoDrawn, drawDesign } from "./pen";

export const initials = (n: string) => { const w = n.replace(/\(.*\)/, "").trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)![0] : "")).toUpperCase(); };
const HUES = ["#bfe3eb", "#fbe3b3", "#c9ecd5", "#cfdcfb", "#f8d2d3", "#ddd6f3"];
export const hue = (i: number) => HUES[((i % HUES.length) + HUES.length) % HUES.length];
export const Face = ({ name, i, on }: { name: string; i: number; on?: boolean }) => <span className={`face ${on ? "on" : ""}`} style={{ background: hue(i) }} title={`${name}${on ? ", here now" : ""}`}>{initials(name)}</span>;

const TOKENS = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`?)|\b(async|await|function|const|let|for|of|if|return|try|catch|throw|new|continue|SELECT|FROM|WHERE|ORDER BY|LIMIT|UPDATE|SET|JOIN|ON|RETURNING|CREATE INDEX|AND|DESC)\b/g;
export function paint(line: string): ReactNode[] {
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

// ── Design drawing and document
const COLS: PartKind[] = ["people", "guard", "app", "data", "outside"];
export const KIND_NAME: Record<PartKind, string> = { people: "People", guard: "In front", app: "Our programs", data: "Data", outside: "Other companies" };
// The design in the same hand as the lesson drawings. It draws itself again when it changes.
export function useDrawn(doc: Design) { const key = JSON.stringify([doc.parts, doc.links]); return useMemo(() => drawDesign(doc), [key]); } // eslint-disable-line react-hooks/exhaustive-deps
export function Drawing({ doc, still }: { doc: Design; still?: boolean }) {
  const d = useDrawn(doc);
  return doc.parts.length ? <div className="draw"><AutoDrawn list={d.list} h={d.h} still={still} label={`Design with ${doc.parts.map(p => p.name).join(", ")}`} /></div> : <div className="draw soft">Nothing drawn yet.</div>;
}
export type Piece = { by: string; title: string; body: string };
export function Lists({ doc, onBring }: { doc: Design; onBring?: (p: Omit<Piece, "by">) => void }) {
  const bring = (title: string, body: string) => onBring && <button className="link small" onClick={() => onBring({ title, body })}>Bring it up in the chat</button>;
  return <div className="doc stack">{doc.summary && <p>{doc.summary}</p>}
    {doc.decisions.length > 0 && <section className="sec"><h3>Decisions</h3><ul>{doc.decisions.map((d, i) => <li key={i}><b>{d.choice}</b><br /><span className="soft">{d.why || "No reason written yet"}</span>{onBring && <br />}{bring(d.choice, d.why)}</li>)}</ul></section>}
    {doc.edgeCases.length > 0 && <section className="sec"><h3>What could go wrong</h3><ul>{doc.edgeCases.map((d, i) => <li key={i}><b>{d.what}</b><br /><span className="soft">{d.handling || "Not handled yet"}</span>{onBring && <br />}{bring(d.what, d.handling)}</li>)}</ul></section>}
    {doc.flow.length > 0 && <section className="sec"><h3>When someone taps Buy</h3><ol>{doc.flow.map((f, i) => <li key={i}>{i + 1}. {f}</li>)}</ol></section>}
    {doc.openQuestions.length > 0 && <section className="sec"><h3>Still open</h3><ul>{doc.openQuestions.map((d, i) => <li key={i}>{d}</li>)}</ul></section>}
    {doc.links.some(l => l.label) && <details><summary>What moves between the parts</summary><ul className="small">{doc.links.map((l, i) => <li key={i}>{doc.parts.find(p => p.id === l.from)?.name} to {doc.parts.find(p => p.id === l.to)?.name}{l.label && `: ${l.label}`}</li>)}</ul></details>}</div>;
}
export const Doc = ({ doc, still }: { doc: Design; still?: boolean }) => <div className="stack"><Drawing doc={doc} still={still} /><Lists doc={doc} /></div>;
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
