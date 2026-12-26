"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import Character, { mouthAt, VoiceLevel } from "../../Character";
import type { Film, View } from "../content/program";
import { BEFORE_61, HISTORY } from "../content/repo";
import { createStore, initialState, newId, StoreContext, versionOf, type Action, type State } from "../store";
import { NavContext, type Nav } from "../nav";
import { Sandbox } from "../runtime/sandbox";
import Workspace from "../Workspace";
import { codeHandle, previewHandle } from "../code/registry";
import { merge, runCi, startBranch, type Ctx } from "../actions";
import SceneStage from "./Scenes";
import { COMPANY, FILMS, VOICES, type Beat, type Step, type When } from "./script";
import p from "../../internship/panel.module.css";
import d from "../../internship/director/director.module.css";

// Plays a narrated walkthrough: one audio clip per beat, each step fired as its phrase is
// spoken, in a sandbox store and a sandbox code runner so the intern's work is never touched.
// The spotlight and cursor follow their targets frame by frame (see the SWAT Director).
//
// capture: for rendering a film to a video (?film=company&capture=1). No audio and no
// controls; the clock runs on performance.now, so a recorder driving a virtual clock gets every
// frame exactly, and window.__guide reports when each clip starts.

// The company film is spoken by the console guide's narrator, so its clips live with the guide's.
const audioBase = (film: Film) => (film === "company" ? "/workplace/console/audio" : "/workplace/tech/audio");
const GUIDE_VOICE = { name: "Your Balesh guide", sprite: "manager" as const, role: "For companies" };
type GuideLog = { ready: boolean; starts: { id: string; t: number }[]; ended: boolean };
declare global { interface Window { __guide?: GuideLog } }
const GAP = 0.45;

type Manifest = Record<string, { duration: number; mouth?: string }>;
type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
const estimate = (text: string) => text.split(/\s+/).length / 2.55 + 0.4;
const at = (when: When, beat: Beat, duration: number) => {
  if (typeof when === "number") return when * duration;
  const i = beat.text.indexOf(when);
  return i < 0 ? 0 : (i / beat.text.length) * duration;
};
const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function find(target: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`)];
  return all.find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight; }) ?? all[0] ?? null;
}
function pointOn(target: string, place: (r: DOMRect) => Point = r => ({ x: r.left + Math.min(r.width / 2, 120), y: r.top + Math.min(r.height / 2, 60) })) {
  let el: HTMLElement | null = null;
  return () => { if (!el || !el.isConnected) el = find(target); return el ? place(el.getBoundingClientRect()) : null; };
}

// Progressive text between two versions of a file: the changed middle appears word by word.
function between(from: string, to: string, k: number) {
  let start = 0;
  while (start < from.length && start < to.length && from[start] === to[start]) start++;
  let endFrom = from.length, endTo = to.length;
  while (endFrom > start && endTo > start && from[endFrom - 1] === to[endTo - 1]) { endFrom--; endTo--; }
  const inserted = to.slice(start, endTo);
  const parts = inserted.split(/(\s+)/);
  const shown = k >= 1 ? inserted : parts.slice(0, Math.round(parts.length * k)).join("");
  return to.slice(0, start) + shown + to.slice(endTo);
}

function scrollParent(el: HTMLElement): HTMLElement {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 2) return n;
  }
  return document.scrollingElement as HTMLElement;
}

function seed(film: Film): State {
  const base: State = { ...initialState(1), welcomed: true, ai: false };
  if (film !== "worked") return base;
  const main = { ...BEFORE_61 };
  return { ...base, repo: { main, commits: HISTORY.filter(c => c.pr !== 61), work: { ...main }, branch: null }, prs: [] };
}

export default function Director({ film, onDone, capture = false }: { film: Film; onDone: (watched: boolean, next?: View) => void; capture?: boolean }) {
  const beats: readonly Beat[] = film === "company" ? COMPANY : FILMS[film];
  const AUDIO_BASE = audioBase(film);
  const [store] = useState(() => createStore({ persist: false, seed: seed(film) }));
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const [first] = useState<View>(() => (film === "worked" ? { name: "tickets", ticket: "BAL-140" } : { name: "today" }));
  const [view, setView] = useState<View>(first);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [frac, setFrac] = useState(0);
  const [ended, setEnded] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [manifest, setManifest] = useState<Manifest>({});
  const [loaded, setLoaded] = useState(false);
  const scroller = useRef<null | { el: HTMLElement; from: number; to: number; start: number; dur: number }>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const spotEl = useRef<HTMLDivElement>(null);
  const engine = useRef({ audio: null as HTMLAudioElement | null, offset: 0, startedAt: 0, endedAt: 0, duration: 1, t: 0, fired: new Set<number>(), done: new Set<number>(), beat: 0, playing: true, advanced: false });
  // The character's mouth follows the clip that is playing: its envelope while the voice runs,
  // closed between clips, and a plain talking rhythm if the audio could not load.
  const envelopes = useRef<Manifest>({});
  useEffect(() => { envelopes.current = manifest; }, [manifest]);
  const voiceLevel = useCallback(() => {
    const e = engine.current;
    if (capture) return e.t > e.duration ? false : mouthAt(envelopes.current[beats[e.beat].id]?.mouth, e.t);
    if (!e.audio) return null;
    if (e.audio.paused || e.audio.ended) return false;
    return mouthAt(envelopes.current[beats[e.beat].id]?.mouth, e.audio.currentTime);
  }, [beats, capture]);
  const spotState = useRef({ name: null as string | null, el: null as HTMLElement | null, foundAt: 0, from: null as Box | null, start: 0, box: null as Box | null });
  const pointer = useRef({ x: -100, y: -100, from: { x: 0, y: 0 } as Point, to: null as null | (() => Point | null), start: 0, dur: 650, linear: false, arrive: null as null | (() => void) });
  const typed = useRef(new Map<string, string>());
  const reduced = useRef(false);
  const dispatch = store.dispatch;
  const beat = beats[index];

  useEffect(() => {
    const box = new Sandbox();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSandbox(box);
    return () => box.dispose();
  }, []);
  useEffect(() => {
    if (capture) window.__guide = { ready: false, starts: [], ended: false };
    fetch(`${AUDIO_BASE}/manifest.json`, { cache: "no-store" }).then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(m => { setManifest(m as Manifest); setLoaded(true); });
  }, [AUDIO_BASE, capture]);
  const dur = useCallback((b: Beat) => manifest[b.id]?.duration ?? estimate(b.text), [manifest]);
  const nav = useMemo<Nav>(() => ({ view, go: setView, play: () => {}, toast: () => {}, demo: true, openEod: () => {}, sandbox }), [view, sandbox]);
  const ctx = useMemo<Ctx>(() => ({ getState: store.getState, dispatch: store.dispatch, sandbox, demo: true }), [store, sandbox]);
  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; }, [ctx]);

  // ── cursor and spotlight
  useEffect(() => {
    reduced.current = !capture && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = pointer.current;
    c.x = window.innerWidth / 2; c.y = window.innerHeight + 40;
  }, [capture]);
  // Scrolling runs on the walkthrough clock, so a recording gets every step of it.
  const smoothInto = useCallback((el: HTMLElement, block: "start" | "center") => {
    const box = scrollParent(el);
    const r = el.getBoundingClientRect();
    const top = box === document.scrollingElement ? 0 : box.getBoundingClientRect().top;
    const view = box === document.scrollingElement ? window.innerHeight : box.clientHeight;
    const goal = box.scrollTop + (r.top - top) - (block === "start" ? 24 : (Math.min(view, window.innerHeight - 200) - r.height) / 2);
    const to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, goal));
    if (Math.abs(to - box.scrollTop) < 2) return;
    scroller.current = { el: box, from: box.scrollTop, to, start: performance.now(), dur: reduced.current ? 1 : 800 };
  }, []);
  const glide = useCallback((to: () => Point | null, options: { dur?: number; linear?: boolean; arrive?: () => void } = {}) => {
    const c = pointer.current;
    c.from = { x: c.x, y: c.y }; c.to = to; c.start = performance.now();
    c.dur = reduced.current ? 1 : options.dur ?? 650; c.linear = Boolean(options.linear); c.arrive = options.arrive ?? null;
  }, []);
  const click = useCallback(() => {
    const { x, y } = pointer.current;
    const id = Date.now() + Math.random();
    setRipples(r => [...r, { id, x, y }]);
    window.setTimeout(() => setRipples(r => r.filter(z => z.id !== id)), 700);
  }, []);
  const spotTo = useCallback((name: string | null) => {
    const sp = spotState.current;
    if (sp.name === name) return;
    sp.from = sp.box && !reduced.current ? sp.box : null;
    sp.name = name; sp.el = null; sp.foundAt = 0; sp.start = performance.now();
    if (spotEl.current) spotEl.current.dataset.target = name ?? "";
  }, []);

  // ── step effects
  const apply = useCallback((step: Step, live: boolean) => {
    const c = ctxRef.current;
    switch (step.do) {
      case "view": setView(step.view); break;
      case "spot": {
        if (!live) break;
        spotTo(step.target);
        const el = step.target ? find(step.target) : null;
        if (el) {
          const r = el.getBoundingClientRect(), top = 70, bottom = window.innerHeight - 200;
          const visible = Math.max(0, Math.min(r.bottom, bottom) - Math.max(r.top, top));
          if (visible < Math.min(r.height, bottom - top) * 0.6) smoothInto(el, r.height > bottom - top ? "start" : "center");
        }
        break;
      }
      case "cursor": if (live) glide(pointOn(step.target), { arrive: step.click ? click : undefined }); break;
      case "scroll": { const el = live ? find(step.target) : null; if (el) smoothInto(el, "center"); break; }
      case "open": codeHandle.current?.open(step.path, step.line); break;
      case "select": codeHandle.current?.select(step.path, step.from, step.to); break;
      case "tab": codeHandle.current?.tab(step.tab); break;
      case "search": codeHandle.current?.search(step.query); break;
      case "branch": if (!c.getState().repo.branch) startBranch(c, step.ticket); break;
      case "type": if (!live) dispatch({ type: "edit", path: step.path, content: step.to }); break;
      case "run": void codeHandle.current?.run(); break;
      case "preview": {
        const h = previewHandle.current;
        if (!h) break;
        if (step.action === "openApply") h.openApply(step.value ?? "");
        else if (step.action === "phone" && (!live || !step.until)) h.phone(step.value ?? "");
        else if (step.action === "submit" && live) h.submit();
        break;
      }
      case "pr": {
        dispatch({ type: "openPr", title: step.title, body: step.body, number: 61, author: "mentor" } as Action);
        void runCi(c, 61);
        break;
      }
      case "approve": {
        const pr = c.getState().prs.find(x => x.number === 61);
        if (pr) dispatch({ type: "review", number: 61, event: { id: newId("rv"), author: step.by, verdict: "approve", body: step.body, at: Date.now(), mode: "guide", head: versionOf(pr.head) } });
        break;
      }
      case "merge": merge(c, 61); break;
    }
  }, [dispatch, glide, click, spotTo, smoothInto]);

  // Progressive steps type across a span of the narration, a word at a time.
  const progress = useCallback((step: Step, f: number) => {
    const k = Math.min(1, Math.max(0, f));
    if (step.do === "type") {
      const text = between(step.from, step.to, k);
      const slot = `type:${step.path}:${step.to.length}`;
      if (typed.current.get(slot) === text) return;
      typed.current.set(slot, text);
      dispatch({ type: "edit", path: step.path, content: text });
    } else if (step.do === "preview" && step.action === "phone") {
      const value = step.value ?? "";
      const text = value.slice(0, Math.round(value.length * k));
      const slot = `phone:${value}`;
      if (typed.current.get(slot) === text) return;
      typed.current.set(slot, text);
      previewHandle.current?.phone(text);
    }
  }, [dispatch]);

  // ── start a beat
  useEffect(() => {
    if (!loaded) return;
    const e = engine.current;
    e.audio?.pause();
    e.fired = new Set(); e.done = new Set(); e.offset = 0; e.t = 0; e.startedAt = performance.now(); e.beat = index; e.advanced = false;
    e.duration = dur(beats[index]);
    if (capture) { if (window.__guide) { window.__guide.starts.push({ id: beats[index].id, t: performance.now() / 1000 }); window.__guide.ready = true; } return; }
    const audio = new Audio(`${AUDIO_BASE}/${beats[index].id}.mp3`);
    audio.muted = muted;
    audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) e.duration = audio.duration; };
    audio.onended = () => { e.endedAt = performance.now(); };
    audio.onerror = () => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } };
    e.audio = audio;
    if (e.playing) audio.play().catch(() => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } });
    return () => { audio.pause(); audio.onerror = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, run, loaded]);

  useEffect(() => { if (engine.current.audio) engine.current.audio.muted = muted; }, [muted]);
  useEffect(() => {
    const e = engine.current;
    e.playing = playing;
    if (playing) { e.startedAt = performance.now(); e.audio?.play().catch(() => {}); }
    else { if (!e.audio) e.offset += (performance.now() - e.startedAt) / 1000; e.audio?.pause(); }
  }, [playing]);

  // ── the clock
  useEffect(() => {
    if (!loaded) return;
    let raf = 0, lastFrac = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const e = engine.current;
      const b = beats[e.beat];
      const t = e.audio ? (e.audio.ended ? e.duration + (performance.now() - e.endedAt) / 1000 : e.audio.currentTime) : e.offset + (e.playing ? (performance.now() - e.startedAt) / 1000 : 0);
      e.t = t;
      const duration = e.duration;
      b.steps.forEach((step, i) => {
        const start = at(step.at, b, duration);
        if (t < start) return;
        if (!e.fired.has(i)) { e.fired.add(i); apply(step, true); }
        const until = "until" in step && step.until !== undefined ? at(step.until, b, duration) : null;
        if (until !== null && !e.done.has(i)) {
          const f = (t - start) / Math.max(0.3, until - start);
          progress(step, f);
          if (f >= 1) e.done.add(i);
        }
      });
      const f = Math.min(1, t / duration);
      if (Math.abs(f - lastFrac) > 0.01) { lastFrac = f; setFrac(f); }
      const now = performance.now();
      const s = scroller.current;
      if (s) {
        const k = Math.min(1, (now - s.start) / s.dur);
        s.el.scrollTop = mix(s.from, s.to, easeInOut(k));
        if (k >= 1) scroller.current = null;
      }
      const node = spotEl.current, sp = spotState.current;
      if (node) {
        if (sp.name && (!sp.el || !sp.el.isConnected || now - sp.foundAt > 500)) { sp.el = find(sp.name); sp.foundAt = now; }
        const el = sp.name ? sp.el : null;
        if (el) {
          const r = el.getBoundingClientRect(), pad = 8, top = Math.max(4, r.top - pad);
          const goal: Box = { x: r.left - pad, y: top, w: r.width + pad * 2, h: Math.max(0, Math.min(r.height + pad * 2, window.innerHeight - top - 4)) };
          const k = sp.from ? Math.min(1, (now - sp.start) / 420) : 1;
          const box = sp.from && k < 1 ? { x: mix(sp.from.x, goal.x, ease(k)), y: mix(sp.from.y, goal.y, ease(k)), w: mix(sp.from.w, goal.w, ease(k)), h: mix(sp.from.h, goal.h, ease(k)) } : goal;
          if (k >= 1) sp.from = null;
          const prev = sp.box;
          if (!prev || Math.abs(prev.x - box.x) > 0.3 || Math.abs(prev.y - box.y) > 0.3) node.style.transform = `translate3d(${box.x}px, ${box.y}px, 0)`;
          if (!prev || Math.abs(prev.w - box.w) > 0.3 || Math.abs(prev.h - box.h) > 0.3) { node.style.width = `${box.w}px`; node.style.height = `${box.h}px`; }
          if (!prev) node.style.opacity = "1";
          sp.box = box;
        } else if (sp.box) { node.style.opacity = "0"; sp.box = null; sp.from = null; }
      }
      const c = pointer.current, hand = cursor.current;
      if (c.to && hand) {
        const pt = c.to(), k = Math.min(1, (now - c.start) / c.dur);
        if (pt) { const e2 = c.linear ? k : ease(k); c.x = mix(c.from.x, pt.x, e2); c.y = mix(c.from.y, pt.y, e2); hand.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`; }
        if (k >= 1) { c.to = null; const fn = c.arrive; c.arrive = null; fn?.(); }
      }
      if (e.playing && !e.advanced && t >= duration + GAP) {
        e.advanced = true;
        b.steps.forEach((step, i) => { if ("until" in step && step.until !== undefined && !e.done.has(i)) progress(step, 1); });
        if (e.beat < beats.length - 1) setIndex(e.beat + 1);
        else {
          setEnded(true); setPlaying(false);
          if (capture) window.setTimeout(() => { if (window.__guide) window.__guide.ended = true; }, 300);
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [beats, apply, progress, loaded, capture]);

  // ── seeking replays earlier beats instantly into a fresh sandbox
  const seek = useCallback((target: number) => {
    dispatch({ type: "replace", state: seed(film) });
    typed.current.clear();
    spotTo(null);
    let lastView: View = first;
    const deferred: Step[] = [];
    for (const b of beats.slice(0, target)) for (const step of b.steps) {
      if (step.do === "view") { lastView = step.view; deferred.length = 0; continue; }
      if (step.do === "type") { dispatch({ type: "edit", path: step.path, content: step.to }); continue; }
      if (step.do === "branch" || step.do === "pr" || step.do === "approve" || step.do === "merge") { apply(step, false); continue; }
      if (step.do === "open" || step.do === "tab" || step.do === "select" || (step.do === "preview" && step.action !== "submit")) deferred.push(step);
    }
    setView(lastView);
    window.setTimeout(() => { for (const step of deferred) apply(step, false); }, 200);
    setEnded(false);
    setPlaying(true);
    setIndex(target);
    setRun(r => r + 1);
  }, [beats, dispatch, apply, first, film, spotTo]);

  const chapters = useMemo(() => {
    const out: { name: string; start: number; end: number }[] = [];
    beats.forEach((b, i) => { const last = out[out.length - 1]; if (last && last.name === b.chapter) last.end = i; else out.push({ name: b.chapter, start: i, end: i }); });
    return out;
  }, [beats]);
  const chapterOf = chapters.findIndex(c => index >= c.start && index <= c.end);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === " ") { e.preventDefault(); setPlaying(v => !v); }
      else if (e.key === "Escape") onDone(false);
      else if (e.key === "ArrowRight" && chapterOf < chapters.length - 1) seek(chapters[chapterOf + 1].start);
      else if (e.key === "ArrowLeft") seek(chapters[Math.max(0, chapterOf - (frac < 0.15 && index === chapters[chapterOf].start ? 1 : 0))].start);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapters, chapterOf, seek, onDone, frac, index]);

  const voice = film === "company" ? GUIDE_VOICE : VOICES[beat.voice];
  const words = beat.text.split(" ");
  const said = Math.floor(words.length * frac);
  const finishView: View = film === "worked" ? { name: "tickets", ticket: "BAL-141" } : { name: "today" };

  return (
    <VoiceLevel.Provider value={voiceLevel}>
    <StoreContext.Provider value={store}>
      <NavContext.Provider value={nav}>
        <Workspace view={view} eodSignal={0} />
        <div className={d.blocker} aria-hidden="true" />
        {beat.scene && <SceneStage key={beat.id} scene={beat.scene} />}
        <div ref={spotEl} className={d.spot} data-target="" style={{ opacity: 0 }} />
        <div ref={cursor} className={d.cursor} style={{ transform: "translate3d(50vw, 110vh, 0)" }} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2 L20 12 L12.5 13.5 L16.5 21 L13.6 22.3 L9.6 14.8 L4 20 Z" fill="#0C1B2A" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </div>
        {ripples.map(r => <span key={r.id} className={d.ripple} style={{ left: r.x, top: r.y }} />)}
        {!capture && <div className={d.demoTag}><b>Walkthrough</b> Your own work is safe. Nothing here is saved.</div>}
        <div className={d.player} role="region" aria-label="Walkthrough player" style={film === "company" ? { left: "50%", transform: "translateX(-50%)", width: "min(940px, calc(100vw - 24px))" } : undefined}>
          <div className={d.caption} aria-live="polite">
            <div className={d.captionFace} style={{ background: voice.sprite === "mentor" ? "#F3EEE6" : "#DDEFF2" }}><Character name={voice.sprite} speaking={playing} /></div>
            <p className={d.captionText} style={{ margin: 0 }}>
              <small>{voice.name} · {voice.role}</small>
              {words.map((w, i) => <span key={i} data-said={i < said}>{w} </span>)}
            </p>
          </div>
          {!capture && <div className={d.controls}>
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
            <button onClick={() => onDone(false)} aria-label="Close walkthrough"><X size={18} /></button>
          </div>}
        </div>
        {ended && !capture && (
          <div className={d.endCard} role="dialog" aria-modal="true" aria-label="Walkthrough finished">
            <div className={d.endBox}>
              <div style={{ background: voice.sprite === "mentor" ? "#F3EEE6" : "#DDEFF2" }}><Character name={voice.sprite} /></div>
              <div>
                <h2>{film === "kickoff" ? "That's the tour." : film === "company" ? "That's the internship." : "Your turn."}</h2>
                <p>{film === "company" ? "Next: how your team runs the cohort, in the company console." : film === "kickoff" ? "Flip through how we work, then watch your mentor fix a bug from start to merge. You can replay this from the menu at the top right." : "BAL-141 is yours: reproduce both complaints, write the failing test, fix it, and open your first pull request. Your mentor is in the code view when you need him."}</p>
                <div className={d.endActions}>
                  <button className={p.primary} onClick={() => onDone(true, finishView)}>{film === "kickoff" ? "Go to my desk" : film === "company" ? "Open the internship" : "Open BAL-141"}</button>
                  <button className={p.secondary} onClick={() => seek(0)}>Watch again</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </NavContext.Provider>
    </StoreContext.Provider>
    </VoiceLevel.Provider>
  );
}
