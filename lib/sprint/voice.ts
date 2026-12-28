import "server-only";
import { createHash } from "node:crypto";
import { FIGURES } from "./figures";
import { COURSE, DAY2_INTRO, GUIDES } from "./course";
import { OPENERS } from "./narration";
import type { Beat, CaseId, Chapter, Line, Script, Shape } from "./types";
import clips from "./voice.json";
import { VOICES } from "./voices";

// Everything the mentor says that was written ahead is recorded (npm run voice) into public/voice
// under names that cannot be guessed. Conversations are live, see live.ts.
export const clipId = (text: string) => createHash("sha256").update([...Object.values(VOICES.mentor.lesson), text].join("|")).digest("hex").slice(0, 24);
export type Clip = { secs: number; mouth?: string; words?: number[] };
const pace = (text: string) => text.split(/\s+/).length / 2.5 + 0.8;
export function line(text: string): Line {
  const id = clipId(text), c = (clips as Record<string, Clip>)[id];
  return c ? { say: text, clip: `/voice/${id}.m4a`, secs: c.secs, mouth: c.mouth } : { say: text, secs: pace(text) };
}

// ── Turning a written script into a timed one
export const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const evenly = (say: string, secs: number) => { const w = say.split(/\s+/), all = w.join("").length + w.length; let n = 0; return w.map(x => { const t = 0.15 + ((secs - 0.5) * n) / all; n += x.length + 1; return Math.round(t * 100) / 100; }); };
function moment(say: string, words: number[], at: string | number | undefined, after: number): number {
  if (at === undefined) return after;
  if (typeof at === "number") return at;
  const w = say.split(/\s+/).map(bare), want = at.split(/\s+/).map(bare).filter(Boolean);
  const i = w.findIndex((_, n) => want.every((x, k) => (k === want.length - 1 ? w[n + k]?.startsWith(x) : w[n + k] === x)));
  if (i < 0) throw new Error(`The script never says "${at}" in: ${say}`);
  return words[i];
}
const LONG: Record<Shape["k"], number> = { box: 0.9, db: 1, phone: 0.9, person: 0.8, text: 0.5, arrow: 0.7, line: 1, ring: 0.8, cross: 0.4, tick: 0.4, dots: 1.1, go: 1.6, count: 1.2 };
export function timed(b: Script): Beat {
  const l = line(b.say), words = (clips as Record<string, Clip>)[clipId(b.say)]?.words ?? evenly(b.say, l.secs);
  let end = 0.2;
  const draw = (b.draw ?? []).map(s => { const at = moment(b.say, words, s.at, end), d = s.d ?? (s.k === "text" ? Math.max(0.35, s.t.length * 0.05) : LONG[s.k]); end = at + d; return { ...s, at, d }; });
  // a drawing that starts late in the sentence is still finished before the next one begins
  return { say: b.say, on: b.on, scene: b.scene, clip: l.clip, mouth: l.mouth, words, secs: Math.round(Math.max(l.secs, end + 0.2) * 100) / 100, ask: b.ask?.q, draw, marks: (b.marks ?? []).map(m => ({ ...m, at: moment(b.say, words, m.at, 0.3) })) };
}
export function chapter(id: string): Chapter | null {
  if (!Object.hasOwn(COURSE, id)) return null;
  const g = Object.hasOwn(GUIDES, id) ? GUIDES[id as CaseId] : null;
  // the answer, the explanation and the hints stay here until they are needed
  const guide = g ? { read: g.read.map(r => ({ lines: r.lines, line: line(r.say) })), look: line(g.look), q: g.q, compare: g.compare.map(c => ({ old: c.old, fresh: c.fresh, line: line(c.say) })) } : undefined;
  return { id, blocks: COURSE[id].blocks.map(b => ({ ...b, fig: FIGURES[`${id}.${b.id}`] })), beats: COURSE[id].beats.map(timed), guide };
}
export const extras = () => ({ day2: DAY2_INTRO.map(timed), openers: Object.fromEntries(Object.entries(OPENERS).map(([k, t]) => [k, line(t)])) });
