"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlaskConical, RotateCcw, X } from "lucide-react";
import type { Design, Trial } from "@/lib/sprint/types";
import { useDrawn } from "./bits";
import { AutoDrawn } from "./pen";

export const VERDICT = { holds: ["It holds", "good"], breaks: ["It breaks", "hot"], unclear: ["Your design does not say", "sun"] } as const;

// Pick a bad situation, or invent one, and see what your design does with it.
export function Try({ tests, busy, onTry, title = "Test it" }: { tests: { id: string; name: string }[]; busy: string; onTry: (x: { id?: string; what?: string }) => Promise<unknown>; title?: string }) {
  const [t, setT] = useState(""), wait = busy === "trial";
  return <section className="try stack"><h3><FlaskConical aria-hidden /> {title}</h3>
    <div className="row" style={{ gap: 8 }}>{tests.map(x => <button key={x.id} className="chip" disabled={!!busy} onClick={() => onTry({ id: x.id })}>{x.name}</button>)}</div>
    <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={async e => { e.preventDefault(); if (t.trim() && await onTry({ what: t })) setT(""); }}><input className="field" aria-label="Your own situation" placeholder="Or your own: what if the power goes out at the shop?" value={t} onChange={e => setT(e.target.value)} /><button className="btn sm" disabled={!t.trim() || !!busy}>Try it</button></form>
    {wait && <p className="soft small" role="status">Walking it through your design, step by step.</p>}
  </section>;
}

// The situation walks through the drawing, one part at a time, until it holds or breaks.
export function Run({ doc, trial, onClose, children }: { doc: Design; trial: Trial; onClose?: () => void; children?: React.ReactNode }) {
  const d = useDrawn(doc), steps = useMemo(() => trial.steps.filter(x => d.spots[x.part]), [trial, d]), [n, setN] = useState(0), box = useRef<HTMLDivElement>(null), over = n >= steps.length - 1, cur = steps[Math.min(n, steps.length - 1)], spot = cur && d.spots[cur.part];
  useEffect(() => { if (over) return; const t = setTimeout(() => setN(n + 1), 2300); return () => clearTimeout(t); }, [n, over]);
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, []);
  const [label, tone] = VERDICT[trial.verdict], ink = trial.verdict === "holds" ? "#15803d" : trial.verdict === "breaks" ? "#c93a40" : "#a86808";
  return <div className="runbox stack" ref={box}>
    <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><h3 className="grow">{trial.name}</h3>{over && steps.length > 1 && <button className="ico" aria-label="Watch it again" onClick={() => setN(0)}><RotateCcw aria-hidden /></button>}{onClose && <button className="ico" aria-label="Close the test" onClick={onClose}><X aria-hidden /></button>}</div>
    <div className="draw"><AutoDrawn list={d.list} h={d.h} still label={`${trial.name}. ${trial.headline}`}>{spot && <g style={{ transform: `translate(${spot.x}px, ${spot.y}px)`, transition: "transform .9s cubic-bezier(.5,.1,.3,1)" }}><rect x={-spot.w / 2 - 14} y={-spot.h / 2 - 14} width={spot.w + 28} height={spot.h + 28} rx="22" fill="none" stroke={over ? ink : "#1a93ac"} strokeWidth="5" className="pulse" /></g>}</AutoDrawn></div>
    <ol className="walk" aria-live="polite">{steps.slice(0, n + 1).map((x, i) => <li key={i} className={i === n && over ? tone : ""}><b>{doc.parts.find(p => p.id === x.part)?.name}</b> {x.text}</li>)}</ol>
    {over && <div className="stack" style={{ gap: 8 }}><p><span className={`tag ${tone}`}>{label}</span> <b>{trial.headline}</b></p><p>{trial.ask}</p>{children}</div>}
  </div>;
}
