"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlaskConical, RotateCcw, X } from "lucide-react";
import type { Design, Trial } from "@/lib/sprint/types";

export const VERDICT = { holds: ["It holds", "good"], breaks: ["It breaks", "hot"], unclear: ["Your board does not say", "sun"] } as const;

// Pick a bad situation, or invent one, and see what your design does with it.
export function Try({ tests, busy, onTry, title = "What if" }: { tests: { id: string; name: string }[]; busy: string; onTry: (x: { id?: string; what?: string }) => Promise<unknown>; title?: string }) {
  const [t, setT] = useState(""), wait = busy === "trial";
  return <section className="try stack"><h3><FlaskConical aria-hidden /> {title}</h3>
    <div className="row" style={{ gap: 8 }}>{tests.map(x => <button key={x.id} className="chip" disabled={!!busy} onClick={() => onTry({ id: x.id })}>{x.name}</button>)}</div>
    <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={async e => { e.preventDefault(); if (t.trim() && await onTry({ what: t })) setT(""); }}><input className="field" aria-label="Your own situation" placeholder="Or your own: what if the power goes out at the shop?" value={t} onChange={e => setT(e.target.value)} /><button className="btn sm" disabled={!t.trim() || !!busy}>Try it</button></form>
    {wait && <p className="soft small" role="status">Walking it through your board, step by step.</p>}
  </section>;
}

// The situation walks over the board, one part at a time, until it holds or breaks. onAt tells the
// board which part to ring.
export function Walk({ doc, trial, onAt, onClose, children }: { doc: Design; trial: Trial; onAt: (at: { part?: string; tone: string }) => void; onClose?: () => void; children?: React.ReactNode }) {
  const steps = useMemo(() => trial.steps.filter(x => doc.parts.some(p => p.id === x.part)), [trial, doc.parts]), [n, setN] = useState(0), box = useRef<HTMLDivElement>(null), over = n >= steps.length - 1, part = steps[Math.min(n, steps.length - 1)]?.part, [label, tone] = VERDICT[trial.verdict], tell = useRef(onAt);
  useEffect(() => { tell.current = onAt; });
  useEffect(() => { tell.current({ part, tone: over ? tone : "" }); }, [part, over, tone]);
  useEffect(() => { if (over) return; const t = setTimeout(() => setN(n + 1), 2300); return () => clearTimeout(t); }, [n, over]);
  return <div className="runbox stack" ref={box}>
    <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><h3 className="grow">{trial.name}</h3>{over && steps.length > 1 && <button className="ico" aria-label="Watch it again" onClick={() => setN(0)}><RotateCcw aria-hidden /></button>}{onClose && <button className="ico" aria-label="Close the test" onClick={onClose}><X aria-hidden /></button>}</div>
    <ol className="walk" aria-live="polite">{steps.slice(0, n + 1).map((x, i) => <li key={i} className={i === n && over ? tone : ""}><b>{doc.parts.find(p => p.id === x.part)?.name}</b> {x.text}</li>)}</ol>
    {over && <div className="stack" style={{ gap: 8 }}><p><span className={`tag ${tone}`}>{label}</span> <b>{trial.headline}</b></p><p>{trial.ask}</p>{children}</div>}
  </div>;
}
