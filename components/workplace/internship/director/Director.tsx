"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import Character, { mouthAt, VoiceLevel } from "../../Character";
import type { CaseId, DocId, TableExhibit } from "../types";
import { CASE_BY_ID, type View } from "../content/program";
import { createStore, initialState, StoreContext, type Action, type Debrief, type State } from "../store";
import { NavContext, type Film, type Nav } from "../nav";
import Workspace from "../Workspace";
import { readers, tables } from "../reader/registry";
import { rangeEnds } from "../reader/segments";
import { cellAnchor } from "../reader/anchor";
import { docTexts } from "../reader/texts";
import SceneStage from "./Scenes";
import { FILMS, VOICES, type Beat, type Step, type When } from "./script";
import p from "../panel.module.css";
import d from "./director.module.css";

// Plays a narrated walkthrough: one audio clip per beat, with each step fired as its phrase is
// spoken. Everything happens in a sandbox store, so the intern's own work is never touched.

const AUDIO_BASE = "/workplace/internship/audio";
const GAP = 0.45;

type Manifest = Record<string, { duration: number; mouth?: string }>;
const estimate = (text: string) => text.split(/\s+/).length / 2.55 + 0.4;
const at = (when: When, beat: Beat, duration: number) => {
  if (typeof when === "number") return when * duration;
  const i = beat.text.indexOf(when);
  return i < 0 ? 0 : (i / beat.text.length) * duration;
};
function find(target: string): HTMLElement | null {
  const selector = target.startsWith("block:") ? `[data-block="${CSS.escape(target.slice(6))}"]` : target.startsWith("sec-") ? `#${CSS.escape(target)}` : `[data-tour="${CSS.escape(target)}"]`;
  const all = [...document.querySelectorAll<HTMLElement>(selector)];
  return all.find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight; }) ?? all[0] ?? null;
}
type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// A live point on an element: looked up once, then measured every frame so the cursor lands
// where the element is now, even while the page is still scrolling.
function pointOn(target: string, at: (r: DOMRect) => Point = r => ({ x: r.left + Math.min(r.width / 2, 120), y: r.top + Math.min(r.height / 2, 60) })) {
  let el: HTMLElement | null = null;
  return () => {
    if (!el || !el.isConnected) el = find(target);
    return el ? at(el.getBoundingClientRect()) : null;
  };
}
function exhibitOf(doc: DocId, id: string): TableExhibit | undefined {
  if (doc === "brief") return undefined;
  const c = CASE_BY_ID[doc as CaseId];
  const ex = [...c.exhibits, ...c.requestables.flatMap(r => (r.exhibit ? [r.exhibit] : []))].find(e => e.id === id);
  return ex?.kind === "table" ? ex : undefined;
}
function seed(): State { return { ...initialState(1), welcomed: true, ai: false }; }

export default function Director({ film, onDone }: { film: Film; onDone: (watched: boolean, next?: View) => void }) {
  const beats = FILMS[film];
  const [store] = useState(() => createStore({ persist: false, seed: seed() }));
  const [first] = useState<View>(() => (film === "worked" ? { name: "doc", doc: "olive" } : { name: "today" }));
  const [view, setView] = useState<View>(first);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [frac, setFrac] = useState(0);
  const [ended, setEnded] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [manifest, setManifest] = useState<Manifest>({});
  const cursor = useRef<HTMLDivElement>(null);
  const spotEl = useRef<HTMLDivElement>(null);
  const engine = useRef({ audio: null as HTMLAudioElement | null, offset: 0, startedAt: 0, endedAt: 0, duration: 1, fired: new Set<number>(), done: new Set<number>(), beat: 0, playing: true, advanced: false });
  // The character's mouth follows the clip that is playing: its envelope while the voice runs,
  // closed between clips, and a plain talking rhythm if the audio could not load.
  const envelopes = useRef<Manifest>({});
  useEffect(() => { envelopes.current = manifest; }, [manifest]);
  const voiceLevel = useCallback(() => {
    const e = engine.current;
    if (!e.audio) return null;
    if (e.audio.paused || e.audio.ended) return false;
    return mouthAt(envelopes.current[beats[e.beat].id]?.mouth, e.audio.currentTime);
  }, [beats]);
  // The spotlight and the cursor are animated by the clock below rather than by CSS transitions,
  // so they follow their targets frame by frame instead of chasing positions that went stale.
  const spotState = useRef({ name: null as string | null, el: null as HTMLElement | null, foundAt: 0, from: null as Box | null, start: 0, box: null as Box | null });
  const pointer = useRef({ x: -100, y: -100, from: { x: 0, y: 0 } as Point, to: null as null | (() => Point | null), start: 0, dur: 650, linear: false, arrive: null as null | (() => void) });
  const typed = useRef(new Map<string, string>());
  const reduced = useRef(false);
  const dispatch = store.dispatch;
  const beat = beats[index];

  useEffect(() => {
    fetch(`${AUDIO_BASE}/manifest.json`, { cache: "no-store" }).then(r => (r.ok ? r.json() : {})).then(m => setManifest(m as Manifest)).catch(() => {});
  }, []);
  const dur = useCallback((b: Beat) => manifest[b.id]?.duration ?? estimate(b.text), [manifest]);

  const nav = useMemo<Nav>(() => ({ view, go: setView, play: () => {}, toast: () => {}, demo: true, openEod: () => {} }), [view]);

  // ── step effects
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = pointer.current;
    c.x = window.innerWidth / 2; c.y = window.innerHeight + 40;
  }, []);
  const glide = useCallback((to: () => Point | null, options: { dur?: number; linear?: boolean; arrive?: () => void } = {}) => {
    const c = pointer.current;
    c.from = { x: c.x, y: c.y }; c.to = to; c.start = performance.now();
    c.dur = reduced.current ? 1 : options.dur ?? 650; c.linear = Boolean(options.linear); c.arrive = options.arrive ?? null;
  }, []);
  const click = useCallback((x: number, y: number) => {
    const id = Date.now() + Math.random();
    setRipples(r => [...r, { id, x, y }]);
    window.setTimeout(() => setRipples(r => r.filter(z => z.id !== id)), 700);
  }, []);
  const clickHere = useCallback(() => click(pointer.current.x, pointer.current.y), [click]);
  const spotTo = useCallback((name: string | null) => {
    const sp = spotState.current;
    if (sp.name === name) return;
    sp.from = sp.box && !reduced.current ? sp.box : null;
    sp.name = name; sp.el = null; sp.foundAt = 0; sp.start = performance.now();
    if (spotEl.current) spotEl.current.dataset.target = name ?? "";
  }, []);

  const apply = useCallback((step: Step, live: boolean) => {
    const now = Date.now();
    const evidenceId = (key: string) => `demo-${key}`;
    switch (step.do) {
      case "view": setView(step.view); break;
      case "spot": {
        if (!live) break;
        spotTo(step.target);
        const el = step.target ? find(step.target) : null;
        if (el) {
          // Scroll only when most of the target is hidden, so spotlighting a tall column such
          // as the margin never yanks away the line that was just highlighted.
          const r = el.getBoundingClientRect(), top = 70, bottom = window.innerHeight - 200;
          const visible = Math.max(0, Math.min(r.bottom, bottom) - Math.max(r.top, top));
          if (visible < Math.min(r.height, bottom - top) * 0.6) el.scrollIntoView({ block: r.height > bottom - top ? "start" : "center", behavior: "smooth" });
        }
        break;
      }
      case "cursor": if (live) glide(pointOn(step.target), { arrive: step.click ? clickHere : undefined }); break;
      case "scroll": if (live) find(step.target)?.scrollIntoView({ block: "center", behavior: "smooth" }); break;
      case "highlight": {
        const make = () => {
          const text = docTexts(step.doc).get(step.block) ?? "";
          const start = text.indexOf(step.phrase);
          if (start < 0) return;
          dispatch({ type: "addEvidence", evidence: { id: evidenceId(step.key), doc: step.doc, anchor: { kind: "text", block: step.block, start, end: start + step.phrase.length, quote: step.phrase }, color: step.color, note: "", at: now, day: 1 } });
          readers.get(step.doc)?.flash(evidenceId(step.key));
        };
        if (!live) { make(); break; }
        const start = (document.querySelector(`[data-block="${CSS.escape(step.block)}"]`)?.textContent ?? "").indexOf(step.phrase);
        if (start < 0) { make(); break; }
        // Sweep the cursor across the phrase as a person selecting it would, then mark it.
        const ends = () => { const el = document.querySelector(`[data-block="${CSS.escape(step.block)}"]`); return el ? rangeEnds(el, start, start + step.phrase.length) : null; };
        glide(() => { const r = ends(); return r ? { x: r.first.left, y: r.first.top + r.first.height / 2 } : null; }, {
          dur: 450,
          arrive: () => glide(() => { const r = ends(); return r ? { x: r.last.right, y: r.last.top + r.last.height / 2 } : null; }, { dur: 700, linear: true, arrive: make }),
        });
        break;
      }
      case "note": break;
      case "drawer": {
        const r = readers.get(step.doc);
        if (step.open === "exhibit" && step.exhibit) r?.openExhibit(step.exhibit);
        else if (step.open === "mentor") r?.openMentor();
        else r?.closeDrawer();
        break;
      }
      case "tab": readers.get(step.doc)?.setTab(step.tab); break;
      case "sort": tables.get(step.exhibit)?.sortBy(step.key, step.dir); break;
      case "select": {
        if (!live) break;
        tables.get(step.exhibit)?.selectRows(step.rows, step.cols);
        const ex = Object.values(CASE_BY_ID).flatMap(c => c.exhibits).find(e => e.id === step.exhibit);
        if (!ex || ex.kind !== "table") break;
        const rows = ex.rows.map((row, i) => ({ row, i })).filter(x => step.rows(x.row)).map(x => x.i);
        const corner = (row: number, col: string, end: boolean) => () => {
          const r = tables.get(step.exhibit)?.cellRect(row, col);
          return r ? (end ? { x: r.right - 8, y: r.bottom - 8 } : { x: r.left + 8, y: r.top + 8 }) : null;
        };
        glide(corner(rows[0], step.cols[0], false), { dur: 420, arrive: () => glide(corner(rows[rows.length - 1], step.cols[step.cols.length - 1], true), { dur: 750, linear: true }) });
        break;
      }
      case "pin": {
        const ex = exhibitOf(step.doc, step.exhibit);
        if (!ex) break;
        const rows = ex.rows.map((row, i) => ({ row, i })).filter(x => step.rows(x.row)).map(x => x.i);
        const cols = step.cols.map(k => ex.columns.findIndex(c => c.key === k)).filter(i => i >= 0);
        const add = () => { dispatch({ type: "addEvidence", evidence: { id: evidenceId(step.key), doc: step.doc, anchor: cellAnchor(ex, rows, cols), color: "number", note: "", at: now, day: 1 } }); readers.get(step.doc)?.flash(evidenceId(step.key)); };
        if (!live) { add(); break; }
        if (!find("pin-button")) { add(); break; }
        glide(pointOn("pin-button", r => ({ x: r.left + 20, y: r.top + r.height / 2 })), { dur: 600, arrive: () => { clickHere(); window.setTimeout(add, 150); } });
        break;
      }
      case "chat": dispatch({ type: "chat", doc: step.doc, msg: { id: `demo-chat-${step.role}-${step.text.length}`, role: step.role, text: step.text, at: now, mode: "ai" } }); break;
      case "debrief": {
        if (step.field === "signedAt") dispatch({ type: "debrief", doc: step.doc, patch: { signedAt: now } });
        else if (typeof step.value !== "string" || !step.until || !live) dispatch({ type: "debrief", doc: step.doc, patch: { [step.field]: step.value } as Partial<Debrief> });
        break;
      }
      case "send": dispatch({ type: "send", message: { id: `demo-send-${step.thread}`, thread: step.thread, from: "intern", text: step.text, at: now, day: 1, request: { doc: step.doc, need: step.need, why: step.why } } }); break;
      case "receive": dispatch({ type: "send", message: { id: `demo-recv-${step.thread}`, thread: step.thread, from: step.thread, text: step.text, at: now, day: 1, attachments: step.attachments } }); break;
      case "typing":
        if (!live) break;
        if (step.on) dispatch({ type: "schedule", pending: [{ id: "demo-typing", thread: step.thread, from: step.thread, text: "", attachments: [], dueAt: now + 3_600_000 }] });
        else dispatch({ type: "unschedule", ids: ["demo-typing"] });
        break;
    }
  }, [dispatch, glide, clickHere, spotTo]);

  // Progressive steps type their text across a span of the narration, a word at a time, and
  // only touch the store when another word appears.
  const progress = useCallback((step: Step, f: number) => {
    const text = step.do === "note" ? step.text : step.do === "debrief" && typeof step.value === "string" ? step.value : null;
    if (text === null) return;
    const k = Math.min(1, Math.max(0, f));
    const words = text.split(" ");
    const shown = k >= 1 ? text : words.slice(0, Math.round(words.length * k)).join(" ");
    const slot = step.do === "note" ? `note:${step.key}` : step.do === "debrief" ? `debrief:${step.doc}:${step.field}` : "";
    if (typed.current.get(slot) === shown) return;
    typed.current.set(slot, shown);
    if (step.do === "note") dispatch({ type: "updateEvidence", id: `demo-${step.key}`, patch: { note: shown } });
    else if (step.do === "debrief") dispatch({ type: "debrief", doc: step.doc, patch: { [step.field]: shown } as Partial<Debrief> });
  }, [dispatch]);

  // ── start a beat
  useEffect(() => {
    const e = engine.current;
    e.audio?.pause();
    e.fired = new Set(); e.done = new Set(); e.offset = 0; e.startedAt = performance.now(); e.beat = index; e.advanced = false;
    e.duration = dur(beats[index]);
    const audio = new Audio(`${AUDIO_BASE}/${beats[index].id}.mp3`);
    audio.muted = muted;
    audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) e.duration = audio.duration; };
    audio.onended = () => { e.endedAt = performance.now(); };
    audio.onerror = () => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } };
    e.audio = audio;
    if (e.playing) audio.play().catch(() => { if (e.audio === audio) { e.audio = null; e.startedAt = performance.now(); } });
    return () => { audio.pause(); audio.onerror = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, run]);

  useEffect(() => { if (engine.current.audio) engine.current.audio.muted = muted; }, [muted]);
  useEffect(() => {
    const e = engine.current;
    e.playing = playing;
    if (playing) { e.startedAt = performance.now(); e.audio?.play().catch(() => {}); }
    else { if (!e.audio) e.offset += (performance.now() - e.startedAt) / 1000; e.audio?.pause(); }
  }, [playing]);

  // ── the clock
  useEffect(() => {
    let raf = 0, lastFrac = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const e = engine.current;
      const b = beats[e.beat];
      const t = e.audio ? (e.audio.ended ? e.duration + (performance.now() - e.endedAt) / 1000 : e.audio.currentTime) : e.offset + (e.playing ? (performance.now() - e.startedAt) / 1000 : 0);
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
        const p = c.to(), k = Math.min(1, (now - c.start) / c.dur);
        if (p) {
          const e2 = c.linear ? k : ease(k);
          c.x = mix(c.from.x, p.x, e2); c.y = mix(c.from.y, p.y, e2);
          hand.style.transform = `translate3d(${c.x}px, ${c.y}px, 0)`;
        }
        if (k >= 1) { c.to = null; const done = c.arrive; c.arrive = null; done?.(); }
      }
      if (e.playing && !e.advanced && t >= duration + GAP) {
        e.advanced = true;
        b.steps.forEach((step, i) => { if ("until" in step && step.until !== undefined && !e.done.has(i)) progress(step, 1); });
        if (e.beat < beats.length - 1) setIndex(e.beat + 1); else { setEnded(true); setPlaying(false); }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [beats, apply, progress]);

  // ── seeking replays earlier beats instantly into a fresh sandbox
  const seek = useCallback((target: number) => {
    const fresh = seed();
    dispatch({ type: "replace", state: fresh } as Action);
    typed.current.clear();
    spotTo(null);
    readers.forEach(r => r.closeDrawer());
    let lastView: View = first, lastTab: { doc: DocId; tab: "case" | "board" | "debrief" } | null = null, lastDrawer: Step | null = null;
    for (const b of beats.slice(0, target)) for (const step of b.steps) {
      if (step.do === "view") { lastView = step.view; lastTab = null; lastDrawer = null; continue; }
      if (step.do === "tab") { lastTab = { doc: step.doc, tab: step.tab }; continue; }
      if (step.do === "drawer") { lastDrawer = step.open === "close" ? null : step; continue; }
      if (step.do === "note" || (step.do === "debrief" && typeof step.value === "string")) { progress(step, 1); continue; }
      apply(step, false);
    }
    setView(lastView);
    window.setTimeout(() => {
      if (lastTab) readers.get(lastTab.doc)?.setTab(lastTab.tab);
      if (lastDrawer) apply(lastDrawer, false);
    }, 120);
    setEnded(false);
    setPlaying(true);
    setIndex(target);
    setRun(r => r + 1);
  }, [beats, dispatch, apply, progress, first, spotTo]);

  const chapters = useMemo(() => {
    const out: { name: string; start: number; end: number }[] = [];
    beats.forEach((b, i) => { const last = out[out.length - 1]; if (last && last.name === b.chapter) last.end = i; else out.push({ name: b.chapter, start: i, end: i }); });
    return out;
  }, [beats]);
  const chapterOf = chapters.findIndex(c => index >= c.start && index <= c.end);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") { e.preventDefault(); setPlaying(v => !v); }
      else if (e.key === "Escape") onDone(false);
      else if (e.key === "ArrowRight" && chapterOf < chapters.length - 1) seek(chapters[chapterOf + 1].start);
      else if (e.key === "ArrowLeft") seek(chapters[Math.max(0, chapterOf - (frac < 0.15 && index === chapters[chapterOf].start ? 1 : 0))].start);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapters, chapterOf, seek, onDone, frac, index]);

  const voice = VOICES[beat.voice];
  const words = beat.text.split(" ");
  const said = Math.floor(words.length * frac);
  const finishView: View = film === "worked" ? { name: "doc", doc: "olive" } : { name: "today" };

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
        <div className={d.demoTag}><b>Walkthrough</b> Your own work is safe. Nothing here is saved.</div>
        <div className={d.player} role="region" aria-label="Walkthrough player">
          <div className={d.caption} aria-live="polite">
            <div className={d.captionFace}><Character name={voice.sprite} speaking={playing} /></div>
            <p className={d.captionText} style={{ margin: 0 }}>
              <small>{voice.name} · {voice.role}</small>
              {words.map((w, i) => <span key={i} data-said={i < said}>{w} </span>)}
            </p>
          </div>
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
            <button onClick={() => onDone(false)} aria-label="Close walkthrough"><X size={18} /></button>
          </div>
        </div>
        {ended && (
          <div className={d.endCard} role="dialog" aria-modal="true" aria-label="Walkthrough finished">
            <div className={d.endBox}>
              <div><Character name={voice.sprite} /></div>
              <div>
                <h2>{film === "kickoff" ? "That's the tour." : "Your turn."}</h2>
                <p>{film === "kickoff" ? "Start with the program brief, then watch your mentor work through the bakery. You can replay this any time from the menu at the top right." : "Open the bakery and make your own notes. Disagree with your mentor if the evidence says so, then wrap up and sign your own debrief."}</p>
                <div className={d.endActions}>
                  <button className={p.primary} onClick={() => onDone(true, finishView)}>{film === "kickoff" ? "Go to my desk" : "Open the bakery"}</button>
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
