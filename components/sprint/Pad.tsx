"use client";
import { useEffect, useRef, useState } from "react";
import { PencilLine, X } from "lucide-react";
import type { Note, StudentState } from "@/lib/sprint/types";
import type { Act } from "./mentor";

type Row = Note & { key: number };
const EMPTY: Note = { text: "" };

// The notebook belongs to the student. Nothing is ever written into it for them. When they ask,
// one started line is finished with what the owner really said, and they decide if it stays.
export function Pad({ s, act, big }: { s: StudentState; act: Act; big?: boolean }) {
  const lock = s.designDone, next = useRef(1000), [rows, setRows] = useState<Row[]>(() => (s.pad.length || lock ? s.pad : [EMPTY]).map((n, i) => ({ ...n, key: i }))), [at, setAt] = useState<number | null>(null);
  const [tip, setTip] = useState<{ key: number; text?: string; ask?: string } | null>(null), [wait, setWait] = useState(""), [points, setPoints] = useState<string[] | null>(null);
  const box = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), latest = useRef(rows), dirty = useRef(false), go = useRef<{ key: number; end: boolean } | null>(null), spoken = s.messages.some(m => m.thread === "client" && m.role === "student");
  const flush = useRef(() => {});
  useEffect(() => { flush.current = () => { clearTimeout(timer.current); if (!dirty.current) return; dirty.current = false; void act("pad", { pad: latest.current.map(n => ({ text: n.text, head: n.head, help: n.help })) }); }; });
  useEffect(() => () => flush.current(), []);
  useEffect(() => { const g = go.current; if (!g) return; go.current = null; const el = box.current?.querySelector<HTMLTextAreaElement>(`[data-k="${g.key}"]`); el?.focus(); const p = g.end ? el!.value.length : 0; el?.setSelectionRange(p, p); });
  const put = (r: Row[]) => { latest.current = r; dirty.current = true; setRows(r); clearTimeout(timer.current); timer.current = setTimeout(() => flush.current(), 700); };
  const write = (i: number, v: string) => {
    const r = [...rows], me = r[i]; if (tip?.key === me.key) setTip(null);
    if (v.includes("\n")) { const parts = v.split(/\n+/); r.splice(i, 1, { ...me, text: parts[0] }, ...parts.slice(1).map(text => ({ text, key: next.current++ }))); go.current = { key: r[i + parts.length - 1].key, end: true }; put(r); return; }
    r[i] = v.startsWith("# ") ? { ...me, head: true, text: v.slice(2) } : { ...me, text: v }; put(r);
  };
  const keys = (e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    const el = e.currentTarget, me = rows[i], to = (n: number, end = true) => { const x = rows[n]; if (!x) return; e.preventDefault(); go.current = { key: x.key, end }; setAt(x.key); };
    if (e.key === "Enter") { e.preventDefault(); const k = el.selectionStart, r = [...rows], n = { text: me.text.slice(k), key: next.current++ }; r.splice(i, 1, { ...me, text: me.text.slice(0, k) }, n); go.current = { key: n.key, end: false }; put(r); }
    if (e.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0) { if (me.head) { e.preventDefault(); put(rows.map((x, j) => (j === i ? { ...x, head: false } : x))); } else if (!me.text && rows.length > 1) { e.preventDefault(); const to2 = rows[i - 1] ?? rows[i + 1]; go.current = { key: to2.key, end: true }; put(rows.filter((_, j) => j !== i)); } }
    if (e.key === "ArrowUp" && el.selectionStart === 0) to(i - 1); if (e.key === "ArrowDown" && el.selectionStart === el.value.length) to(i + 1);
  };
  const finish = async (n: Row) => { setTip(null); setPoints(null); setWait(`k${n.key}`); const v = await act("help", { text: n.text }); setWait(""); if (v?.result?.help) setTip({ key: n.key, ...v.result.help }); };
  const missed = async () => { flush.current(); setTip(null); setWait("all"); const v = await act("missed"); setWait(""); if (v?.result?.points) setPoints(v.result.points); };
  return <div className={`pad ${big ? "big2" : ""}`} ref={box}><h2>Your notebook</h2>
    {lock ? <ul>{rows.map(n => <li key={n.key} className={n.head ? "head" : ""}>{n.topic && <b>{n.topic}. </b>}{n.text}</li>)}{!rows.length && <li>You wrote nothing down.</li>}</ul>
      : <ul>{rows.map((n, i) => <li key={n.key} className={n.head ? "head" : ""}>
        <textarea data-k={n.key} rows={1} aria-label={`Line ${i + 1}`} value={n.text} maxLength={400} placeholder={rows.length === 1 ? "What do you want to remember?" : ""} onChange={e => write(i, e.target.value)} onKeyDown={e => keys(e, i)} onFocus={() => setAt(n.key)} />
        {spoken && !n.head && n.text.trim().length > 2 && (at === n.key || wait === `k${n.key}`) && tip?.key !== n.key && <button className="finish" disabled={!!wait} onClick={() => finish(n)}><PencilLine aria-hidden /> {wait === `k${n.key}` ? "Looking" : "Finish this line"}</button>}
        {tip?.key === n.key && <div className="tip">{tip.text ? <><p className="hand">{tip.text}</p><div className="row"><button className="btn sm" onClick={() => { put(rows.map(x => (x.key === n.key ? { ...x, text: tip.text!, help: true } : x))); setTip(null); }}>Use it</button><button className="link small" onClick={() => setTip(null)}>Keep mine</button></div></> : <div className="row" style={{ flexWrap: "nowrap" }}><p className="grow">{tip.ask}</p><button className="ico slim" aria-label="Close" onClick={() => setTip(null)}><X aria-hidden /></button></div>}</div>}
      </li>)}</ul>}
    {!lock && <button className="rest" tabIndex={-1} aria-hidden onClick={() => { const l = rows.at(-1)!; if (!l.text) { go.current = { key: l.key, end: true }; setAt(l.key); setRows([...rows]); return; } const n = { text: "", key: next.current++ }; go.current = { key: n.key, end: false }; put([...rows, n]); }} />}
    {points && <div className="tip">{points.length ? <ul className="plainlist">{points.map(p => <li key={p}>{p}</li>)}</ul> : <p>Nothing important is missing from what they told you so far.</p>}<button className="link small" onClick={() => setPoints(null)}>Okay</button></div>}
    {!lock && <div className="padfoot"><span className="soft small">Only you write here. Start a line with # for a heading.</span>{spoken && rows.some(n => n.text.trim()) && <button className="link small" disabled={!!wait} onClick={missed}>{wait === "all" ? "Comparing with the call" : "Did I miss something?"}</button>}</div>}
  </div>;
}
