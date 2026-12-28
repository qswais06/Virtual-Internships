import type { Design, PartKind, Sticky } from "./types";

// The whiteboard: 960 by 640, parts and stickies have their middle at x and y. The board is the
// truth. The lists other places read (decisions, problems, questions) are made from the stickies.
export const BOARD = { w: 960, h: 640 }, PART = { w: 138, h: 66 }, STICKY = { w: 132, h: 74 };
const COLUMN: Record<PartKind, number> = { people: 86, guard: 276, app: 470, data: 664, outside: 870 };
type Spot = { x: number; y: number };
const clear = (s: Spot, all: Spot[], w: number, h: number) => all.every(o => Math.abs(o.x - s.x) >= w || Math.abs(o.y - s.y) >= h);
export const inside = (x: number, y: number, w: number, h: number): Spot => ({ x: Math.round(Math.max(w / 2 + 4, Math.min(BOARD.w - w / 2 - 4, x))), y: Math.round(Math.max(h / 2 + 4, Math.min(BOARD.h - h / 2 - 4, y))) });
// a free place, as close as possible to where it wants to be
export function freeSpot(want: Spot, taken: Spot[], w: number, h: number): Spot {
  let best: Spot | null = null, far = Infinity;
  for (let y = h / 2 + 8; y <= BOARD.h - h / 2; y += 24) for (let x = w / 2 + 8; x <= BOARD.w - w / 2; x += 24) { const d = Math.hypot((x - want.x) * 1.6, y - want.y); if (d < far && clear({ x, y }, taken, w + 14, h + 14)) { best = { x, y }; far = d; } }
  return best ?? inside(want.x, want.y, w, h);
}
const spots = (d: Design) => [...d.parts.filter(p => p.x !== undefined), ...(d.stickies ?? [])] as Spot[];
export const nextTo = (d: Design, kind: PartKind) => freeSpot({ x: COLUMN[kind], y: 200 }, spots(d), PART.w, PART.h);
const nid = () => Math.random().toString(36).slice(2, 9);
const like = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// what the lists say, from what is on the board
export function lists(d: Design): Design {
  const s = d.stickies ?? [], of = (k: Sticky["kind"]) => s.filter(x => x.kind === k && x.text.trim());
  return { ...d, flow: [], decisions: of("idea").map(x => ({ choice: x.text, why: x.more ?? "" })), edgeCases: of("problem").map(x => ({ what: x.text, handling: x.more ?? "", ...(x.on ? { part: x.on } : {}) })), openQuestions: of("question").map(x => x.text) };
}
// A design that was written by a model or an older version has no places yet. Everything that was on
// the board before keeps its place, only new things look for one.
export function settleBoard(next: Design, old?: Design | null): Design {
  const d: Design = { ...next, parts: next.parts.map(p => { const o = old?.parts.find(x => x.id === p.id); return p.x !== undefined ? p : o?.x !== undefined ? { ...p, x: o.x, y: o.y } : { ...p }; }) }, was = old?.stickies ?? [];
  if (!next.stickies) {
    const keep = (kind: Sticky["kind"], text: string, more = "", on?: string): Sticky => { const o = was.find(x => x.kind === kind && like(x.text, text)); return { id: o?.id ?? nid(), kind, text, ...(more ? { more } : {}), x: o?.x ?? NaN, y: o?.y ?? NaN, ...(on ?? o?.on ? { on: on ?? o?.on } : {}) }; };
    d.stickies = [...was.filter(x => x.kind === "note"), ...next.edgeCases.map(e => keep("problem", e.what, e.handling, e.part)), ...next.decisions.map(e => keep("idea", e.choice, e.why)), ...next.openQuestions.map(t => keep("question", t))];
  }
  const taken: Spot[] = [...d.parts.filter(p => p.x !== undefined), ...d.stickies!.filter(s => Number.isFinite(s.x))] as Spot[];
  for (const p of d.parts) if (p.x === undefined) { const s = freeSpot({ x: COLUMN[p.kind], y: 60 + 100 * d.parts.filter(o => o.kind === p.kind && o.x !== undefined).length + 60 }, taken, PART.w + 20, PART.h + 34); p.x = s.x; p.y = s.y; taken.push(s); }
  d.stickies = d.stickies!.map(s => { if (Number.isFinite(s.x)) return s; const p = d.parts.find(x => x.id === s.on), f = freeSpot(p ? { x: p.x!, y: p.y! + 80 } : { x: 480, y: 580 }, taken, STICKY.w, STICKY.h); taken.push(f); return { ...s, ...f }; });
  return lists(d);
}

// ── Small signs that a first solution is worth showing. They guide, they never block.
export type Sign = { id: string; name: string; ok: boolean };
export function signs(d: Design, file: string, fileOf: (p: Design["parts"][number]) => string | null): Sign[] {
  const s = d.stickies ?? [], next = (id: string) => d.links.filter(l => l.from === id).map(l => l.to), seen = new Set<string>(), todo = d.parts.filter(p => p.kind === "people").map(p => p.id);
  while (todo.length) { const x = todo.pop()!; if (!seen.has(x)) { seen.add(x); todo.push(...next(x)); } }
  const mine = d.parts.filter(p => fileOf(p) === file);
  return [
    { id: "way", name: "One order can travel from the buyer to where it is saved", ok: d.parts.some(p => p.kind === "data" && seen.has(p.id)) },
    { id: "mine", name: "Your own part is on the board and connected", ok: mine.some(p => d.links.some(l => l.from === p.id || l.to === p.id)) },
    { id: "notes", name: "Three things from your notebook are on it", ok: s.filter(x => x.kind === "note").length >= 3 },
    { id: "idea", name: "One idea, and why", ok: s.some(x => x.kind === "idea" && x.more) },
    { id: "wrong", name: "One thing that can go wrong, and what you do then", ok: s.some(x => x.kind === "problem" && x.more) },
  ];
}
// Two people had the same board open. What one of them changed since base goes on top of how it looks now.
export function together(base: Design, mine: Design, now: Design): Design {
  const mix = <T,>(b: T[], m: T[], n: T[], key: (x: T) => string): T[] => {
    const B = new Map(b.map(x => [key(x), JSON.stringify(x)])), M = new Map(m.map(x => [key(x), x])), N = new Set(n.map(key));
    return [...n.flatMap(x => { const k = key(x), y = M.get(k); return y === undefined ? (B.has(k) ? [] : [x]) : [JSON.stringify(y) === B.get(k) ? x : y]; }), ...m.filter(x => !N.has(key(x)) && !B.has(key(x)))];
  };
  const parts = mix(base.parts, mine.parts, now.parts, p => p.id), ids = new Set(parts.map(p => p.id));
  return lists({ ...now, parts, links: mix(base.links, mine.links, now.links, l => `${l.from}>${l.to}`).filter(l => ids.has(l.from) && ids.has(l.to)), stickies: mix(base.stickies ?? [], mine.stickies ?? [], now.stickies ?? [], s => s.id).map(s => (s.on && !ids.has(s.on) ? { ...s, on: undefined } : s)) });
}

// Without a model the pencil still understands plain sentences about parts: "put a waiting line
// between the website and the payments", "the payments write to orders", "remove the gate".
const NAMED: [RegExp, string, PartKind][] = [
  [/payment company|\bbank\b|card company/i, "Payment company", "outside"], [/waiting line|payment queue|\bqueue\b/i, "Waiting line", "guard"], [/\bpayments?\b|\bcharges?\b/i, "Payments", "app"],
  [/\bgate\b|rate limit(er)?|\blimiter\b/i, "Gate", "guard"], [/page cop(y|ies)|\bcache\b|\bcdn\b/i, "Page copies", "data"], [/load balancer/i, "Load balancer", "guard"], [/\bstock\b|\binventory\b/i, "Stock", "data"], [/\borders\b/i, "Orders", "data"],
  [/\bwebsite\b|\bsite\b/i, "Website", "app"], [/\bstaff\b|\btill\b|\bemployees?\b/i, "Staff", "people"], [/\bbuyers?\b|\bcustomers?\b/i, "Buyers", "people"], [/\bdatabase\b/i, "Database", "data"],
];
export function pencil(doc: Design, said: string): { doc: Design; did: string[] } {
  const d: Design = structuredClone(doc), did: string[] = [], find = (name: string, re: RegExp) => d.parts.find(p => p.name.toLowerCase() === name.toLowerCase()) ?? d.parts.find(p => re.test(p.name));
  const link = (a: string, b: string) => { if (a !== b && !d.links.some(l => l.from === a && l.to === b)) { d.links.push({ from: a, to: b, label: "" }); did.push(`an arrow from ${d.parts.find(p => p.id === a)!.name} to ${d.parts.find(p => p.id === b)!.name}`); } };
  for (const line of said.split(/[.;!?\n]+|,?\s+(?:and then|then|and let|and make|but)\s+/i)) {
    let rest = line; const hits: { at: number; end: number; name: string; kind: PartKind; re: RegExp }[] = [];
    for (const [re, name, kind] of NAMED) for (let m = re.exec(rest); m; m = re.exec(rest)) { hits.push({ at: m.index, end: m.index + m[0].length, name, kind, re }); rest = rest.slice(0, m.index) + "\u0000".repeat(m[0].length) + rest.slice(m.index + m[0].length); }
    hits.sort((a, b) => a.at - b.at); if (!hits.length) continue;
    if (/\b(remove|delete|erase|take (out|away)|drop)\b/i.test(line)) { for (const h of hits.slice(0, 1)) { const p = find(h.name, h.re); if (p) { d.parts = d.parts.filter(x => x !== p); d.links = d.links.filter(l => l.from !== p.id && l.to !== p.id); did.push(`${p.name} is gone`); } } continue; }
    if (!/\b(put|add|draw|connect|use|need|let|make|send|sends|write|writes|read|reads|ask|asks|goes?|talks?|calls?|place|link|between|to|into|from|in front of|behind)\b/i.test(line)) continue;
    const part = (h: (typeof hits)[number], near?: Design["parts"][number][]) => { const had = find(h.name, h.re); if (had) return had; const p = { id: `p${nid()}`, name: h.name, kind: h.kind } as Design["parts"][number], by = near?.filter(x => x.x !== undefined) ?? []; if (by.length) Object.assign(p, freeSpot({ x: by.reduce((n, x) => n + x.x!, 0) / by.length, y: by.reduce((n, x) => n + x.y!, 0) / by.length }, [...d.parts.filter(x => x.x !== undefined), ...(d.stickies ?? [])] as Spot[], PART.w + 20, PART.h + 34)); d.parts.push(p); did.push(h.name); return p; };
    const cut = line.search(/\bbetween\b/i), first = hits.filter(h => h.at < cut).at(-1), ends = hits.filter(h => h.at > cut).slice(0, 2);
    if (cut >= 0 && first && ends.length === 2) { const a = part(ends[0]), b = part(ends[1]), m = part(first, [a, b]); d.links = d.links.filter(l => !(l.from === a.id && l.to === b.id)); link(a.id, m.id); link(m.id, b.id); continue; }
    const all = hits.map(h => part(h));
    for (let i = 0; i + 1 < hits.length; i++) { const gap = line.slice(hits[i].end, hits[i + 1].at); if (/\bin front of\b|\bbefore\b/i.test(gap) || /\b(to|into|asks?|reads?|writes?|calls?|sends?|with)\b|->/i.test(gap)) link(all[i].id, all[i + 1].id); else if (/\bbehind\b|\bafter\b|\bfrom\b/i.test(gap)) link(all[i + 1].id, all[i].id); }
  }
  return { doc: d, did };
}
