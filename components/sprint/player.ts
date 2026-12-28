"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mouthAt } from "@/components/workplace/Character";
import type { Beat } from "@/lib/sprint/types";

// Plays a chapter like a film made of sentences. The position is always one number of seconds, so
// a student can stop, go back or jump to any moment, at any speed.
export const SPEEDS = [0.75, 1, 1.25, 1.5];
const GAP = 0.35;
export type Player = ReturnType<typeof usePlayer>;
export function usePlayer(beats: Beat[], on: { ask: (beat: number) => void; end: (beat: number) => void; quiet: boolean; stops?: Set<number> }) {
  const starts = useMemo(() => { const out: number[] = []; let n = 0; for (const b of beats) { out.push(n); n += b.secs + GAP; } return out; }, [beats]);
  const total = beats.length ? starts.at(-1)! + beats.at(-1)!.secs : 0;
  const [playing, setPlaying] = useState(false), [beat, setBeat] = useState(0), [speed, setSpeedState] = useState(1), [blocked, setBlocked] = useState(false);
  const r = useRef({ beat: 0, t: 0, playing: false, speed: 1, last: 0, asked: -1, turn: 0 }), audio = useRef<HTMLAudioElement | null>(null), raf = useRef(0), watch = useRef(new Set<(beat: number, t: number) => void>()), cb = useRef(on);
  useEffect(() => { cb.current = on; });
  const tell = useCallback(() => { for (const w of watch.current) w(r.current.beat, r.current.t); }, []);
  const hush = useCallback(() => { r.current.turn++; const a = audio.current; if (a) { a.onended = a.onerror = null; a.pause(); } }, []);

  const sound = useCallback(() => {
    const b = beats[r.current.beat], mine = ++r.current.turn; if (!b) return;
    const a = (audio.current ??= new Audio()); a.pause();
    if (!b.clip || cb.current.quiet || r.current.t >= b.secs - 0.1) { a.dataset.live = ""; return; }
    a.dataset.live = "1"; if (!a.src.endsWith(b.clip)) a.src = b.clip;
    a.currentTime = r.current.t; a.playbackRate = r.current.speed;
    const drop = () => { if (mine === r.current.turn) { a.dataset.live = ""; r.current.last = performance.now(); } };
    a.onended = drop; a.onerror = drop;
    a.play().then(() => setBlocked(false)).catch((e: Error) => { if (mine !== r.current.turn) return; if (e.name === "NotAllowedError") { r.current.playing = false; setPlaying(false); setBlocked(true); } else if (e.name !== "AbortError") drop(); });
    const next = beats[r.current.beat + 1]; if (next?.clip) void fetch(next.clip).catch(() => {});
  }, [beats]);
  const stop = useCallback(() => { r.current.playing = false; setPlaying(false); cancelAnimationFrame(raf.current); hush(); }, [hush]);
  const loop = useRef<(n: number) => void>(() => {});
  useEffect(() => { loop.current = now => {
    const c = r.current, b = beats[c.beat]; if (!c.playing || !b) return;
    const a = audio.current;
    if (a?.dataset.live === "1") { if (a.currentTime > 0 || c.t < 0.1) c.t = Math.max(c.t - 0.3, a.currentTime); } else c.t += Math.min(0.1, (now - c.last) / 1000) * c.speed;
    c.last = now; tell();
    if (c.t >= b.secs && a?.dataset.live !== "1" || c.t >= b.secs + GAP) {
      if (b.ask && c.asked !== c.beat) { c.asked = c.beat; c.t = b.secs; stop(); tell(); cb.current.ask(c.beat); return; }
      if (c.beat + 1 >= beats.length || (cb.current.stops?.has(c.beat) && c.asked !== c.beat)) { c.asked = c.beat; c.t = b.secs; stop(); tell(); cb.current.end(c.beat); return; }
      if (c.t >= b.secs + GAP || a?.dataset.live !== "1") { c.beat++; c.t = 0; setBeat(c.beat); tell(); sound(); }
    }
    raf.current = requestAnimationFrame(loop.current);
  }; });
  const play = useCallback(() => {
    const c = r.current; if (!beats.length) return;
    if (c.beat === beats.length - 1 && c.t >= beats[c.beat].secs - 0.05) { c.beat = 0; c.t = 0; c.asked = -1; setBeat(0); }
    else if (c.t >= beats[c.beat].secs - 0.05 && (!beats[c.beat].ask || c.asked === c.beat) && c.beat + 1 < beats.length) { c.beat++; c.t = 0; setBeat(c.beat); }
    c.playing = true; c.last = performance.now(); setPlaying(true); cancelAnimationFrame(raf.current); sound(); raf.current = requestAnimationFrame(loop.current);
  }, [beats, sound]);
  // go to a beat, and a second inside it
  const seek = useCallback((n: number, t = 0, go?: boolean) => {
    const c = r.current, was = c.playing; hush(); c.beat = Math.max(0, Math.min(beats.length - 1, n)); c.t = Math.max(0, Math.min(beats[c.beat]?.secs ?? 0, t)); c.asked = -1; c.last = performance.now(); setBeat(c.beat); tell();
    if (go ?? was) play(); else stop();
  }, [beats, hush, play, stop, tell]);
  const goto = useCallback((s: number, go?: boolean) => { let n = 0; while (n + 1 < beats.length && starts[n + 1] <= s) n++; seek(n, s - starts[n], go); }, [beats, starts, seek]);
  const setSpeed = useCallback((v: number) => { r.current.speed = v; setSpeedState(v); if (audio.current) audio.current.playbackRate = v; }, []);
  const subscribe = useCallback((w: (beat: number, t: number) => void) => { watch.current.add(w); w(r.current.beat, r.current.t); return () => { watch.current.delete(w); }; }, []);
  const mouth = useCallback(() => (r.current.playing ? mouthAt(beats[r.current.beat]?.mouth, r.current.t) : null), [beats]);
  const now = useCallback(() => ({ beat: r.current.beat, t: r.current.t, at: (starts[r.current.beat] ?? 0) + r.current.t }), [starts]);
  // sound switched on or off in the middle of a sentence
  useEffect(() => { if (r.current.playing) sound(); }, [on.quiet, sound]);
  // other sentences begin at the start. The same ones keep their place, also when React starts twice.
  const had = useRef(beats);
  useEffect(() => { const c = r.current; let t: ReturnType<typeof setTimeout> | undefined; if (had.current !== beats) { had.current = beats; c.beat = 0; c.t = 0; c.asked = -1; t = setTimeout(() => setBeat(c.beat), 0); } return () => { clearTimeout(t); c.playing = false; cancelAnimationFrame(raf.current); hush(); }; }, [beats, hush]);
  return useMemo(() => ({ beat, playing, blocked, speed, starts, total, play, pause: stop, seek, goto, setSpeed, subscribe, mouth, now }), [beat, playing, blocked, speed, starts, total, play, stop, seek, goto, setSpeed, subscribe, mouth, now]);
}
