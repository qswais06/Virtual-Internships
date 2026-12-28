"use client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeftRight, FileCode2, Lightbulb, MessageCircle, Plus, StickyNote, Trash2, TriangleAlert, Undo2, HelpCircle } from "lucide-react";
import { BOARD, freeSpot, inside, lists, nextTo, PART, settleBoard, STICKY } from "@/lib/sprint/board";
import { fileOf, PALETTE } from "@/lib/sprint/build";
import type { Design, PartKind, Sticky } from "@/lib/sprint/types";
import type { Piece } from "./bits";
import { edge, INK, oval, rect } from "./pen";
import "./build.css";

// The whiteboard. Parts and paper are dragged onto it, moved around and connected with arrows.
// Everything also works from the keyboard: a click adds a part, arrow keys move it, and the line
// below the board names, connects and removes whatever is picked.
type P = Design["parts"][number];
type Pick = { k: "part" | "paper"; id: string } | { k: "arrow"; i: number } | null;
type Fresh = { part: { name: string; kind: PartKind; own?: boolean } } | { paper: Sticky["kind"]; text: string };
const TINT: Record<PartKind, [string, string]> = { people: [INK.ink, "#ffffff"], guard: [INK.amber, "#fdf0d2"], app: [INK.teal, "#dff2f6"], data: ["#4a51a3", "#e9ebfb"], outside: [INK.red, "#fdeaea"] };
export const PAPER: Record<Sticky["kind"], { name: string; icon: typeof StickyNote; color: string; hint: string; more?: string; none?: string }> = {
  note: { name: "Note", icon: StickyNote, color: "#fdeeb0", hint: "Something you know" },
  idea: { name: "Idea", icon: Lightbulb, color: "#c9eaf1", hint: "What could we do?", more: "Why?", none: "Why?" },
  problem: { name: "Problem", icon: TriangleAlert, color: "#fbd3cf", hint: "What can go wrong?", more: "What do you do then?", none: "No answer yet" },
  question: { name: "Question", icon: HelpCircle, color: "#e3dbf7", hint: "What do you still not know?" },
};
const OTHER = { name: "Something else", kind: "app" as PartKind, own: true };
const nid = () => Math.random().toString(36).slice(2, 9), num = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const W = PART.w, H = PART.h;

// How a part is drawn, around 0, 0.
function Shape({ p, small }: { p: { id: string; name: string; kind: PartKind }; small?: boolean }) {
  const [ink, wash] = TINT[p.kind], way = { fill: "none", stroke: ink, strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, pathLength: 1, className: small ? undefined : "pen1" };
  const d = useMemo(() => {
    if (p.kind === "people") return [oval(0, -20, 11, 12, p.id), "M-20 13C-20 -12 20 -12 21 13"];
    if (p.kind === "data" && !/queue|line/i.test(p.name)) { const e = 9, T = -H / 2 + e - 3, B = H / 2 - e + 3; return [oval(0, T, W / 2 - 4, e, p.id, 1.04), `M${-W / 2 + 4} ${T}L${-W / 2 + 5} ${B}Q0 ${B + e * 2.1} ${W / 2 - 5} ${B}L${W / 2 - 4} ${T}`]; }
    return [rect(0, 0, W, H, p.id)];
  }, [p.id, p.kind, p.name]);
  return <>{d.toReversed().map((x, i) => <path key={i} d={x} fill={p.kind === "people" && i === 0 ? "#fffdf7" : wash} stroke="none" />)}{d.map((x, i) => <path key={i} d={x} {...way} strokeDasharray={p.kind === "outside" ? undefined : way.className ? "1" : undefined} />)}</>;
}

// Saves one version after the other, so a quick hand never overtakes the network.
function useSaved(doc: Design, onEdit?: (d: Design) => unknown) {
  const [mine, setMine] = useState<Design | null>(null), r = useRef({ next: null as Design | null, busy: false, onEdit });
  useEffect(() => { r.current.onEdit = onEdit; });
  const put = useCallback((d: Design) => {
    const c = r.current, n = lists(d); setMine(n); c.next = n; if (c.busy) return; c.busy = true;
    void (async () => { while (c.next) { const x = c.next; c.next = null; await c.onEdit?.(x); await new Promise(ok => setTimeout(ok, 60)); } c.busy = false; setMine(m => (c.next ? m : null)); })();
  }, []);
  return [mine ?? doc, put] as const;
}

export function Board({ doc: given, onEdit, own, files, onFile, onBring, onAsk, side, aside, ring, tone = "", small, under }: {
  doc: Design; onEdit?: (d: Design) => unknown; own?: string; files?: Record<string, { who: string; mine?: boolean; there?: boolean }>; onFile?: (f: string) => void; onBring?: (p: Omit<Piece, "by">) => void; onAsk?: (q: string) => void;
  side?: boolean; aside?: ReactNode; // anything in it with data-note can be dragged onto the board
  ring?: string; tone?: string; small?: boolean; under?: ReactNode;
}) {
  const placed = useMemo(() => (given.parts.some(p => p.x === undefined) || !given.stickies ? settleBoard(given) : given), [given]);
  const [saved, put] = useSaved(placed, onEdit), can = Boolean(onEdit), past = useRef<Design[]>([]), [undoes, setUndoes] = useState(0);
  const [pick, setPick] = useState<Pick>(null), [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null), [wire, setWire] = useState<{ from: string; x: number; y: number; to?: string } | null>(null), [ghost, setGhost] = useState<{ f: Fresh; x: number; y: number; over: boolean } | null>(null);
  const paper = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), [k, setK] = useState(0.8), focus = useRef(false), held = useRef(false);
  useEffect(() => { const el = paper.current!, o = new ResizeObserver(() => setK(el.clientWidth / BOARD.w)); o.observe(el); return () => o.disconnect(); }, []);
  const doc = useMemo<Design>(() => (drag ? { ...saved, parts: saved.parts.map(p => (p.id === drag.id ? { ...p, x: drag.x, y: drag.y } : p)), stickies: saved.stickies?.map(p => (p.id === drag.id ? { ...p, x: drag.x, y: drag.y } : p)) } : saved), [saved, drag]);
  const papers = doc.stickies ?? [], part = (id?: string) => doc.parts.find(p => p.id === id);
  const save = useCallback((d: Design) => { past.current = [...past.current.slice(-30), saved]; setUndoes(past.current.length); put(d); }, [put, saved]);
  const undo = () => { const d = past.current.pop(); setUndoes(past.current.length); if (d) { setPick(null); put(d); } };
  useEffect(() => { if (!focus.current) return; focus.current = false; const i = bar.current?.querySelector<HTMLInputElement>("input"); i?.focus(); i?.select(); }, [pick]);

  // ── Adding, moving and connecting
  const at = (cx: number, cy: number) => { const b = paper.current!.getBoundingClientRect(); return { x: (cx - b.left) / k, y: (cy - b.top) / k, in: cx > b.left && cx < b.right && cy > b.top && cy < b.bottom }; };
  const under2 = (x: number, y: number) => doc.parts.find(p => Math.abs(p.x! - x) < W / 2 + 6 && Math.abs(p.y! - y) < H / 2 + 6);
  const add = (f: Fresh, where?: { x: number; y: number }) => {
    if ("part" in f) { const s = where ? inside(where.x, where.y, W, H) : nextTo(saved, f.part.kind), id = `p${nid()}`; save({ ...saved, parts: [...saved.parts, { id, name: f.part.name, kind: f.part.kind, ...s }] }); focus.current = Boolean(f.part.own); setPick({ k: "part", id }); return; }
    const on = where && under2(where.x, where.y), all = [...saved.parts, ...papers] as { x: number; y: number }[], s = on || !where ? freeSpot(on ? { x: on.x!, y: on.y! + 82 } : { x: 480, y: 560 }, all, STICKY.w, STICKY.h) : inside(where.x, where.y, STICKY.w, STICKY.h), id = `s${nid()}`;
    save({ ...saved, stickies: [...papers, { id, kind: f.paper, text: f.text || PAPER[f.paper].hint, ...s, ...(on ? { on: on.id } : {}) }] }); focus.current = !f.text; setPick({ k: "paper", id });
  };
  const follow = (e: React.PointerEvent, move: (x: number, y: number) => void, up: (x: number, y: number, moved: boolean) => void) => {
    if (e.button) return; const sx = e.clientX, sy = e.clientY; let moved = false;
    const m = (v: PointerEvent) => { if (!moved && Math.hypot(v.clientX - sx, v.clientY - sy) < 5) return; moved = true; move(v.clientX, v.clientY); };
    const end = (v: PointerEvent) => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); up(v.clientX, v.clientY, moved && v.type === "pointerup"); };
    window.addEventListener("pointermove", m); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const latest = useRef(add); useEffect(() => { latest.current = add; });
  // something new, from the list at the side or from the notebook
  const grab = (e: React.PointerEvent, f: Fresh) => { held.current = false; if (can) follow(e, (x, y) => { held.current = true; setGhost({ f, x, y, over: at(x, y).in }); }, (x, y, moved) => { setGhost(null); if (moved) { const s = at(x, y); if (s.in) latest.current(f, s); setTimeout(() => { held.current = false; }, 60); } }); };
  const press = (f: Fresh) => { if (can && !held.current) add(f); };
  const note = (e: React.SyntheticEvent): Fresh | null => { const t = (e.target as Element).closest("[data-note]")?.getAttribute("data-note"); return t ? { paper: "note", text: t } : null; };
  const pull = (e: React.PointerEvent, from: string) => { e.stopPropagation(); follow(e, (x, y) => { const s = at(x, y); setWire({ from, x: s.x, y: s.y, to: under2(s.x, s.y)?.id }); }, (x, y, moved) => { setWire(null); if (!moved) return; const s = at(x, y), to = under2(s.x, s.y); if (to) link(from, to.id); }); };
  const moveIt = (e: React.PointerEvent, kind: "part" | "paper", o: { id: string; x?: number; y?: number }) => {
    if ((e.target as Element).closest(".bdot")) return pull(e, o.id);
    const s = at(e.clientX, e.clientY), dx = o.x! - s.x, dy = o.y! - s.y, [w, h] = kind === "part" ? [W, H] : [STICKY.w, STICKY.h], spot = (x: number, y: number) => { const n = at(x, y); return inside(n.x + dx, n.y + dy, w, h); };
    setPick({ k: kind, id: o.id }); if (!can) return;
    follow(e, (x, y) => setDrag({ id: o.id, ...spot(x, y) }), (x, y, moved) => {
      setDrag(null); if (!moved) return; const n = spot(x, y);
      if (kind === "part") { save({ ...saved, parts: saved.parts.map(p => (p.id === o.id ? { ...p, ...n } : p)), stickies: papers.map(p => (p.on === o.id ? { ...p, ...inside(p.x + n.x - o.x!, p.y + n.y - o.y!, STICKY.w, STICKY.h) } : p)) }); return; }
      const on = under2(n.x, n.y); save({ ...saved, stickies: papers.map(p => (p.id === o.id ? { ...p, ...(on ? { ...freeSpot({ x: on.x!, y: on.y! + 82 }, [...doc.parts, ...papers.filter(q => q.id !== o.id)] as { x: number; y: number }[], STICKY.w, STICKY.h), on: on.id } : n) } : p)) });
    });
  };
  const link = (from: string, to: string) => { if (from === to || doc.links.some(l => l.from === from && l.to === to)) return; save({ ...saved, links: [...saved.links, { from, to, label: "" }] }); focus.current = true; setPick({ k: "arrow", i: saved.links.length }); };
  const change = (id: string, v: Partial<P> & Partial<Sticky>, kind: "part" | "paper") => save(kind === "part" ? { ...saved, parts: saved.parts.map(p => (p.id === id ? { ...p, ...(v as Partial<P>) } : p)) } : { ...saved, stickies: papers.map(p => (p.id === id ? { ...p, ...(v as Partial<Sticky>) } : p)) });
  const drop = () => {
    if (!pick || !can) return; setPick(null);
    if (pick.k === "arrow") save({ ...saved, links: saved.links.filter((_, i) => i !== pick.i) });
    else if (pick.k === "paper") save({ ...saved, stickies: papers.filter(p => p.id !== pick.id) });
    else save({ ...saved, parts: saved.parts.filter(p => p.id !== pick.id), links: saved.links.filter(l => l.from !== pick.id && l.to !== pick.id), stickies: papers.map(p => (p.on === pick.id ? { ...p, on: undefined } : p)) });
  };
  const rename = () => { const i = bar.current?.querySelector<HTMLInputElement>("input"); i?.focus(); i?.select(); };
  const keys = (e: React.KeyboardEvent, kind: "part" | "paper", o: { id: string; x?: number; y?: number }) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focus.current = e.key === "Enter"; setPick({ k: kind, id: o.id }); return; }
    if (!can) return; if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); drop(); return; }
    const d = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]; if (d) { e.preventDefault(); change(o.id, inside(o.x! + d[0], o.y! + d[1], kind === "part" ? W : STICKY.w, kind === "part" ? H : STICKY.h), kind); }
  };

  // ── Arrows
  const lines = doc.links.map(l => {
    const a = part(l.from), b = part(l.to); if (!a || !b) return null;
    const A = { x: a.x!, y: a.y!, w: a.kind === "people" ? 56 : W, h: H + 6 }, B = { x: b.x!, y: b.y!, w: b.kind === "people" ? 56 : W, h: H + 6 }, len = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / len, ny = (B.x - A.x) / len;
    const hit = doc.parts.some(s => { if (s.id === a.id || s.id === b.id) return false; const u = ((s.x! - A.x) * (B.x - A.x) + (s.y! - A.y) * (B.y - A.y)) / (len * len); return u > 0.12 && u < 0.88 && Math.abs((s.x! - A.x) * (B.y - A.y) - (s.y! - A.y) * (B.x - A.x)) / len < 40; });
    const bend = hit ? 74 : doc.links.some(m => m.from === l.to && m.to === l.from) ? 17 : 5, c = [(A.x + B.x) / 2 - nx * bend * 2, (A.y + B.y) / 2 - ny * bend * 2] as const, p = edge(A, c[0], c[1], 6), e = edge(B, c[0], c[1], 9), an = Math.atan2(e[1] - c[1], e[0] - c[0]), q = (o: number) => `${e[0] - Math.cos(an + o) * 12} ${e[1] - Math.sin(an + o) * 12}`;
    return { d: `M${p[0]} ${p[1]}Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`, head: `M${q(0.5)}L${e[0]} ${e[1]}L${q(-0.5)}`, x: (p[0] + 2 * c[0] + e[0]) / 4, y: (p[1] + 2 * c[1] + e[1]) / 4 };
  });
  const on = pick && pick.k !== "arrow" ? pick.id : null, spot = (x: { id: string }) => on === x.id;
  const picked = pick?.k === "part" ? part(pick.id) : undefined, sticky = pick?.k === "paper" ? papers.find(p => p.id === pick.id) : undefined, arrow = pick?.k === "arrow" ? doc.links[pick.i] : undefined;
  const own2 = PALETTE.find(p => p.name === own), missing = own2 && !doc.parts.some(p => fileOf(p) === own2.file);
  const palette = can && <div className={side ? "bside" : "bside flat"} role="group" aria-label="Things to put on the board">
    {side && <p className="small soft">Drag these onto the board</p>}
    <div className="bparts">{PALETTE.map(p => <button key={p.name} type="button" className={p.name === own && missing ? "miss" : undefined} title={p.hint} onPointerDown={e => grab(e, { part: { name: p.name, kind: p.kind } })} onClick={() => press({ part: { name: p.name, kind: p.kind } })}><svg viewBox="-76 -40 152 80" aria-hidden><Shape p={{ id: p.name, name: p.name, kind: p.kind }} small /></svg><span>{p.name}{p.name === own && <i>yours</i>}</span></button>)}
      <button type="button" title="Anything else you need" onPointerDown={e => grab(e, { part: OTHER })} onClick={() => press({ part: OTHER })}><Plus aria-hidden /><span>Something else</span></button></div>
    <div className="bpapers">{(Object.keys(PAPER) as Sticky["kind"][]).map(x => { const I = PAPER[x].icon; return <button key={x} type="button" style={{ background: PAPER[x].color }} title={PAPER[x].hint} onPointerDown={e => grab(e, { paper: x, text: "" })} onClick={() => press({ paper: x, text: "" })}><I aria-hidden />{PAPER[x].name}</button>; })}</div>
  </div>;
  const say = (title: string, body: string) => onBring && <button type="button" className="btn alt sm" onClick={() => onBring({ title, body })}><MessageCircle aria-hidden /> Talk about it</button>;
  const bin = can && <button type="button" className="ico slim" aria-label="Take it off the board" title="Take it off the board" onClick={drop}><Trash2 aria-hidden /></button>;
  return <div className={`bwrap ${side && can ? "three" : ""} ${small ? "tiny" : ""}`}>
    {palette}
    <div className="bmain">
      <div className="bpaper" ref={paper} style={{ "--k": k } as CSSProperties} role="group" aria-label={`Whiteboard with ${doc.parts.map(p => p.name).join(", ") || "nothing on it yet"}`} onPointerDown={e => { if (e.target === e.currentTarget || (e.target as Element).classList.contains("blayer")) setPick(null); }}>
        {!doc.parts.length && !papers.length && <p className="bempty">{can ? "Think of one buyer who taps Buy. Who or what does that tap reach first? Drag it here, and then the next thing." : "Nothing on the board yet."}</p>}
        <div className="blayer">
          <svg viewBox={`0 0 ${BOARD.w} ${BOARD.h}`} className="bink">
            {papers.map(s => { const p = part(s.on); return p && <path key={s.id} d={`M${s.x} ${s.y}L${p.x} ${p.y}`} stroke="#b9a884" strokeWidth="1.6" strokeDasharray="3 6" />; })}
            {lines.map((l, i) => { if (!l) return null; const x = doc.links[i], sel = pick?.k === "arrow" && pick.i === i; return <g key={`${x.from}${x.to}`} className={`barrow ${sel ? "on" : ""}`}><path d={l.d} className="hitline" onPointerDown={e => { e.stopPropagation(); setPick({ k: "arrow", i }); }} /><path d={l.d} className="pen1" pathLength={1} strokeDasharray="1" /><path d={l.head} /></g>; })}
            {wire && (() => { const a = part(wire.from)!, p = edge({ x: a.x!, y: a.y!, w: W, h: H }, wire.x, wire.y, 6); return <path d={`M${p[0]} ${p[1]}L${wire.x} ${wire.y}`} stroke="#1a93ac" strokeWidth="3" strokeDasharray="7 7" />; })()}
            {doc.parts.map(p => <g key={p.id} transform={`translate(${p.x} ${p.y})`}>{(spot(p) || ring === p.id || wire?.to === p.id) && <rect x={-W / 2 - 9} y={-H / 2 - 10} width={W + 18} height={H + 20} rx="16" className={`bring ${ring === p.id ? `pulse ${tone}` : ""}`} />}<Shape p={p} /></g>)}
          </svg>
          {lines.map((l, i) => { const t = doc.links[i].label; return l && t && <span key={i} className="blabel" style={{ left: l.x, top: l.y - 12 }}>{t}</span>; })}
          {doc.parts.map(p => { const f = fileOf(p), info = f && files ? files[f] : undefined; return <Fragment key={p.id}><div className={`bpart ${p.kind} ${spot(p) ? "on" : ""}`} style={{ left: p.x, top: p.y }} role="button" tabIndex={0} aria-pressed={spot(p)} aria-label={`${p.name}${can ? ". Arrow keys move it, Enter changes it" : ""}`} onPointerDown={e => moveIt(e, "part", p)} onKeyDown={e => { if (e.target === e.currentTarget) keys(e, "part", p); }} onDoubleClick={rename}>
            <span className="bname" style={{ fontSize: p.name.length > 24 ? 16 : p.name.length > 15 ? 18 : 21 }}>{p.name}</span>
            {can && (["l", "r", "t", "b"] as const).map(x => <i key={x} className={`bdot ${x}`} aria-hidden />)}
          </div>{info && f && <button type="button" className={`bfile ${info.mine ? "mine" : ""}`} style={{ left: p.x, top: p.y! + 36 }} onClick={() => onFile?.(f)} title={info.mine ? "Open your file" : info.who}><FileCode2 aria-hidden />{f}</button>}</Fragment>; })}
          {papers.map(s => { const t = PAPER[s.kind], I = t.icon; return <div key={s.id} className={`bnote ${s.kind} ${spot(s) ? "on" : ""}`} style={{ left: s.x, top: s.y, background: t.color, rotate: `${(num(s.id) % 5) - 2}deg` }} role="button" tabIndex={0} aria-pressed={spot(s)} aria-label={`${t.name}: ${s.text}${s.more ? `. ${s.more}` : ""}`} onPointerDown={e => moveIt(e, "paper", s)} onKeyDown={e => { if (e.target === e.currentTarget) keys(e, "paper", s); }} onDoubleClick={rename}>
            {small ? <I aria-hidden /> : <><span>{s.text}</span>{t.none && <small className={s.more ? "" : "none"}>{s.more || t.none}</small>}</>}</div>; })}
        </div>
      </div>
      <div className={`bbar ${can || onBring || pick ? "" : "none"}`} ref={bar} aria-live="polite">
        {picked ? <><Field key={picked.id} label="Name" value={picked.name} max={40} can={can} onSave={v => change(picked.id, { name: v || picked.name }, "part")} />
          {can && doc.parts.length > 1 && <select className="field slim auto" aria-label="Draw an arrow to" value="" onChange={e => { if (e.target.value) link(picked.id, e.target.value); }}><option value="">Arrow to</option>{doc.parts.filter(p => p.id !== picked.id && !doc.links.some(l => l.from === picked.id && l.to === p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          {onFile && files && fileOf(picked) && files[fileOf(picked)!] && <button type="button" className="btn alt sm" onClick={() => onFile(fileOf(picked)!)}>Open {fileOf(picked)}</button>}{say(picked.name, "")}{bin}</>
          : sticky ? <><Field key={sticky.id} label={PAPER[sticky.kind].name} hint={PAPER[sticky.kind].hint} value={sticky.text} max={200} can={can} grow onSave={v => change(sticky.id, { text: v || sticky.text }, "paper")} />
            {PAPER[sticky.kind].more && <Field key={`${sticky.id}m`} label={PAPER[sticky.kind].more!} hint={PAPER[sticky.kind].more} value={sticky.more ?? ""} max={240} can={can} grow onSave={v => change(sticky.id, { more: v || undefined }, "paper")} />}
            {sticky.kind === "question" && onAsk && <button type="button" className="btn alt sm" onClick={() => onAsk(sticky.text)}>Ask the owner</button>}{say(sticky.text, sticky.more ?? "")}{bin}</>
            : arrow && pick?.k === "arrow" ? <><span className="small">{part(arrow.from)?.name} to {part(arrow.to)?.name}</span><Field key={`a${pick.i}`} label="What goes along this arrow" hint="What does it ask or send?" value={arrow.label} max={40} can={can} grow onSave={v => save({ ...saved, links: saved.links.map((l, i) => (i === pick.i ? { ...l, label: v } : l)) })} />
              {can && <button type="button" className="ico slim" aria-label="Turn the arrow around" title="Turn the arrow around" onClick={() => save({ ...saved, links: saved.links.map((l, i) => (i === pick.i ? { ...l, from: l.to, to: l.from } : l)) })}><ArrowLeftRight aria-hidden /></button>}{bin}</>
              : <span className="small soft grow">{can ? doc.parts.length < 2 ? "A click works too. It puts the part on the board for you." : "Pull a dot from one part to another to connect them. Pick anything to change it." : onBring ? "Pick anything on the board to talk about it." : ""}</span>}
        {can && undoes > 0 && !pick && <button type="button" className="link small undo" onClick={undo}><Undo2 aria-hidden /> Undo</button>}
      </div>
      {under}
    </div>
    {aside && <div onPointerDown={e => { const n = note(e); if (n) grab(e, n); }} onClick={e => { const n = note(e); if (n) press(n); }}>{aside}</div>}
    {ghost && <div className={`bghost ${ghost.over ? "over" : ""}`} style={{ left: ghost.x, top: ghost.y }}>{"part" in ghost.f ? <><svg viewBox="-76 -40 152 80" style={{ width: 152 * k }} aria-hidden><Shape p={{ id: ghost.f.part.name, name: ghost.f.part.name, kind: ghost.f.part.kind }} small /></svg><span>{ghost.f.part.name}</span></> : <span className="paper" style={{ background: PAPER[ghost.f.paper].color }}>{ghost.f.text || PAPER[ghost.f.paper].name}</span>}</div>}
  </div>;
}
// One line that is saved when you leave it or press Enter.
function Field({ label, hint, value, max, can, grow, onSave }: { label: string; hint?: string; value: string; max: number; can: boolean; grow?: boolean; onSave: (v: string) => void }) {
  const [t, setT] = useState(value === hint ? "" : value), keep = () => { if (t.trim() !== value && !(value === hint && !t.trim())) onSave(t.trim()); };
  if (!can) return value ? <span className={grow ? "grow" : ""}>{value}</span> : null;
  return <input className={`field slim ${grow ? "grow" : "auto"}`} aria-label={label} placeholder={hint ?? label} value={t} maxLength={max} onChange={e => setT(e.target.value)} onBlur={keep} onKeyDown={e => { if (e.key === "Enter") { keep(); e.currentTarget.blur(); } if (e.key === "Escape") setT(value); }} />;
}
