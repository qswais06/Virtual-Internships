"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import Character, { mouthAt, VoiceLevel } from "../../Character";
import { StoreContext, createMemoryStore } from "../store";
import { seedState } from "../seed";
import { taskDemo } from "../views/TaskWizard";
import SceneStage from "./Scenes";
import { GUIDE, NARRATOR, type Beat, type Step, type When } from "./script";
import { EXAMPLE_BRIEF, EXAMPLE_QUESTIONS, EXAMPLE_SPEC } from "./example";
import d from "../../internship/director/director.module.css";
import p from "../../internship/panel.module.css";

// The console guide: a narrated walkthrough that plays the real console on the sample cohort,
// kept in memory so nothing is saved, with the same motion scenes, character, captions,
// spotlight and cursor as the internship's onboarding. The cursor clicks and types into the
// real screens. Each chapter starts from a fresh console, so chapters can be played alone.
//
// capture: for rendering the guide to a video. No audio, no controls; the clock runs on
// performance.now, so a recorder that drives a virtual clock gets every frame exactly, and
// window.__guide reports when each clip starts.

const AUDIO_BASE = "/workplace/console/audio";
const GAP = 0.55;
const TOP = 130; // below the console's top bar
const BOTTOM = 210; // above the captions

type Manifest = Record<string, { duration: number; mouth?: string }>;
type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
type GuideLog = { ready: boolean; starts: { id: string; t: number }[]; ended: boolean };
declare global { interface Window { __guide?: GuideLog } }

const estimate = (text: string) => text.split(/\s+/).length / 2.55 + 0.4;
const at = (when: When, beat: Beat, duration: number) => {
  if (typeof when === "number") return when * duration;
  const i = beat.text.indexOf(when);
  return i < 0 ? 0 : (i / beat.text.length) * duration;
};
const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const textOf = (step: Extract<Step, { do: "type" }>) => (step.text === "EXAMPLE_BRIEF" ? EXAMPLE_BRIEF : step.text);

// ── finding things on screen (the path syntax is described in script.ts)
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const label = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
function one(root: ParentNode, part: string): Element | null {
  const all = (sel: string) => [...root.querySelectorAll(sel)].filter(visible);
  const last = <T,>(list: T[]) => list[list.length - 1] ?? null;
  if (part === "dialog") return last(all('[role="dialog"]'));
  if (part.startsWith("@")) return all(`[data-tour="${CSS.escape(part.slice(1))}"]`)[0] ?? null;
  if (part.startsWith("#")) return (root as Element).children?.[Number(part.slice(1))] ?? null;
  const [kind, ...rest] = part.split(":");
  const text = rest.join(":");
  switch (kind) {
    case "nav": return all('nav[aria-label="Console"] button').find(b => label(b).startsWith(text)) ?? null;
    case "btn": return last(all("button").filter(b => label(b).startsWith(text)));
    case "tab": return last(all('[role="tab"]').filter(b => label(b).startsWith(text)));
    case "ph": return last(all("input, textarea").filter(e => (e.getAttribute("placeholder") ?? "").startsWith(text)));
    case "field": {
      const byLabel = last(all("label").filter(l => label(l).startsWith(text) && l.getAttribute("for")));
      const control = byLabel ? document.getElementById(byLabel.getAttribute("for")!) : null;
      return control ?? last(all("[aria-label]").filter(e => e.getAttribute("aria-label") === text));
    }
    case "row": return all("li, tr, label").filter(e => label(e).includes(text)).sort((a, b) => label(a).length - label(b).length)[0] ?? null;
    default: return null;
  }
}
function find(path: string): HTMLElement | null {
  let root: ParentNode = document;
  let el: Element | null = null;
  for (const part of path.split(" > ")) {
    el = one(root, part.trim());
    if (!el) return null;
    root = el;
  }
  return el as HTMLElement | null;
}
function pointOn(path: string): () => Point | null {
  let el: HTMLElement | null = null;
  return () => {
    if (!el || !el.isConnected) el = find(path);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + Math.min(r.width / 2, 110), y: r.top + Math.min(r.height / 2, 46) };
  };
}
function scrollParent(el: HTMLElement): HTMLElement {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 2) return n;
  }
  return document.scrollingElement as HTMLElement;
}
// React only hears about a value set the way the browser sets it.
function setValue(el: HTMLElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export default function Guide({ capture = false, onDone, children }: { capture?: boolean; onDone: () => void; children: (key: number) => ReactNode }) {
  const beats = GUIDE;
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [frac, setFrac] = useState(0);
  const [ended, setEnded] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  // Each chapter starts on a fresh copy of the sample cohort, kept only in memory.
  const [{ mount, store }, setStage] = useState(() => ({ mount: 0, store: createMemoryStore(seedState(Date.now())) }));
  const cursor = useRef<HTMLDivElement>(null);
  const spotEl = useRef<HTMLDivElement>(null);
  const engine = useRef({ audio: null as HTMLAudioElement | null, offset: 0, startedAt: 0, endedAt: 0, duration: 1, t: 0, fired: new Set<number>(), tried: new Map<number, number>(), done: new Set<number>(), beat: 0, playing: true, advanced: false });
  const spotState = useRef({ name: null as string | null, el: null as HTMLElement | null, foundAt: 0, from: null as Box | null, start: 0, box: null as Box | null });
  const pointer = useRef({ x: -100, y: -100, from: { x: 0, y: 0 } as Point, to: null as null | (() => Point | null), start: 0, dur: 700, arrive: null as null | (() => void) });
  const scroller = useRef<null | { el: HTMLElement; from: number; to: number; start: number; dur: number }>(null);
  const typed = useRef(new Map<string, string>());
  const reduced = useRef(false);
  const envelopes = useRef<Manifest>({});
  const beat = beats[index];

  useEffect(() => {
    fetch(`${AUDIO_BASE}/manifest.json`, { cache: "no-store" }).then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(m => { envelopes.current = m as Manifest; setManifest(m as Manifest); });
  }, []);
  const dur = useCallback((b: Beat) => manifest?.[b.id]?.duration ?? estimate(b.text), [manifest]);

  // The add task wizard plays a saved example instead of calling the AI.
  useEffect(() => {
    taskDemo.current = async body => { await wait(body.stage === "questions" ? 900 : 1600); return body.stage === "questions" ? { questions: EXAMPLE_QUESTIONS } : { spec: EXAMPLE_SPEC }; };
    return () => { taskDemo.current = null; };
  }, []);
  useEffect(() => {
    if (capture) window.__guide = { ready: false, starts: [], ended: false };
    reduced.current = !capture && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pointer.current.x = window.innerWidth * 0.62; pointer.current.y = window.innerHeight * 0.58;
  }, [capture]);

  const voiceLevel = useCallback(() => {
    const e = engine.current;
    const env = envelopes.current[beats[e.beat].id]?.mouth;
    if (capture) return e.t > e.duration ? false : mouthAt(env, e.t) ?? null;
    if (!e.audio) return null;
    if (e.audio.paused || e.audio.ended) return false;
    return mouthAt(env, e.audio.currentTime);
  }, [beats, capture]);

  // ── cursor, spotlight and scrolling
  const glide = useCallback((to: () => Point | null, arrive?: () => void) => {
    const c = pointer.current;
    c.from = { x: c.x, y: c.y }; c.to = to; c.start = performance.now();
    c.dur = reduced.current ? 1 : 700; c.arrive = arrive ?? null;
  }, []);
  const ripple = useCallback(() => {
    const { x, y } = pointer.current;
    const id = performance.now() + Math.random();
    setRipples(r => [...r, { id, x, y }]);
    window.setTimeout(() => setRipples(r => r.filter(z => z.id !== id)), 700);
  }, []);
  const spotTo = useCallback((name: string | null) => {
    const sp = spotState.current;
    if (sp.name === name) return;
    sp.from = sp.box && !reduced.current ? sp.box : null;
    sp.name = name; sp.el = null; sp.foundAt = 0; sp.start = performance.now();
  }, []);
  const scrollTo = useCallback((el: HTMLElement, to: number) => {
    const max = el.scrollHeight - el.clientHeight;
    const goal = Math.max(0, Math.min(max, to));
    if (Math.abs(goal - el.scrollTop) < 2) return;
    scroller.current = { el, from: el.scrollTop, to: goal, start: performance.now(), dur: reduced.current ? 1 : 850 };
  }, []);
  // Bring an element into the part of the screen the captions do not cover.
  const reveal = useCallback((el: HTMLElement) => {
    const r = el.getBoundingClientRect(), bottom = window.innerHeight - BOTTOM;
    if (r.top >= TOP - 40 && (r.bottom <= bottom || r.top <= TOP + 60)) return;
    const box = scrollParent(el);
    const room = bottom - TOP;
    const offset = r.height < room ? r.top - TOP - (room - r.height) / 3 : r.top - TOP;
    scrollTo(box, box.scrollTop + offset);
  }, [scrollTo]);

  const remount = useCallback(() => {
    setStage(r => ({ mount: r.mount + 1, store: createMemoryStore(seedState(Date.now())) }));
    window.scrollTo(0, 0);
    scroller.current = null;
    spotTo(null);
  }, [spotTo]);

  // ── steps. A step whose target is not on screen yet waits for it (up to three seconds).
  const apply = useCallback((step: Step): boolean => {
    if (step.do === "reset") { remount(); return true; }
    if (step.do === "spot") {
      const el = step.target ? find(step.target) : null;
      if (step.target && !el) return false;
      if (el) reveal(el);
      spotTo(step.target);
      return true;
    }
    const el = find(step.target);
    if (!el) return false;
    switch (step.do) {
      case "cursor": reveal(el); glide(pointOn(step.target)); break;
      case "click": {
        reveal(el);
        const target = step.target;
        glide(pointOn(target), () => { ripple(); find(target)?.click(); });
        break;
      }
      case "scroll": {
        const box = scrollParent(el);
        if (step.by) scrollTo(box, (scroller.current?.el === box ? scroller.current.to : box.scrollTop) + step.by); else reveal(el);
        break;
      }
      case "type": reveal(el); el.focus({ preventScroll: true }); glide(pointOn(step.target)); break;
      case "choose": {
        if (el instanceof HTMLSelectElement) setValue(el, step.value === "last" ? el.options[el.options.length - 1]?.value ?? "" : step.value);
        break;
      }
    }
    return true;
  }, [glide, ripple, spotTo, reveal, scrollTo, remount]);

  const progress = useCallback((step: Step, f: number) => {
    if (step.do !== "type") return;
    const el = find(step.target);
    if (!el) return;
    const full = textOf(step);
    const text = full.slice(0, Math.round(full.length * Math.min(1, Math.max(0, f))));
    const slot = `${step.target}:${full.length}`;
    if (typed.current.get(slot) === text) return;
    typed.current.set(slot, text);
    setValue(el, text);
  }, []);

  // ── start a beat
  useEffect(() => {
    if (!manifest) return;
    const e = engine.current;
    e.audio?.pause();
    e.fired = new Set(); e.tried = new Map(); e.done = new Set(); e.offset = 0; e.t = 0; e.startedAt = performance.now(); e.beat = index; e.advanced = false;
    e.duration = dur(beats[index]);
    typed.current.clear();
    if (capture) { window.__guide?.starts.push({ id: beats[index].id, t: performance.now() / 1000 }); if (window.__guide) window.__guide.ready = true; return; }
    const audio = new Audio(`${AUDIO_BASE}/${beats[index].id}.mp3`);
    audio.muted = muted;
    audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) e.duration = audio.duration; };
    audio.onended = () => { e.endedAt = performance.now(); };
    audio.onerror = () => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } };
    e.audio = audio;
    if (e.playing) audio.play().catch(() => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } });
    return () => { audio.pause(); audio.onerror = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, run, manifest]);

  useEffect(() => { if (engine.current.audio) engine.current.audio.muted = muted; }, [muted]);
  useEffect(() => {
    const e = engine.current;
    e.playing = playing;
    if (playing) { e.startedAt = performance.now(); e.audio?.play().catch(() => {}); }
    else { if (!e.audio) e.offset += (performance.now() - e.startedAt) / 1000; e.audio?.pause(); }
  }, [playing]);

  // ── the clock
  useEffect(() => {
    if (!manifest) return;
    let raf = 0, lastFrac = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const e = engine.current;
      const b = beats[e.beat];
      const now = performance.now();
      const t = e.audio ? (e.audio.ended ? e.duration + (now - e.endedAt) / 1000 : e.audio.currentTime) : e.offset + (e.playing ? (now - e.startedAt) / 1000 : 0);
      e.t = t;
      const duration = e.duration;
      b.steps.forEach((step, i) => {
        const start = at(step.at, b, duration);
        if (t < start) return;
        if (!e.fired.has(i)) {
          const first = e.tried.get(i) ?? t;
          e.tried.set(i, first);
          if (apply(step) || t - first > 3) e.fired.add(i);
          else return;
        }
        if (step.do === "type" && !e.done.has(i)) {
          const until = at(step.until, b, duration);
          const f = (t - start) / Math.max(0.4, until - start);
          progress(step, f);
          if (f >= 1) e.done.add(i);
        }
      });
      const f = Math.min(1, t / duration);
      if (Math.abs(f - lastFrac) > 0.01) { lastFrac = f; setFrac(f); }

      const s = scroller.current;
      if (s) {
        const k = Math.min(1, (now - s.start) / s.dur);
        s.el.scrollTop = mix(s.from, s.to, easeInOut(k));
        if (k >= 1) scroller.current = null;
      }

      const node = spotEl.current, sp = spotState.current;
      if (node) {
        if (sp.name && (!sp.el || !sp.el.isConnected || now - sp.foundAt > 400)) { sp.el = find(sp.name); sp.foundAt = now; }
        const el = sp.name ? sp.el : null;
        if (el) {
          const r = el.getBoundingClientRect(), pad = 8, top = Math.max(4, r.top - pad);
          const goal: Box = { x: r.left - pad, y: top, w: r.width + pad * 2, h: Math.max(0, Math.min(r.bottom + pad, window.innerHeight - 4) - top) };
          const k = sp.from ? Math.min(1, (now - sp.start) / 450) : 1;
          const box = sp.from && k < 1 ? { x: mix(sp.from.x, goal.x, ease(k)), y: mix(sp.from.y, goal.y, ease(k)), w: mix(sp.from.w, goal.w, ease(k)), h: mix(sp.from.h, goal.h, ease(k)) } : goal;
          if (k >= 1) sp.from = null;
          node.style.transform = `translate3d(${box.x}px, ${box.y}px, 0)`;
          node.style.width = `${box.w}px`; node.style.height = `${box.h}px`;
          node.style.opacity = "1";
          sp.box = box;
        } else if (sp.box) { node.style.opacity = "0"; sp.box = null; sp.from = null; }
      }

      const c = pointer.current, hand = cursor.current;
      if (hand) {
        if (c.to) {
          const pt = c.to(), k = Math.min(1, (now - c.start) / c.dur);
          if (pt) { const k2 = easeInOut(k); c.x = mix(c.from.x, pt.x, k2); c.y = mix(c.from.y, pt.y, k2); }
          if (k >= 1) { c.to = null; const fn = c.arrive; c.arrive = null; fn?.(); }
        }
        hand.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`;
        hand.style.opacity = b.scene ? "0" : "1";
      }

      if (e.playing && !e.advanced && t >= duration + GAP) {
        e.advanced = true;
        b.steps.forEach((step, i) => { if (step.do === "type" && !e.done.has(i)) progress(step, 1); });
        if (e.beat < beats.length - 1) setIndex(e.beat + 1);
        else {
          setEnded(true); setPlaying(false);
          if (capture) window.setTimeout(() => { if (window.__guide) window.__guide.ended = true; }, 3500);
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [beats, apply, progress, manifest, capture]);

  // ── chapters: each one starts from a fresh console
  const seek = useCallback((target: number) => {
    remount();
    setEnded(false);
    setPlaying(true);
    setIndex(target);
    setRun(r => r + 1);
  }, [remount]);
  const chapters = useMemo(() => {
    const out: { name: string; start: number; end: number }[] = [];
    beats.forEach((b, i) => { const last = out[out.length - 1]; if (last && last.name === b.chapter) last.end = i; else out.push({ name: b.chapter, start: i, end: i }); });
    return out;
  }, [beats]);
  const chapterOf = chapters.findIndex(c => index >= c.start && index <= c.end);

  useEffect(() => {
    if (capture) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") { e.preventDefault(); setPlaying(v => !v); }
      else if (e.key === "Escape") onDone();
      else if (e.key === "ArrowRight" && chapterOf < chapters.length - 1) seek(chapters[chapterOf + 1].start);
      else if (e.key === "ArrowLeft") seek(chapters[Math.max(0, chapterOf - (frac < 0.15 && index === chapters[chapterOf].start ? 1 : 0))].start);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capture, chapters, chapterOf, seek, onDone, frac, index]);

  const words = beat.text.split(" ");
  const said = Math.floor(words.length * frac);
  const layer = (z: number) => ({ zIndex: z });

  return (
    <VoiceLevel.Provider value={voiceLevel}>
      <div data-console-guide="">
        <StoreContext.Provider value={store}>{children(mount)}</StoreContext.Provider>
        {/* Room under drawers and windows, so what the guide points at never hides behind the captions. */}
        <style>{`body:has([data-console-guide]) [role="dialog"] .overflow-y-auto { padding-bottom: ${BOTTOM + 20}px; }
body:has([data-console-guide]) .fixed.inset-0.z-\\[90\\] { align-items: flex-start; padding-top: 56px; }
body:has([data-console-guide]) .fixed.inset-0.z-\\[90\\] > [role="dialog"] { max-height: calc(100dvh - ${56 + BOTTOM}px); }
body:has([data-console-guide]) .fixed.inset-0.z-\\[95\\] article { margin-bottom: ${BOTTOM + 20}px; }`}</style>
        <div className={d.blocker} style={layer(96)} aria-hidden="true" />
        {beat.scene && <SceneStage key={beat.id} scene={beat.scene} />}
        <div ref={spotEl} className={d.spot} style={{ ...layer(97), opacity: 0 }} />
        <div ref={cursor} className={d.cursor} style={{ ...layer(99), transform: "translate3d(62vw, 58vh, 0)" }} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2 L20 12 L12.5 13.5 L16.5 21 L13.6 22.3 L9.6 14.8 L4 20 Z" fill="#0C1B2A" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </div>
        {ripples.map(r => <span key={r.id} className={d.ripple} style={{ ...layer(98), left: r.x, top: r.y }} />)}
        {!capture && <div className={d.demoTag} style={layer(100)}><b>Guide</b> A sample cohort. Nothing here is saved.</div>}
        <div className={d.player} style={{ ...layer(100), left: "50%", transform: "translateX(-50%)", width: "min(940px, calc(100vw - 24px))" }} role="region" aria-label="Console guide player">
          <div className={d.caption} aria-live="polite">
            <div className={d.captionFace}><Character name="manager" speaking={playing && !ended} /></div>
            <p className={d.captionText} style={{ margin: 0 }}>
              <small>{NARRATOR.name} · {NARRATOR.role}</small>
              {words.map((w, i) => <span key={i} data-said={i < said}>{w} </span>)}
            </p>
          </div>
          {!capture && (
            <div className={d.controls}>
              <button className={d.playButton} onClick={() => { if (ended) seek(0); else setPlaying(v => !v); }} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
              <button onClick={() => seek(chapters[Math.max(0, chapterOf - 1)].start)} aria-label="Previous chapter"><ChevronLeft size={18} /></button>
              <button onClick={() => chapterOf < chapters.length - 1 && seek(chapters[chapterOf + 1].start)} aria-label="Next chapter"><ChevronRight size={18} /></button>
              <div className={d.chapters}>
                {chapters.map((c, i) => {
                  const span = beats.slice(c.start, c.end + 1).reduce((s, b) => s + dur(b), 0);
                  const fill = i < chapterOf ? 1 : i > chapterOf ? 0 : (beats.slice(c.start, index).reduce((s, b) => s + dur(b), 0) + dur(beat) * frac) / span;
                  return <div key={c.name} className={d.chapter} style={{ flex: span }} role="button" tabIndex={0} aria-label={`Chapter: ${c.name}`} onClick={() => seek(c.start)} onKeyDown={e => { if (e.key === "Enter") seek(c.start); }}><i><b style={{ width: `${Math.min(100, fill * 100)}%` }} /></i><span>{c.name}</span></div>;
                })}
              </div>
              <span className={d.chapterName}>{chapters[chapterOf]?.name}</span>
              <button onClick={() => setMuted(m => !m)} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
              <button onClick={() => seek(0)} aria-label="Restart"><RotateCcw size={16} /></button>
              <button onClick={onDone} aria-label="Close the guide"><X size={18} /></button>
            </div>
          )}
        </div>
        {ended && (
          <div className={d.endCard} style={layer(101)} role="dialog" aria-modal="true" aria-label="Guide finished">
            <div className={d.endBox}>
              <div><Character name="manager" /></div>
              <div>
                <h2>That&apos;s the tour.</h2>
                <p>Check the Overview each morning, add your own work when you have it, and use the reports to decide who to meet. Your Balesh contact is one message away.</p>
                {!capture && (
                  <div className={d.endActions}>
                    <button className={p.primary} onClick={onDone}>Open the console</button>
                    <button className={p.secondary} onClick={() => seek(0)}>Watch again</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </VoiceLevel.Provider>
  );
}
