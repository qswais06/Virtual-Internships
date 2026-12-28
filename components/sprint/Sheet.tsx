"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Hand, Highlighter, MessageCircle, PenLine, Play, StickyNote, Trash2 } from "lucide-react";
import type { Beat, Block, Chapter, Fig, Margin, Msg } from "@/lib/sprint/types";
import { paint } from "./bits";
import { SketchView } from "./mentor";
import { AutoDrawn, drawFig } from "./pen";
import type { Player } from "./player";

export type Asked = { ch: string; on: string; a: number; z: number; text: string };
type Pick = Asked & { x: number; y: number; own?: string };
const marksFor = (beats: Beat[], id: string) => beats.flatMap((b, n) => b.marks.filter(m => m.on === id).map(m => ({ ...m, n })));

// A drawing on the page. It draws itself when the student gets there.
function Figure({ fig }: { fig: Fig }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(false), [list] = useState(() => drawFig(fig)), h = fig.h ?? 300;
  useEffect(() => { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { setSeen(true); o.disconnect(); } }, { threshold: 0.5 }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  return <div className="fig" ref={box}>{seen ? <AutoDrawn list={list} h={h} label={fig.t} /> : <svg viewBox={`0 0 960 ${h}`} role="img" aria-label={fig.t} />}</div>;
}

// The student's own words next to a passage. Nobody fills them in for them.
function Sticky({ m, fresh, answer, onChange, onDrop }: { m: Margin; fresh: boolean; answer?: Msg; onChange: (note: string) => void; onDrop: () => void }) {
  const [t, setT] = useState(m.note), timer = useRef(0), last = useRef(m.note), cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });
  const save = (v: string) => { clearTimeout(timer.current); if (v !== last.current) { last.current = v; cb.current(v); } };
  return <div className="sticky" id={`note-${m.id}`}>
    <p className="soft small quote">{m.text.length > 90 ? `${m.text.slice(0, 88).trimEnd()}...` : m.text}</p>
    <textarea aria-label="Your note" autoFocus={fresh} rows={1} maxLength={600} value={t} placeholder="Write it in your own words" onChange={e => { const v = e.target.value; setT(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => save(v), 900); }} onBlur={() => save(t)} />
    {answer && <div className="said2"><p><b>Your mentor</b><br />{answer.text}</p>{Boolean(answer.meta.sketch) && <SketchView sketch={answer.meta.sketch as never} label={answer.text} still />}</div>}
    <button className="ico slim" aria-label="Remove this note and its highlight" onClick={onDrop}><Trash2 aria-hidden /></button>
  </div>;
}

const letter = (el: Element, node: Node, off: number) => { const r = document.createRange(); r.selectNodeContents(el); r.setEnd(node, off); return r.toString().length; };
const home = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>("[data-t]") ?? null;

// ── The page: what it says, what the mentor highlights while talking, and what the student marks
export function Sheet({ page, beats, title, goal, player, base, at, on, marks, messages, onMarks, onPlay, onAsk }: {
  at: number; page: Chapter; beats: Beat[]; title: string; goal: string; player: Player; base: number; on?: string; marks: Margin[]; messages: Msg[];
  onMarks: (m: Margin[]) => void; onPlay: (n: number) => void; onAsk: (p: Asked, want?: "draw" | "explain") => void;
}) {
  const box = useRef<HTMLElement>(null), [far, setFar] = useState(at), [peek, setPeek] = useState(false), [pick, setPick] = useState<Pick | null>(null), [writing, setWriting] = useState("");
  if (at > far) setFar(at);
  const mine = marks.filter(m => m.ch === page.id), blocks = page.blocks;
  // the highlighter: everything said so far stays marked, the sentence being said is marked as you hear it
  useEffect(() => player.subscribe((b, t) => { for (const el of box.current?.querySelectorAll<HTMLElement>("[data-n]") ?? []) { const n = base + Number(el.dataset.n), a = Number(el.dataset.at), p = b > n ? 1 : b < n ? 0 : Math.max(0, Math.min(1, (t - a) / Number(el.dataset.d))); el.style.setProperty("--p", `${p * 100}%`); el.classList.toggle("inked", p > 0); } }), [player, base, page, marks]);
  useEffect(() => {
    const up = (e: Event) => { if ((e.target as Element | null)?.closest?.(".marker,.own,.sticky")) return; setTimeout(() => {
      const s = getSelection(), r = s?.rangeCount ? s.getRangeAt(0) : null, el = r && !r.collapsed ? home(r.startContainer) : null, sheet = box.current, b = el && sheet?.contains(el) ? blocks.find(x => x.id === el.dataset.t) : null;
      if (!r || !el || !b || !sheet) { setPick(null); return; }
      let a = letter(el, r.startContainer, r.startOffset), z = Math.min(b.t.length, home(r.endContainer) === el ? letter(el, r.endContainer, r.endOffset) : b.t.length);
      while (a < z && /\s/.test(b.t[a])) a++; while (z > a && /\s/.test(b.t[z - 1])) z--;
      if (z - a < 3) { setPick(null); return; }
      const q = r.getBoundingClientRect(), o = sheet.getBoundingClientRect();
      setPick({ ch: page.id, on: b.id, a, z, text: b.t.slice(a, z).slice(0, 600), x: Math.max(200, Math.min(o.width - 200, q.left - o.left + q.width / 2)), y: q.top - o.top });
    }, 0); };
    document.addEventListener("pointerup", up); document.addEventListener("keyup", up); return () => { document.removeEventListener("pointerup", up); document.removeEventListener("keyup", up); };
  }, [blocks, page.id]);
  const done = () => { setPick(null); getSelection()?.removeAllRanges(); };
  const mark = (p: Pick, note: boolean) => { const old = mine.find(m => m.id === p.own), id = old?.id ?? crypto.randomUUID(); if (!old) onMarks([...marks, { id, ch: p.ch, on: p.on, a: p.a, z: p.z, text: p.text, note: "" }]); if (note) { setWriting(id); requestAnimationFrame(() => document.querySelector<HTMLElement>(`#note-${id} textarea`)?.focus()); } done(); };
  const drop = (id: string) => { onMarks(marks.filter(m => m.id !== id)); done(); };
  const open = (m: Margin, el: HTMLElement) => { const q = el.getBoundingClientRect(), o = box.current!.getBoundingClientRect(); setPick({ ch: m.ch, on: m.on, a: m.a, z: m.z, text: m.text, own: m.id, x: Math.max(200, Math.min(o.width - 200, q.left - o.left + q.width / 2)), y: q.top - o.top }); };

  const inline = (b: Block): ReactNode => {
    const his = marksFor(beats, b.id).flatMap(m => { const i = m.text ? b.t.indexOf(m.text) : -1; return i < 0 ? [] : [{ i, e: i + m.text!.length, n: m.n, at: m.at }]; }), own = mine.filter(m => m.on === b.id);
    const cuts = [...new Set([0, b.t.length, ...his.flatMap(m => [m.i, m.e]), ...own.flatMap(m => [m.a, m.z])])].filter(x => x <= b.t.length).sort((x, y) => x - y);
    return cuts.slice(0, -1).map((x, k) => {
      const e = cuts[k + 1], m = his.find(y => y.i <= x && y.e >= e), o = own.findLast(y => y.a <= x && y.z >= e), t = b.t.slice(x, e);
      const words = m ? <mark data-n={m.n} data-at={m.at + (x - m.i) * 0.035} data-d={Math.max(0.3, (e - x) * 0.035)}>{t}</mark> : t;
      return o ? <span key={x} className="own" role="button" tabIndex={0} aria-label={`Your highlight: ${t}`} onClick={ev => { if (getSelection()?.isCollapsed) open(o, ev.currentTarget); }} onKeyDown={ev => { if (ev.key === "Enter") open(o, ev.currentTarget); }}>{words}</span> : <span key={x}>{words}</span>;
    });
  };
  const codeLines = (b: Block) => { const own = mine.filter(m => m.on === b.id), his = marksFor(beats, b.id), rows = b.t.split("\n"), starts = rows.map((_, i) => rows.slice(0, i).reduce((n, x) => n + x.length + 1, 0));
    return rows.map((l, i) => { const m = his.find(x => x.lines && i + 1 >= x.lines[0] && i + 1 <= x.lines[1]), a = starts[i], o = own.find(x => x.a < a + l.length && x.z > a); return <span key={i} className={`cl ${o ? "own" : ""}`} onClick={o ? ev => { if (getSelection()?.isCollapsed) open(o, ev.currentTarget); } : undefined} {...(m ? { "data-n": m.n, "data-at": m.at, "data-d": 0.5 } : {})}>{paint(l)}{"\n"}</span>; }); };

  return <article className="sheet" ref={box}>
    <header className="sheethead"><h1>{title}</h1><p>{goal}</p></header>
    {!marks.length && <p className="tipline soft small"><Highlighter aria-hidden /> Select any words on this page to highlight them, write a note, or ask your mentor to draw or explain them.</p>}
    {blocks.map(b => { const n = beats.findIndex(x => x.on === b.id), go = n >= 0 && <button className="from" aria-label="Hear your mentor on this part" title="Hear your mentor on this part" onClick={() => onPlay(n)}><Play aria-hidden /></button>, notes = mine.filter(m => m.on === b.id && (m.note || m.msg || m.id === writing));
      if (b.from !== undefined && far < base + b.from && !peek) return <p key={b.id} id={`b-${b.id}`} className="blk soft later">There is a piece of code here. Your mentor asks you something about it first. <button className="link" onClick={() => setPeek(true)}>Show it now</button></p>;
      return <div key={b.id} id={`b-${b.id}`} data-b={b.id} className={`blk ${b.k} ${b.fig ? "drawn" : ""} ${on === b.id ? "now" : ""}`}>{go}
        {b.k === "h" ? <h2>{b.t}</h2> : b.k === "code" ? <figure className="snip"><figcaption>{b.file}</figcaption><pre data-t={b.id}>{codeLines(b)}</pre></figure> : <div className="body"><p data-t={b.id}>{inline(b)}</p>{b.fig && <Figure fig={b.fig} />}</div>}
        {notes.map(m => <Sticky key={m.id} m={m} fresh={m.id === writing} answer={m.msg ? messages.find(x => x.id === m.msg) : undefined} onChange={note => onMarks(marks.map(x => (x.id === m.id ? { ...x, note } : x)))} onDrop={() => drop(m.id)} />)}</div>; })}
    {pick && <div className="marker" role="toolbar" aria-label="What to do with the selected words" style={{ left: pick.x, top: pick.y }} onPointerDown={e => e.preventDefault()}>
      {pick.own ? <button onClick={() => drop(pick.own!)}><Trash2 aria-hidden /> Remove</button> : <button onClick={() => mark(pick, false)}><Highlighter aria-hidden /> Highlight</button>}
      <button onClick={() => mark(pick, true)}><StickyNote aria-hidden /> Add a note</button>
      <button onClick={() => { const { ch, on: o, a, z, text } = pick; done(); onAsk({ ch, on: o, a, z, text }, "draw"); }}><PenLine aria-hidden /> Draw it for me</button>
      <button onClick={() => { const { ch, on: o, a, z, text } = pick; done(); onAsk({ ch, on: o, a, z, text }, "explain"); }}><MessageCircle aria-hidden /> Explain it more</button>
      <button onClick={() => { const { ch, on: o, a, z, text } = pick; done(); onAsk({ ch, on: o, a, z, text }); }}><Hand aria-hidden /> Ask</button>
    </div>}
  </article>;
}
