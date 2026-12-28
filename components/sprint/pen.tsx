"use client";
import { memo, useEffect, useId, useImperativeHandle, useRef, type Ref } from "react";
import type { Beat, Fig, Ink, Shape, Sketch, SketchMap, Stroke } from "@/lib/sprint/types";

// One pen for everything drawn in the internship. A drawing is a list of strokes with a start and
// a length in seconds, so any moment of it can be shown: play, pause, jump back, jump ahead.
export const INK: Record<Ink, string> = { ink: "#1d2f40", teal: "#137a90", red: "#c93a40", green: "#15803d", amber: "#a86808", soft: "#7a8a99" };
const WASH: Record<Ink, string> = { ink: "#f5f8fb", teal: "#e2f3f7", red: "#fdeeee", green: "#e9f7ee", amber: "#fdf1d8", soft: "#f5f8fb" };
type Pt = [number, number];
type S = { t: number; d: number; ink: Ink; until?: number } & (
  | { k: "path"; p: string; w: number; dash?: boolean; fill?: string }
  | { k: "text"; x: number; y: number; w: number; v: string; size: number; mid: boolean }
  | { k: "go"; p: string; label: string }
  | { k: "count"; x: number; y: number; from: number; to: number; label: string });

const rnd = (seed: string) => { let a = 7; for (const c of seed) a = (a * 31 + c.charCodeAt(0)) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 - 0.5; }; };
const f = (n: number) => Math.round(n * 10) / 10;
const width = (t: string, size: number) => t.length * size * 0.54 + 6;
// a hand never draws a straight line: each side bows a little and the corners overshoot
function side(a: Pt, b: Pt, r: () => number, wob = 1) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, k = Math.min(7, l * 0.022) * wob, u = r() * 2 * k, v = r() * 2 * k;
  return `C${f(a[0] + (b[0] - a[0]) * 0.33 + nx * u)} ${f(a[1] + (b[1] - a[1]) * 0.33 + ny * u)} ${f(a[0] + (b[0] - a[0]) * 0.67 + nx * v)} ${f(a[1] + (b[1] - a[1]) * 0.67 + ny * v)} ${f(b[0])} ${f(b[1])}`;
}
export function rect(x: number, y: number, w: number, h: number, seed: string) {
  const r = rnd(seed), c = 10, L = x - w / 2, R = x + w / 2, T = y - h / 2, B = y + h / 2;
  return `M${f(L + c)} ${f(T + r() * 3)}${side([L + c, T], [R - c, T], r)}Q${R} ${T} ${f(R + r() * 3)} ${f(T + c)}${side([R, T + c], [R, B - c], r)}Q${R} ${B} ${f(R - c)} ${f(B + r() * 3)}${side([R - c, B], [L + c, B], r)}Q${L} ${B} ${f(L + r() * 3)} ${f(B - c)}${side([L, B - c], [L, T + c], r)}Q${L} ${f(T - 2)} ${f(L + c + 7)} ${f(T - 2)}`;
}
export const oval = (x: number, y: number, a: number, b: number, seed: string, turn = 1.08) => { const r = rnd(seed), pts: string[] = [], n = 22; for (let i = 0; i <= n * turn; i++) { const an = -2.2 + (i / n) * Math.PI * 2, g = 1 + r() * 0.035 + (i / n) * 0.02; pts.push(`${f(x + Math.cos(an) * a * g)} ${f(y + Math.sin(an) * b * g)}`); } return `M${pts.join("L")}`; };
export const hand = (pts: Stroke) => pts.length < 3 ? `M${pts.map(q => q.map(f).join(" ")).join("L")}` : `M${pts[0].map(f).join(" ")}` + pts.slice(1, -1).map((q, i) => `Q${f(q[0])} ${f(q[1])} ${f((q[0] + pts[i + 2][0]) / 2)} ${f((q[1] + pts[i + 2][1]) / 2)}`).join("");

type Spot = { x: number; y: number; w: number; h: number; round?: boolean };
export const edge = (s: Spot, tx: number, ty: number, gap = 9): Pt => { const dx = tx - s.x, dy = ty - s.y, l = Math.hypot(dx, dy) || 1, k = s.round ? s.w / 2 / l : Math.min(s.w / 2 / Math.abs(dx || 1e-6), s.h / 2 / Math.abs(dy || 1e-6)); return [s.x + dx * k + (dx / l) * gap, s.y + dy * k + (dy / l) * gap]; };

// Shapes with a start second become strokes. "from" is when the beat begins on this board.
export function strokes(list: { from: number; draw: (Shape & { at: number; d: number })[] }[]): S[] {
  const out: S[] = [], at = new Map<string, Spot>(); let n = 0;
  const label = (x: number, y: number, t: string, size: number, t0: number, ink: Ink, mid = true) => out.push({ k: "text", x, y, v: t, size, mid, w: width(t, size), t: t0, d: Math.max(0.25, t.length * 0.045), ink });
  for (const { from, draw } of list) for (const s of draw) {
    const t = from + s.at, d = s.d, ink = s.ink ?? "ink", seed = `${s.k}${n++}`;
    if (s.k === "box" || s.k === "db" || s.k === "phone") {
      at.set(s.id, s);
      const txt = Boolean(s.t && s.k !== "phone"), dd = txt ? d * 0.6 : d;
      if (s.k === "db") {
        const { x, y, w, h } = s, e = h * 0.13, T = y - h / 2 + e, B = y + h / 2 - e, r = rnd(seed);
        out.push({ k: "path", p: `${oval(x, T, w / 2, e, seed)}`, w: 3, t, d: dd * 0.45, ink, fill: WASH[ink] }, { k: "path", p: `M${x - w / 2} ${T}${side([x - w / 2, T], [x - w / 2, B], r)}Q${x} ${B + e * 2.2} ${x + w / 2} ${B}${side([x + w / 2, B], [x + w / 2, T], r)}`, w: 3, t: t + dd * 0.45, d: dd * 0.55, ink, fill: WASH[ink] });
      } else out.push({ k: "path", p: rect(s.x, s.y, s.w, s.h, seed), w: 3, t, d: dd, ink, fill: WASH[ink] });
      if (s.k === "phone") out.push({ k: "path", p: `M${s.x - 9} ${s.y + s.h / 2 - 14}l18 1`, w: 3, t: t + d, d: 0.1, ink });
      if (txt) { const words = s.t!.split(" "), lines = s.t!.length * 13 > s.w - 16 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [s.t!]; const size = Math.max(15, Math.min(24, (24 * (s.w - 14)) / (Math.max(...lines.map(l => l.length)) * 12.5))); lines.forEach((l, i) => label(s.x, s.y + 8 + (i - (lines.length - 1) / 2) * (size + 4) + (s.k === "db" ? 10 : 0), l, size, t + dd + i * 0.2, ink)); }
    } else if (s.k === "person") {
      at.set(s.id, { x: s.x, y: s.y, w: 74, h: 96 });
      const { x, y } = s; out.push({ k: "path", p: oval(x, y - 24, 17, 18, seed), w: 3, t, d: d * 0.45, ink, fill: "#fff" }, { k: "path", p: `M${x - 30} ${y + 40}C${x - 30} ${y - 6} ${x + 30} ${y - 6} ${x + 31} ${y + 41}`, w: 3, t: t + d * 0.45, d: d * 0.4, ink });
      if (s.t) label(x, y + 70, s.t, 24, t + d * 0.8, ink);
    } else if (s.k === "text") {
      const size = s.size ?? 26; if (s.id) at.set(s.id, { x: s.x, y: s.y - size * 0.3, w: width(s.t, size), h: size });
      out.push({ k: "text", x: s.x, y: s.y, v: s.t, size, mid: !s.left, w: width(s.t, size), t, d, ink });
    } else if (s.k === "dots") {
      const g = s.gap ?? 26, rows = Math.ceil(s.n / s.cols), r = rnd(seed); at.set(s.id, { x: s.x, y: s.y, w: s.cols * g, h: rows * g });
      for (let i = 0; i < s.n; i++) { const cx = s.x + ((i % s.cols) - (s.cols - 1) / 2) * g, cy = s.y + (Math.floor(i / s.cols) - (rows - 1) / 2) * g; out.push(s.cols === 1 ? { k: "path", p: `M${cx - 70} ${cy + r() * 3}${side([cx - 70, cy], [cx + 70, cy], r)}`, w: 3, t: t + (d * i) / s.n, d: d / s.n, ink } : { k: "path", p: oval(cx + r() * 4, cy + r() * 4, g * 0.24, g * 0.24, seed + i), w: 3, t: t + (d * i) / s.n, d: d / s.n, ink, fill: WASH[ink] }); }
    } else if (s.k === "arrow") {
      const a = at.get(s.a), b = at.get(s.b); if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, bend = s.bend ?? 0, c: Pt = [mx + nx * bend * -2, my + ny * bend * -2];
      // several arrows between the same two things start a little apart
      const p = edge(bend ? { ...a, y: a.y } : a, ...c), e = edge(b, ...c), ang = Math.atan2(e[1] - c[1], e[0] - c[0]), H = 15, q = (o: number): Pt => [e[0] - Math.cos(ang + o) * H, e[1] - Math.sin(ang + o) * H];
      out.push({ k: "path", p: `M${p.map(f).join(" ")}Q${c.map(f).join(" ")} ${e.map(f).join(" ")}`, w: 3, t, d: d * 0.75, ink, dash: s.dash }, { k: "path", p: `M${q(0.5).map(f).join(" ")}L${e.map(f).join(" ")}L${q(-0.5).map(f).join(" ")}`, w: 3, t: t + d * 0.75, d: d * 0.25, ink });
      if (s.t) label((p[0] + 2 * c[0] + e[0]) / 4 + (Math.abs(nx) > 0.6 ? 18 * Math.sign(nx || 1) : 0), (p[1] + 2 * c[1] + e[1]) / 4 - 11, s.t, s.size ?? 22, t + d * 0.5, ink);
    } else if (s.k === "line") {
      const r = rnd(seed); out.push({ k: "path", p: `M${s.pts[0].join(" ")}${s.pts.slice(1).map((q, i) => side(s.pts[i], q, r)).join("")}`, w: 3.4, t, d, ink, dash: s.dash });
    } else if (s.k === "ring" || s.k === "cross" || s.k === "tick") {
      const o = at.get(s.on); if (!o) continue;
      if (s.k === "ring") out.push({ k: "path", p: oval(o.x, o.y, o.w / 2 + 24, o.h / 2 + 20, seed, 1.12), w: 4, t, d, ink });
      else if (s.k === "tick") out.push({ k: "path", p: `M${o.x + o.w / 2 - 6} ${o.y - o.h / 2 + 2}l11 13l24 -34`, w: 5, t, d, ink });
      else out.push({ k: "path", p: `M${o.x - 26} ${o.y - 26}l52 52`, w: 5, t, d: d / 2, ink }, { k: "path", p: `M${o.x + 27} ${o.y - 27}l-54 55`, w: 5, t: t + d / 2, d: d / 2, ink });
    } else if (s.k === "go") {
      const p = s.path.map(x => at.get(x)).filter(Boolean) as Spot[]; if (p.length > 1) out.push({ k: "go", p: `M${p.map(o => `${o.x} ${o.y}`).join("L")}`, label: s.t ?? "", t, d, ink });
    } else if (s.k === "count") out.push({ k: "count", x: s.x, y: s.y, from: s.from, to: s.to, label: s.t ?? "", t, d, ink });
  }
  return out;
}
// The boards of a chapter. Beats that share a scene add to the same drawing.
export function sceneOf(beats: Beat[], i: number) {
  let n = i; while (n > 0 && !beats[n].scene) n--;
  if (!beats[n].scene) n = beats.findIndex(b => b.scene);
  if (n < 0) return null;
  const id = beats[n].scene!, list: { from: number; draw: Beat["draw"]; beat: number }[] = []; let from = 0;
  beats.forEach((b, k) => { if (b.scene === id) { list.push({ from, draw: b.draw, beat: k }); from += b.secs; } });
  const own = list.find(x => x.beat === i);
  return { id, list, from: own ? own.from : n < i ? from : 0 };
}

export type Inked = { show: (t: number) => void };
export const Drawn = memo(function Drawn({ list, h = 600, label, api, children }: { list: S[]; h?: number; label: string; api: Ref<Inked>; children?: React.ReactNode }) {
  const svg = useRef<SVGSVGElement>(null), pencil = useRef<SVGGElement>(null), uid = useId().replace(/[^\w]/g, "");
  const els = useRef<{ el: SVGElement; len: number; fill?: SVGElement | null }[]>([]);
  useEffect(() => { els.current = [...svg.current!.querySelectorAll<SVGElement>("[data-s]")].map((el, i) => { const s = list[i], path = el instanceof SVGPathElement ? el : el.querySelector<SVGPathElement>("path.way"); return { el, len: path && s.k !== "text" ? path.getTotalLength() : 0, fill: svg.current!.querySelector<SVGElement>(`[data-f="${i}"]`) }; }); }, [list]);
  useImperativeHandle(api, () => ({ show(t) {
    let tip: { x: number; y: number } | null = null;
    list.forEach((s, i) => {
      const o = els.current[i]; if (!o) return;
      const p = Math.max(0, Math.min(1, (t - s.t) / s.d)), live = p > 0 && p < 1;
      if (s.k === "path") {
        o.el.style.visibility = p > 0 ? "visible" : "hidden";
        o.el.style.strokeDasharray = p >= 1 ? (s.dash ? "9 9" : "none") : `${o.len * p} ${o.len}`;
        if (o.fill) o.fill.style.opacity = String(Math.max(0, Math.min(1, (t - s.t - s.d) / 0.4)));
        if (live) tip = (o.el as SVGPathElement).getPointAtLength(o.len * p);
      } else if (s.k === "text") {
        o.el.style.visibility = p > 0 ? "visible" : "hidden";
        const clip = svg.current!.querySelector(`#${uid}c${i} rect`); clip?.setAttribute("width", String((s.w + 40) * (p >= 1 ? 2 : p)));
        if (live) tip = { x: (s.mid ? s.x - s.w / 2 : s.x) + s.w * p, y: s.y - s.size * 0.2 + Math.sin(p * s.v.length * 3) * s.size * 0.22 };
      } else if (s.k === "go") {
        // a thing on its way: it keeps travelling a second time so nobody misses it
        const q = t < s.t || t > s.t + s.d * 2 ? -1 : ((t - s.t) % s.d) / s.d; o.el.style.visibility = q < 0 ? "hidden" : "visible";
        if (q >= 0) { const w = o.el.querySelector<SVGPathElement>("path.way")!, e = q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2, pt = w.getPointAtLength(o.len * e); o.el.querySelector("g")!.setAttribute("transform", `translate(${pt.x} ${pt.y})`); }
      } else {
        o.el.style.visibility = p > 0 ? "visible" : "hidden"; const v = Math.round(s.from + (s.to - s.from) * (1 - (1 - p) ** 3)); o.el.querySelector("tspan")!.textContent = v.toLocaleString("en");
      }
    });
    const g = pencil.current; if (g) { g.style.opacity = tip ? "1" : "0"; if (tip) g.setAttribute("transform", `translate(${(tip as { x: number }).x} ${(tip as { y: number }).y})`); }
  } }), [list, uid]);
  return (
    <svg ref={svg} viewBox={`0 0 960 ${h}`} role="img" aria-label={label} className="ink">
      <defs>{list.map((s, i) => s.k === "text" && <clipPath key={i} id={`${uid}c${i}`}><rect x={(s.mid ? s.x - s.w / 2 : s.x) - 20} y={s.y - s.size * 1.2} width="0" height={s.size * 1.8} /></clipPath>)}</defs>
      {list.map((s, i) => s.k === "path" && s.fill && <path key={i} data-f={i} d={s.p} fill={s.fill} style={{ opacity: 0 }} />)}
      {list.map((s, i) => s.k === "path" ? <path key={i} data-s d={s.p} fill="none" stroke={INK[s.ink]} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" style={{ visibility: "hidden" }} />
        : s.k === "text" ? <text key={i} data-s x={s.x} y={s.y} textAnchor={s.mid ? "middle" : "start"} fontSize={s.size} fill={INK[s.ink]} clipPath={`url(#${uid}c${i})`} className="halo" style={{ visibility: "hidden" }}>{s.v}</text>
        : s.k === "go" ? <g key={i} data-s style={{ visibility: "hidden" }}><path className="way" d={s.p} fill="none" stroke="none" /><g><rect x={-(width(s.label, 22) + 22) / 2} y="-19" width={width(s.label, 22) + 22} height="38" rx="19" fill={INK[s.ink]} /><text y="7" textAnchor="middle" fontSize="22" fill="#fff">{s.label}</text></g></g>
        : <g key={i} data-s style={{ visibility: "hidden" }}><text x={s.x} y={s.y} textAnchor="middle" fontSize="56" fill={INK[s.ink]} className="halo"><tspan>{s.from}</tspan></text><text x={s.x} y={s.y + 34} textAnchor="middle" fontSize="24" fill={INK[s.ink]} className="halo">{s.label}</text></g>)}
      {children}
      <g ref={pencil} style={{ opacity: 0, transition: "opacity .25s", pointerEvents: "none" }}><g transform="rotate(38)"><path d="M0 0L-7 -20L7 -20Z" fill="#f3d7a9" /><path d="M0 0L-2.6 -7.5L2.6 -7.5Z" fill="#1d2f40" /><rect x="-7" y="-92" width="14" height="72" fill="#1a93ac" /><rect x="-2.4" y="-92" width="4.8" height="72" fill="#3fb0c6" /><rect x="-7" y="-101" width="14" height="10" fill="#c9d4de" /><rect x="-7" y="-114" width="14" height="14" rx="4" fill="#e88a8d" /></g></g>
    </svg>
  );
});

// Plays a drawing once, by itself.
export function AutoDrawn({ list, h, label, still, children, after }: { list: S[]; h?: number; label: string; still?: boolean; children?: React.ReactNode; after?: number }) {
  const api = useRef<Inked>(null);
  useEffect(() => {
    const end = Math.max(0, ...list.map(s => s.t + s.d * (s.k === "go" ? 2 : 1))) + 0.6;
    if (still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { api.current?.show(1e6); return; }
    let raf = 0; const t0 = performance.now(), begin = after ?? 0;
    const tick = (n: number) => { const t = begin + (n - t0) / 1000; api.current?.show(t); if (t < end) raf = requestAnimationFrame(tick); else api.current?.show(1e6); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [list, still, after]);
  return <Drawn list={list} h={h} label={label} api={api}>{children}</Drawn>;
}
const step = (draw: Shape[]) => { let t = 0.1; return strokes([{ from: 0, draw: draw.map(s => { const d = s.d ?? 0.6, r = { ...s, at: t, d }; t += d * 0.8; return r; }) }]); };
export const drawFig = (f: Fig) => step(f.draw);
// What the mentor draws while talking: a small picture, or one or two rows, for example what you described and what
// really happens. Each row is a line of boxes with what moves between them.
const TONE: Record<string, Ink> = { plain: "ink", good: "green", bad: "red" };
function drawMap(m: SketchMap): { list: S[]; h: number } {
  const cols = [...new Set(m.items.map(x => x.col))].sort((a, b) => a - b).map(c => m.items.filter(x => x.col === c)), most = Math.max(...cols.map(c => c.length)), H = Math.max(230, most * 136), cw = 960 / cols.length, W = Math.min(180, cw - 120);
  const at: Record<string, { x: number; y: number }> = {}, shapes = cols.flatMap((c, i) => c.map((x, k): Shape => { const o = { x: cw * i + cw / 2, y: (H * (k + 0.5)) / c.length }; at[x.id] = o; const ink = TONE[x.tone]; return x.kind === "person" ? { k: "person", id: x.id, x: o.x, y: o.y - 14, t: x.name, ink } : x.kind === "store" ? { k: "db", id: x.id, ...o, w: W, h: 116, t: x.name, ink } : { k: "box", id: x.id, ...o, w: W, h: 84, t: x.name, ink }; }));
  const pair = (l: SketchMap["links"][number]) => m.links.filter(o => (o.from === l.from && o.to === l.to) || (o.from === l.to && o.to === l.from));
  const links = m.links.map((l): Shape => ({ k: "arrow", a: l.from, b: l.to, t: l.label, size: Math.max(16, Math.min(22, (cw - W - 24) / (l.label.length * 0.54 || 1))), ink: TONE[l.tone], d: 0.5, bend: pair(l).length > 1 ? (pair(l).indexOf(l) % 2 && l.from === pair(l)[0].from ? 26 : -26) : at[l.from].x === at[l.to].x ? -30 : 0 }));
  return { h: H + (m.note ? 62 : 10), list: step([...shapes, ...links, ...(m.note ? [{ k: "text" as const, x: 480, y: H + 38, t: m.note, size: 27, ink: "amber" as const }] : [])]) };
}
export function drawSketch({ rows, map }: Sketch): { list: S[]; h: number } {
  if (map) return drawMap(map);
  const T = 290, h = Math.max(300, rows.length * T);
  return { h, list: step(rows.flatMap((r, k): Shape[] => {
    const y = k * T + (rows.length === 1 ? 160 : 165), n = r.boxes.length, gap = 960 / n, w = Math.min(190, gap - 74), ink: Ink = r.mark === "wrong" ? "red" : r.mark === "right" ? "green" : "ink", id = (i: number) => `r${k}b${i}`, W = r.title ? width(r.title, 27) : 0;
    return [
      ...(r.title ? [{ k: "text" as const, id: `t${k}`, x: 480, y: y - 112, t: r.title, size: 27, ink }] : []),
      ...(r.title && r.mark === "wrong" ? [{ k: "line" as const, pts: [[480 + W / 2 + 14, y - 132], [480 + W / 2 + 34, y - 110]] as [number, number][], ink, d: 0.2 }, { k: "line" as const, pts: [[480 + W / 2 + 35, y - 133], [480 + W / 2 + 13, y - 109]] as [number, number][], ink, d: 0.2 }] : r.title && r.mark === "right" ? [{ k: "line" as const, pts: [[480 + W / 2 + 12, y - 121], [480 + W / 2 + 21, y - 110], [480 + W / 2 + 40, y - 136]] as [number, number][], ink, d: 0.4 }] : []),
      ...r.boxes.flatMap((t, i): Shape[] => [
        ...(i ? [{ k: "arrow" as const, a: id(i - 1), b: id(i), ink, d: 0.4 }, ...(r.arrows[i - 1] ? [{ k: "text" as const, x: gap * i, y: y - 58, t: r.arrows[i - 1], size: Math.min(21, 21 * Math.min(1, (gap - 10) / width(r.arrows[i - 1], 21))), ink }] : [])] : []),
        { k: "box", id: id(i), x: gap * i + gap / 2, y, w, h: 88, t, ink }]).sort((a, b) => Number(a.k !== "box") - Number(b.k !== "box")),
      ...(r.note ? [{ k: "text" as const, x: 480, y: y + 92, t: r.note, size: 25, ink: "amber" as const }] : []),
    ];
  })) };
}

// A picture of what is on the board, with the student's own lines, for the mentor to look at.
export async function snapshot(svgs: (SVGSVGElement | null | undefined)[]): Promise<string | null> {
  const c = document.createElement("canvas"); c.width = 960; c.height = 600; const g = c.getContext("2d"); if (!g) return null;
  g.fillStyle = "#fff"; g.fillRect(0, 0, 960, 600);
  for (const s of svgs) if (s) {
    const copy = s.cloneNode(true) as SVGSVGElement; copy.setAttribute("width", "960"); copy.setAttribute("height", "600"); copy.setAttribute("font-family", "sans-serif");
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    try { await img.decode(); g.drawImage(img, 0, 0, 960, 600); } catch { return null; }
  }
  return c.toDataURL("image/png");
}
// The student's own pen. Lines are kept as points on the same 960 by 600 board.
export function Scribble({ value, onChange, on, svgRef, color = "#c2410c" }: { value: Stroke[]; onChange?: (v: Stroke[]) => void; on?: boolean; svgRef?: Ref<SVGSVGElement>; color?: string }) {
  const live = useRef<Stroke | null>(null);
  const at = (e: React.PointerEvent<SVGSVGElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(), k = Math.min(r.width / 960, r.height / 600); return [Math.round((e.clientX - r.left - (r.width - 960 * k) / 2) / k), Math.round((e.clientY - r.top - (r.height - 600 * k) / 2) / k)]; };
  return <svg ref={svgRef} viewBox="0 0 960 600" className={`scribble ${on ? "on" : ""}`} aria-hidden={!on} aria-label={on ? "Draw here" : undefined}
    onPointerDown={e => { if (!on) return; e.currentTarget.setPointerCapture(e.pointerId); live.current = [at(e)]; onChange?.([...value, live.current]); }}
    onPointerMove={e => { if (!live.current) return; const p = at(e), l = live.current.at(-1)!; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 5 || live.current.length > 390) return; live.current = [...live.current, p]; onChange?.([...value.slice(0, -1), live.current]); }}
    onPointerUp={() => { if (live.current && live.current.length < 2) onChange?.(value.slice(0, -1)); live.current = null; }} onPointerCancel={() => { live.current = null; }}>
    {value.map((s, i) => <path key={i} d={hand(s)} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />)}
  </svg>;
}
