"use client";
import { useEffect, useRef } from "react";
import { Bot, Bug, Clock, CreditCard, Database, House, KeyRound, Laptop, Lock, MessagesSquare, Package, Rocket, School, Server, Store, User, Users, type LucideIcon } from "lucide-react";
import type { Frame, FrameNode, FrameWire, Sketch, Tone } from "@/lib/sprint/types";

// Draws one frame of the mentor's story. Boxes keep their id between frames, so they glide.
const ICON: Record<string, LucideIcon> = { bot: Bot, bug: Bug, clock: Clock, card: CreditCard, db: Database, home: House, key: KeyRound, laptop: Laptop, lock: Lock, message: MessagesSquare, box: Package, rocket: Rocket, school: School, server: Server, store: Store, user: User, users: Users };
const FILL: Record<Tone, [string, string]> = { plain: ["#ffffff", "#c6d3de"], teal: ["#e2f3f7", "#1a93ac"], good: ["#e4f5ea", "#16a34a"], warn: ["#fdf1d8", "#e5a83a"], bad: ["#fdecec", "#e5484d"], ghost: ["#ffffff00", "#8ba0b2"], text: ["none", "none"] };
const INK: Record<Tone, string> = { plain: "#7d93a6", teal: "#1a93ac", good: "#16a34a", warn: "#c98a1c", bad: "#e5484d", ghost: "#7d93a6", text: "#33475b" };

function edge(n: FrameNode, tx: number, ty: number, gap = 6) {
  const dx = tx - n.x, dy = ty - n.y, k = Math.min((n.w / 2 + gap) / (Math.abs(dx) || 1e-6), (n.h / 2 + gap) / (Math.abs(dy) || 1e-6), 1);
  return { x: n.x + dx * k, y: n.y + dy * k };
}
function Wire({ w, a, b }: { w: FrameWire; a: FrameNode; b: FrameNode }) {
  const bend = w.bend ?? 0, len = Math.hypot(b.x - a.x, b.y - a.y) || 1, cx = (a.x + b.x) / 2 - ((b.y - a.y) / len) * -bend, cy = (a.y + b.y) / 2 + ((b.x - a.x) / len) * bend;
  const p = edge(a, cx, cy), q = edge(b, cx, cy), d = `M${p.x} ${p.y}Q${cx} ${cy} ${q.x} ${q.y}`, mx = (p.x + 2 * cx + q.x) / 4, my = (p.y + 2 * cy + q.y) / 4, ink = INK[w.tone ?? "plain"];
  const secs = Math.max(1.1, len / 260) * (w.both ? 2 : 1), wide = (w.t?.length ?? 0) * 9.2 + 16;
  return <g className="bIn" style={{ animationDelay: `${w.at ?? 0.25}s` }}>
    <path d={d} fill="none" stroke={ink} strokeWidth="2.5" strokeDasharray={w.cut ? "7 7" : undefined} strokeLinecap="round" markerEnd={w.cut ? undefined : `url(#b-${w.tone ?? "plain"})`} />
    {w.run && !w.cut && <circle className="bDot" r="7" fill={ink}><animateMotion path={d} dur={`${secs}s`} repeatCount="indefinite" {...(w.both ? { keyPoints: "0;1;0", keyTimes: "0;0.5;1", calcMode: "linear" } : {})} /></circle>}
    {w.t && <g transform={`translate(${mx} ${my})`}><rect x={-wide / 2} y="-14" width={wide} height="28" rx="14" fill="#fff" stroke={ink} strokeWidth="1.5" /><text textAnchor="middle" y="5.5" fontSize="16" fontWeight="600" fill="#0c1b2a">{w.t}</text></g>}
    {w.cut && <g transform={`translate(${mx} ${my - (w.t ? 32 : 0)})`} stroke={ink} strokeWidth="5" strokeLinecap="round"><path d="M-9 -9L9 9M9 -9L-9 9" /></g>}
  </g>;
}
function Box({ n, i }: { n: FrameNode; i: number }) {
  const tone = n.tone ?? "plain", [fill, line] = FILL[tone], Icon = n.icon ? ICON[n.icon] : null, text = tone === "text";
  const size = text ? 18 : 21, rows: number[] = [...(Icon ? [34] : []), ...(n.t ? [size + 3] : []), ...(n.s ? [21] : [])], top = n.y - rows.reduce((x, y) => x + y, 0) / 2, y1 = top + (Icon ? 34 : 0), y2 = y1 + (n.t ? size + 3 : 0);
  const fit = (s: string, px: number) => (s.length * px * 0.56 > n.w - 14 ? { textLength: n.w - 18, lengthAdjust: "spacingAndGlyphs" as const } : {});
  return <g className="bMove" style={{ transform: `translate(${n.x}px,${n.y}px)` }}><g className="bIn" style={{ animationDelay: `${n.at ?? i * 0.08}s` }}><g transform={`translate(${-n.x} ${-n.y})`}>
    {!text && <rect className="bRect" x={n.x - n.w / 2} y={n.y - n.h / 2} width={n.w} height={n.h} rx={Math.min(18, n.h / 2)} fill={fill} stroke={line} strokeWidth="2" strokeDasharray={tone === "ghost" ? "6 6" : undefined} />}
    {Icon && <Icon x={n.x - 14} y={top} width={28} height={28} stroke={INK[tone]} strokeWidth={2} />}
    {n.t && <text x={n.x} y={y1 + size - 1} textAnchor="middle" fontSize={size} fontWeight="600" fill={text ? INK.text : "#0c1b2a"} {...fit(n.t, size)}>{n.t}</text>}
    {n.s && <text x={n.x} y={y2 + 16} textAnchor="middle" fontSize="17" fill="#4a5d6f" {...fit(n.s, 17)}>{n.s}</text>}
  </g></g></g>;
}
function Tally({ t }: { t: NonNullable<Frame["tally"]> }) {
  const ref = useRef<SVGTSpanElement>(null), { from = 0, to, at = 0.4 } = t;
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const show = (v: number) => { el.textContent = Math.round(v).toLocaleString("en"); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { show(to); return; }
    show(from);
    let raf = 0; const start = performance.now() + at * 1000, tick = (now: number) => { const k = Math.max(0, Math.min(1, (now - start) / 1500)); show(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, at]);
  return <text x={t.x} y={t.y} textAnchor="middle"><tspan ref={ref} fontSize="46" fontWeight="500" fontFamily="var(--font-fraunces), Georgia, serif" fill={t.tone ? INK[t.tone] : "#0c1b2a"} /><tspan dx="10" fontSize="19" fill="#4a5d6f">{t.t}</tspan></text>;
}
export function Board({ frame, label }: { frame: Frame; label: string }) {
  const at = new Map(frame.nodes.map(n => [n.id, n])), key = JSON.stringify(frame.wires ?? []);
  return <div className="board"><svg viewBox="0 0 640 400" role="img" aria-label={label}>
    <defs>{(Object.keys(INK) as Tone[]).map(t => <marker key={t} id={`b-${t}`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z" fill={INK[t]} /></marker>)}</defs>
    {frame.dots?.map(d => <g key={d.id}>{Array.from({ length: d.n }, (_, i) => <rect key={i} className="bIn" style={{ animationDelay: `${(d.at ?? 0) + i * 0.006}s` }} x={d.x + (i % d.cols) * 17} y={d.y + Math.floor(i / d.cols) * 17} width="13" height="13" rx="3.5" fill={INK[d.tone]} />)}</g>)}
    <g key={key}>{frame.wires?.map((w, i) => { const a = at.get(w.a), b = at.get(w.b); return a && b ? <Wire key={i} w={w} a={a} b={b} /> : null; })}</g>
    {frame.nodes.map((n, i) => <Box key={n.id} n={n} i={i} />)}
    {frame.tally && <Tally key={`${frame.tally.to}${frame.tally.t}`} t={frame.tally} />}
  </svg></div>;
}
// The small picture the mentor can draw while answering a question.
export function sketch(s: Sketch): Frame {
  const n = s.boxes.length, w = Math.min(170, 620 / n - (n > 3 ? 34 : 60)), x = (i: number) => 10 + w / 2 + (i * (620 - w)) / (n - 1);
  const boxes = s.boxes.map((t, i): FrameNode => {
    const words = t.split(" "), cut = t.length > 11 && words.length > 1 ? Math.ceil(words.length / 2) : words.length;
    return { id: `k${i}`, x: x(i), y: 200, w, h: 110, t: words.slice(0, cut).join(" "), s: words.slice(cut).join(" ") || undefined, tone: i ? "plain" : "teal", at: i * 0.7 };
  });
  const labels = s.arrows.map((t, i): FrameNode => ({ id: `a${i}`, x: (x(i) + x(i + 1)) / 2, y: i % 2 ? 300 : 110, w: 250, h: 30, t, tone: "text", at: 0.8 + i * 0.7 }));
  return { nodes: [...boxes, ...labels], wires: boxes.slice(1).map((_, i) => ({ a: `k${i}`, b: `k${i + 1}`, run: true, at: 0.5 + i * 0.7 })) };
}
