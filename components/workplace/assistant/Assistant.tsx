"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Mic, Send, Sparkles, X } from "lucide-react";
import Character from "../Character";
import { RISKY, type AgentAction, type AgentReply, type AgentStep, type Speaker, type Turn, type Vi } from "./protocol";
import { findByText, takeSnapshot, type Snapshot } from "./snapshot";
import { Pointer, restoreValue, typeInto } from "./pointer";
import { Listener, voiceSupported, wakeWord } from "./voice";
import { GRACE, NOTICE, graceFor, isNoise, nextStep, type EndWhy, type StopWhy } from "./listening";
import p from "../internship/panel.module.css";
import s from "./assistant.module.css";

// Help that is always around, in both virtual internships. Ask by typing, or press Talk and ask
// out loud; after a spoken conversation the microphone waits for "Hello mentor" or "Hey manager"
// until it is turned off. The agent sees this page and the intern's progress, answers as the
// mentor or the manager, and shows the way on the real page while it talks: each sentence comes
// with its own move, so the highlight is always on what is being said. It points, opens pages,
// highlights code and can draft into a box when asked. It never sends, submits or signs anything.

export type AssistantAdapter = {
  vi: Vi;
  day: number;
  aiOn: boolean;
  enableAi: () => void;
  context: () => { where: string; progress: string; ids: Record<string, unknown>; file?: { path: string; text: string }; files?: string[]; changed?: Record<string, string>; deleted?: string[] };
  go: (route: string) => boolean;
  code?: (file: string, from: number, to: number) => void;
};

export type HelpEntry = { id: string; at: number; day: number; question: string; speaker: Speaker; say: string; did: string[]; via: "typed" | "voice" };
type Undo = { field: HTMLInputElement | HTMLTextAreaElement; before: string; label: string };
type Item = { id: string; role: "intern" | "agent"; text: string; speaker?: Speaker; steps?: string[]; did?: string[]; undo?: Undo[] };
type Saved = { items: { id: string; role: "intern" | "agent"; text: string; speaker?: Speaker; did?: string[] }[]; log: HelpEntry[] };
type Mode = "off" | "waiting" | "talking";

export const helpKey = (vi: Vi) => `balesh:assistant:${vi}:v1`;
export function readHelp(vi: Vi): Saved {
  try {
    const raw = localStorage.getItem(helpKey(vi));
    const v = raw ? (JSON.parse(raw) as Partial<Saved>) : {};
    return { items: Array.isArray(v.items) ? v.items : [], log: Array.isArray(v.log) ? v.log : [] };
  } catch { return { items: [], log: [] }; }
}
function writeHelp(vi: Vi, saved: Saved) {
  try { localStorage.setItem(helpKey(vi), JSON.stringify({ items: saved.items.slice(-30), log: saved.log.slice(-200) })); } catch { /* storage full or blocked: help still works */ }
}

const ROLE = { mentor: "Your mentor", manager: "Your manager" } as const;
const NO_SCREEN: Snapshot = { text: "", refs: new Map() };
const HOLD_LAST_MS = 5000; // the last highlight stays this long after the answer ends
const VOICE_START_MS = 5000; // no sound by then (a slow or stuck connection): carry on in writing
const VOICE_STALL_MS = 3000; // sound that stops this long in the middle: the same
const SHOW_MS = 60_000; // a highlight otherwise stays until the next one replaces it
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10);
const short = (t: string) => (t.length > 44 ? `${t.slice(0, 42).trim()}…` : t);
const labelsIn = (snap: Snapshot) => new Map([...snap.text.matchAll(/^\[(r\d+)\] \S+ "([^"]*)"/gm)].map(m => [m[1], m[2]]));
// Time to read a step when it is not spoken.
const readMs = (t: string) => Math.min(6500, Math.max(1500, t.split(/\s+/).filter(Boolean).length * 280));
async function pauseFor(ms: number, live: () => boolean) {
  const until = Date.now() + ms;
  while (live() && Date.now() < until) await wait(Math.min(100, until - Date.now()));
}

async function transcribe(blob: Blob): Promise<string> {
  const res = await fetch("/api/dev/assistant/speech?op=listen", { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Could not hear that.");
  return ((await res.json()) as { text?: string }).text?.trim() ?? "";
}

// A spoken line, fetched as soon as the answer arrives so each step starts without a gap.
function clip(line: string, who: Speaker) {
  const el = new Audio(`/api/dev/assistant/speech?op=speak&speaker=${who}&t=${encodeURIComponent(line)}`);
  el.preload = "auto";
  el.load();
  return el;
}

// Opens the help panel from anywhere on the page (a top bar button, a "stuck" prompt), with an
// optional question already typed for the intern to edit and send.
export const ASK_EVENT = "balesh:assistant:ask";
export function openAssistant(text = "") {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: text }));
}

export default function Assistant({ adapter, launcher = true }: { adapter: AssistantAdapter; launcher?: boolean }) {
  const { vi } = adapter;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [log, setLog] = useState<HelpEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("off");
  const [hearing, setHearing] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [answering, setAnswering] = useState<Speaker | null>(null);
  const [active, setActive] = useState<{ id: string; i: number } | null>(null);
  const [available, setAvailable] = useState<{ ai: boolean; voice: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const [pendingText, setPendingText] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const logEl = useRef<HTMLDivElement>(null);
  const pointer = useRef<Pointer | null>(null);
  const listener = useRef<Listener | null>(null);
  const modeRef = useRef<Mode>("off");
  const busyRef = useRef(false);
  const preferRef = useRef<Speaker | null>(null);
  const adapterRef = useRef(adapter);
  const itemsRef = useRef<Item[]>([]);
  const loaded = useRef(false);
  // The answer being played: replaced or cleared to skip it.
  const playRef = useRef<object | null>(null);
  const answeringRef = useRef(false);
  // A spoken turn in progress: phrases are held here until the intern has finished, so a pause to
  // think does not send half a question.
  const pendingRef = useRef("");
  const pendingWhoRef = useRef<Speaker | null>(null);
  const turnTimer = useRef<number | undefined>(undefined);
  const hearingRef = useRef(false);
  // The request being thought about, so it can be taken back if the intern keeps talking.
  const abortRef = useRef<AbortController | null>(null);
  const abortWhy = useRef<"barge" | "end" | null>(null);
  const phaseRef = useRef<"idle" | "thinking" | "acting">("idle");
  const bargeTimer = useRef<number | undefined>(undefined);
  // Timings for the automatic shut offs (see listening.ts).
  const clock = useRef({ listeningSince: 0, lastWakeAt: 0, talkStartedAt: 0, lastActivityAt: 0, questionsThisTalk: 0, noiseMs: 0 });

  useEffect(() => { adapterRef.current = adapter; }, [adapter]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { itemsRef.current = items; }, [items]);

  // Restore the conversation and the help record for this internship.
  useEffect(() => {
    const saved = readHelp(vi);
    /* eslint-disable react-hooks/set-state-in-effect -- reading browser storage once, after mount */
    setItems(saved.items);
    setLog(saved.log);
    /* eslint-enable react-hooks/set-state-in-effect */
    loaded.current = true;
  }, [vi]);
  useEffect(() => {
    if (loaded.current) writeHelp(vi, { items: items.map(({ id, role, text, speaker, did }) => ({ id, role, text, speaker, did })), log });
  }, [vi, items, log]);

  useEffect(() => {
    pointer.current = new Pointer(s.ring, s.tag);
    return () => { playRef.current = null; pointer.current?.destroy(); listener.current?.stop(); };
  }, []);

  useEffect(() => {
    if (!open || available) return;
    fetch("/api/dev/assistant").then(r => r.json()).then((v: { available?: boolean; voice?: boolean }) => setAvailable({ ai: Boolean(v.available), voice: Boolean(v.voice) })).catch(() => setAvailable({ ai: false, voice: false }));
  }, [open, available]);

  useEffect(() => { logEl.current?.scrollTo({ top: logEl.current.scrollHeight, behavior: "smooth" }); }, [items, busy]);

  useEffect(() => {
    const onAsk = (e: Event) => {
      const draft = (e as CustomEvent<string>).detail;
      setOpen(true);
      if (draft) setText(draft);
      requestAnimationFrame(() => input.current?.focus());
    };
    window.addEventListener(ASK_EVENT, onAsk);
    return () => window.removeEventListener(ASK_EVENT, onAsk);
  }, []);

  // Ctrl or Cmd with / opens help from anywhere; Escape closes it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "/") { e.preventDefault(); setOpen(o => !o); requestAnimationFrame(() => input.current?.focus()); }
      else if (e.key === "Escape" && panel.current?.contains(document.activeElement)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── the moves of one step, on the real page
  const run = useCallback(async (actions: AgentAction[], snap: Snapshot, live: () => boolean, did: string[], undo: Undo[]) => {
    const labels = labelsIn(snap);
    const skip = panel.current;
    const resolve = (ref: string): HTMLElement | null => {
      const el = snap.refs.get(ref);
      if (el?.isConnected) return el;
      const again = document.querySelector<HTMLElement>(`[data-agent-ref="${ref}"]`);
      return again ?? (labels.get(ref) ? findByText(labels.get(ref)!, skip) : null);
    };
    const show = (el: HTMLElement, note: string) => { if (pointer.current) { pointer.current.avoid = panel.current; pointer.current.show(el, note, SHOW_MS); } };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const a of actions) {
      if (!live()) break;
      switch (a.do) {
        case "point": {
          const el = resolve(a.ref);
          if (el) { show(el, a.note); did.push(`Showed ${short(labels.get(a.ref) || "the spot")}`); await pauseFor(1900, live); }
          break;
        }
        case "find": {
          const el = findByText(a.text, skip);
          if (el) { show(el, a.note); did.push(`Showed ${short(a.text)}`); await pauseFor(1900, live); }
          break;
        }
        case "go":
          if (adapterRef.current.go(a.route)) { did.push(`Opened ${a.route.replace(/[:#]/g, " ")}`); await wait(700); }
          break;
        case "open": {
          const el = resolve(a.ref);
          if (!el) break;
          const label = labels.get(a.ref) || el.innerText || "";
          if (RISKY.test(label) || (el as HTMLButtonElement).type === "submit") { show(el, "Press this when you are ready"); did.push(`Pointed at ${short(label)}`); await pauseFor(1900, live); break; }
          show(el, ""); await wait(650); el.click(); did.push(`Opened ${short(label)}`); await wait(700);
          break;
        }
        case "fill": {
          const el = resolve(a.ref);
          if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) || el.readOnly || el.disabled || el.closest("[data-agent-nofill]")) break;
          const label = labels.get(a.ref) || el.getAttribute("aria-label") || "the box";
          undo.push({ field: el, before: el.value, label });
          show(el, "A draft: read it and make it yours");
          await typeInto(el, a.text, reduced);
          did.push(`Drafted ${short(label)}`);
          await wait(600);
          break;
        }
        case "code": {
          adapterRef.current.code?.(a.file, a.from, a.to);
          await wait(600);
          const line = document.querySelector<HTMLElement>(`[data-line="${a.from}"]`);
          if (line) show(line, a.note || `Line ${a.from}`);
          did.push(`Showed ${a.file.split("/").pop()} line ${a.from}${a.to > a.from ? ` to ${a.to}` : ""}`);
          await pauseFor(1900, live);
          break;
        }
      }
    }
  }, []);

  // ── one answer, played step by step: each step's words and its moves start together, and the
  // next step waits until both are done. Spoken when the question was spoken.
  const perform = useCallback(async (speaker: Speaker, steps: AgentStep[], id: string, snap: Snapshot, voice: boolean) => {
    const token = {};
    playRef.current = token;
    const live = () => playRef.current === token;
    const clips = voice ? steps.map(st => (st.say ? clip(st.say, speaker) : null)) : [];
    const did: string[] = [];
    const undo: Undo[] = [];
    answeringRef.current = true;
    setAnswering(speaker);
    if (voice) listener.current?.pause(true);
    const play = (el: HTMLAudioElement) => new Promise<boolean>(done => {
      let over = false;
      const finish = (ok: boolean) => {
        if (over) return;
        over = true;
        window.clearInterval(watch);
        window.clearTimeout(stuck);
        el.pause();
        setSpeaking(cur => (cur === id ? null : cur));
        done(ok);
      };
      const watch = window.setInterval(() => { if (!live()) finish(true); }, 100);
      let stuck = window.setTimeout(() => finish(false), VOICE_START_MS);
      el.onplaying = () => window.clearTimeout(stuck);
      el.onwaiting = () => { window.clearTimeout(stuck); stuck = window.setTimeout(() => finish(false), VOICE_STALL_MS); };
      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      setSpeaking(id);
      el.play().catch(() => finish(false));
    });
    let skipped = false;
    let voiceLost = false; // once a clip fails or stalls, the rest of this answer is shown in writing
    try {
      for (let i = 0; i < steps.length && live(); i++) {
        const st = steps[i];
        setActive({ id, i });
        // Words with no move of their own are about something else: fade the last highlight meanwhile.
        pointer.current?.dim(Boolean(st.say) && !st.actions.some(a => a.do !== "go"));
        const said = (async () => {
          const c = clips[i];
          if (c && !voiceLost) {
            if (await play(c)) return;
            voiceLost = true;
          }
          if (st.say) await pauseFor(readMs(st.say), live);
        })();
        await Promise.all([said, run(st.actions, snap, live, did, undo)]);
      }
    } finally {
      skipped = !live();
      if (!skipped) playRef.current = null;
      for (const c of clips) if (c) { c.pause(); c.removeAttribute("src"); }
      answeringRef.current = false;
      setAnswering(null);
      setActive(null);
      setSpeaking(null);
      clock.current.lastActivityAt = Date.now();
      if (voice) window.setTimeout(() => listener.current?.pause(false), 250);
      // The answer ends on the last thing shown, at full strength, for a few seconds.
      if (!skipped) { pointer.current?.dim(false); pointer.current?.release(HOLD_LAST_MS); }
    }
    return { did, undo, skipped };
  }, [run]);

  // Stop the answer being played: words, moves and the highlight.
  const skip = useCallback(() => {
    playRef.current = null;
    pointer.current?.hide();
  }, []);

  // ── one question, from any input
  const ask = useCallback(async (question: string, via: "typed" | "voice", called: Speaker | null) => {
    let prefer = called;
    const q = question.trim();
    if (!q || busyRef.current) return;
    const a = adapterRef.current;
    if (!a.aiOn) { setOpen(true); return; }
    skip();
    busyRef.current = true;
    setBusy(true);
    setError("");
    const history: Turn[] = itemsRef.current.slice(-8).map(it => ({ role: it.role, text: it.text, speaker: it.speaker }));
    const internId = uid();
    setItems(list => [...list, { id: internId, role: "intern", text: q }]);
    const controller = new AbortController();
    abortRef.current = controller;
    abortWhy.current = null;
    phaseRef.current = "thinking";
    try {
      // One request, and at most two follow throughs when the agent opens a page to finish there.
      for (let step = 0; step < 3; step++) {
        const snap = takeSnapshot(panel.current);
        const ctx = adapterRef.current.context();
        const res = await fetch("/api/dev/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vi: a.vi, question: q, prefer, step, screen: snap.text, where: ctx.where, progress: ctx.progress, ids: { ...ctx.ids, day: a.day }, file: ctx.file, files: ctx.files, changed: ctx.changed, deleted: ctx.deleted, history }),
          signal: step === 0 ? controller.signal : undefined,
        });
        const body = (await res.json().catch(() => ({}))) as Partial<AgentReply> & { error?: string };
        if (controller.signal.aborted) throw new DOMException("taken back", "AbortError");
        if (!res.ok || !body.say || !body.speaker) throw new Error(body.error ?? "Help is unavailable right now.");
        phaseRef.current = "acting";
        const reply = body as AgentReply;
        const steps = Array.isArray(reply.steps) && reply.steps.length ? reply.steps : [{ say: reply.say, actions: reply.actions ?? [] }];
        const id = uid();
        setItems(list => [...list, { id, role: "agent", text: reply.say, steps: steps.map(st => st.say), speaker: reply.speaker, did: [] }]);
        const { did, undo, skipped } = await perform(reply.speaker, steps, id, snap, via === "voice");
        setItems(list => list.map(it => (it.id === id ? { ...it, did, undo } : it)));
        setLog(l => [...l, { id, at: Date.now(), day: a.day, question: q, speaker: reply.speaker, say: reply.say, did, via }]);
        history.push({ role: "agent", text: reply.say, speaker: reply.speaker });
        if (!reply.continue || skipped) break;
        prefer = reply.speaker;
        phaseRef.current = "thinking";
        await wait(400);
      }
    } catch (e) {
      if (controller.signal.aborted) {
        // Taken back: the intern kept talking, so this question becomes the start of a longer one.
        setItems(list => list.filter(it => it.id !== internId));
        if (abortWhy.current === "barge") {
          pendingRef.current = `${q} ${pendingRef.current}`.trim();
          setPendingText(pendingRef.current);
        }
      } else setError(e instanceof Error ? e.message : "Help is unavailable right now.");
    } finally {
      busyRef.current = false;
      abortRef.current = null;
      phaseRef.current = "idle";
      clock.current.lastActivityAt = Date.now();
      setBusy(false);
    }
  }, [perform, skip]);

  // ── a spoken turn: send it once the intern has finished, not at the first pause
  const flushTurn = useCallback(() => {
    window.clearTimeout(turnTimer.current);
    const q = pendingRef.current.trim();
    const who = pendingWhoRef.current ?? preferRef.current;
    pendingRef.current = "";
    pendingWhoRef.current = null;
    setPendingText("");
    if (!q || isNoise(q) || modeRef.current !== "talking") return; // "thank you", "okay": background, not a question
    clock.current.lastActivityAt = Date.now();
    clock.current.questionsThisTalk++;
    void ask(q, "voice", who);
  }, [ask]);

  const queueSpeech = useCallback((words: string, who: Speaker | null) => {
    pendingRef.current = `${pendingRef.current} ${words}`.trim();
    if (who) pendingWhoRef.current = who;
    setPendingText(pendingRef.current);
    clock.current.lastActivityAt = Date.now();
    window.clearTimeout(turnTimer.current);
    // Still talking: the next phrase will set the wait. Otherwise wait longer if it sounds unfinished.
    if (!hearingRef.current) turnTimer.current = window.setTimeout(flushTurn, graceFor(pendingRef.current));
  }, [flushTurn]);

  const onHearing = useCallback((talking: boolean) => {
    hearingRef.current = talking;
    setHearing(talking);
    if (modeRef.current !== "talking") return;
    if (talking) {
      window.clearTimeout(turnTimer.current); // they are still going: wait for the rest
      if (busyRef.current && phaseRef.current === "thinking") {
        window.clearTimeout(bargeTimer.current);
        // Real speech, not a cough: take the question back and let them finish it.
        bargeTimer.current = window.setTimeout(() => {
          if (hearingRef.current && phaseRef.current === "thinking") { abortWhy.current = "barge"; abortRef.current?.abort(); }
        }, 500);
      }
    } else if (pendingRef.current) {
      // If that sound was too short to keep, the turn still ends after a pause.
      window.clearTimeout(turnTimer.current);
      turnTimer.current = window.setTimeout(flushTurn, GRACE.unfinished);
    }
  }, [flushTurn]);

  const beginTalk = useCallback((who: Speaker | null) => {
    const c = clock.current, now = Date.now();
    c.lastWakeAt = c.talkStartedAt = c.lastActivityAt = now;
    c.questionsThisTalk = 0;
    c.noiseMs = 0;
    setNotice("");
    preferRef.current = who;
    modeRef.current = "talking";
    setMode("talking");
  }, []);

  // ── the microphone: sentences become questions while talking; while waiting, only
  // "Hello mentor" or "Hey manager" is listened for
  const onUtterance = useCallback(async (blob: Blob, ms: number) => {
    if (busyRef.current) return;
    let heard = "";
    try { heard = await transcribe(blob); } catch { return; }
    if (!heard || modeRef.current === "off") return;
    const called = wakeWord(heard);
    if (modeRef.current === "waiting") {
      if (!called) { clock.current.noiseMs += ms; return; } // not addressed to them: ignored, not kept, counted as noise
      beginTalk(called.who);
      setOpen(true);
      if (called.rest.length > 3) { queueSpeech(called.rest, called.who); return; }
      const id = uid(), hello = called.who === "manager" ? "Hi, I'm here. What do you need?" : "Hey, I'm here. Where are you stuck?";
      setItems(list => [...list, { id: uid(), role: "intern", text: heard }, { id, role: "agent", text: hello, speaker: called.who }]);
      void perform(called.who, [{ say: hello, actions: [] }], id, NO_SCREEN, true);
      return;
    }
    if (called) preferRef.current = called.who;
    const words = called ? called.rest : heard;
    if (!words || (isNoise(words) && !pendingRef.current)) return; // a lone "okay" is not a question
    queueSpeech(words, called?.who ?? null);
  }, [beginTalk, perform, queueSpeech]);

  const openMic = useCallback(async () => {
    if (listener.current) return true;
    if (!voiceSupported()) { setError("This browser cannot use the microphone here. Type your question instead."); return false; }
    try {
      const l = new Listener((b, ms) => void onUtterance(b, ms), onHearing);
      await l.start();
      listener.current = l;
      clock.current = { listeningSince: Date.now(), lastWakeAt: 0, talkStartedAt: 0, lastActivityAt: 0, questionsThisTalk: 0, noiseMs: 0 };
      return true;
    } catch {
      setError("The microphone is blocked. Allow it in the browser's address bar, then try again.");
      return false;
    }
  }, [onUtterance, onHearing]);

  // Talk: open the microphone and start a conversation straight away, no wake phrase needed.
  const talk = useCallback(async () => {
    setError("");
    if (!(await openMic())) return;
    beginTalk(null);
  }, [openMic, beginTalk]);

  // Drop a half spoken turn and take back a question still being thought about.
  const dropTurn = useCallback(() => {
    window.clearTimeout(turnTimer.current);
    window.clearTimeout(bargeTimer.current);
    pendingRef.current = "";
    pendingWhoRef.current = null;
    setPendingText("");
    if (phaseRef.current === "thinking") { abortWhy.current = "end"; abortRef.current?.abort(); }
  }, []);

  const stopListening = useCallback((why?: StopWhy) => {
    dropTurn();
    listener.current?.stop();
    listener.current = null;
    modeRef.current = "off";
    setMode("off");
    setHearing(false);
    setNotice(why ? NOTICE[why] : "");
    if (why) skip();
  }, [dropTurn, skip]);

  // End the conversation: stop talking and wait for "Hello mentor" again.
  const end = useCallback((why?: EndWhy) => {
    if (!why) { skip(); dropTurn(); }
    preferRef.current = null;
    clock.current.lastWakeAt = Date.now(); // the ten quiet minutes count from here
    listener.current?.pause(false);
    modeRef.current = listener.current ? "waiting" : "off";
    setMode(modeRef.current);
    setNotice(why ? NOTICE[why] : "");
  }, [dropTurn, skip]);

  // The shut offs: checked every two seconds while listening, and at once when the page is left.
  useEffect(() => {
    if (mode === "off") return;
    const check = () => {
      const step = nextStep({ ...clock.current, mode: modeRef.current, now: Date.now(), hidden: document.visibilityState === "hidden", busy: busyRef.current || answeringRef.current || hearingRef.current || Boolean(pendingRef.current) });
      if (step.kind === "endTalk") end(step.why);
      else if (step.kind === "stop") stopListening(step.why);
    };
    const timer = window.setInterval(check, 2000);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [mode, end, stopListening]);

  const send = () => { const q = text; setText(""); void ask(q, "typed", null); };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  // One line that always says whose turn it is, with the one thing that can be done about it.
  type Act = "skip" | "end" | "off";
  const status: { text: string; tone: "turn" | "hear" | "wait" | "standby"; act?: Act } | null =
    answering ? { text: `${ROLE[answering]} is answering. Your turn is next.`, tone: "wait", act: "skip" }
    : busy ? { text: mode === "talking" ? "Thinking... keep talking to add to your question." : "Thinking...", tone: "wait" }
    : mode === "talking" ? (
      hearing ? { text: "Listening to you...", tone: "hear", act: "end" }
      : pendingText ? { text: "Got it. Pause to send, or keep talking.", tone: "hear", act: "end" }
      : { text: "Your turn. Ask out loud.", tone: "turn", act: "end" })
    : mode === "waiting" ? { text: "Mic on standby. Say “Hello mentor” or “Hey manager” to talk.", tone: "standby", act: "off" }
    : null;
  const ACT_LABEL: Record<Act, string> = { skip: "Skip", end: "End", off: "Turn mic off" };
  const doAct = (act: Act) => { if (act === "skip") skip(); else if (act === "end") end(); else stopListening(); };

  if (!open) {
    if (!launcher) return null;
    return (
      <button className={s.launcher} onClick={() => { setOpen(true); requestAnimationFrame(() => input.current?.focus()); }} data-agent-ignore aria-label="Ask your mentor or manager for help">
        <span className={s.faces}><span><Character name="manager" /></span><span><Character name="mentor" /></span></span>
        <span className={s.label}>{mode === "talking" ? "Listening" : mode === "waiting" ? "Say “Hello mentor”" : "Ask for help"}</span>
        {mode !== "off" ? <i className={s.dot} data-hot={hearing} /> : <kbd>Ctrl /</kbd>}
      </button>
    );
  }

  return (
    <div ref={panel} className={s.panel} role="dialog" aria-label="Help from your mentor and manager" data-agent-ignore>
      <div className={s.head}>
        <span className={s.faces}><span><Character name="manager" speaking={Boolean(speaking) && answering === "manager"} /></span><span><Character name="mentor" speaking={Boolean(speaking) && answering === "mentor"} thinking={busy && !answering} /></span></span>
        <div><strong>Your mentor and manager</strong><small>Virtual. They can see this page and show you around.</small></div>
        <div className={s.headActions}>
          <button className={s.icon} onClick={() => setOpen(false)} aria-label="Close help"><X size={18} /></button>
        </div>
      </div>

      {notice && !status && (
        <div className={s.notice} role="status">
          <span>{notice}</span>
          <button className={s.listenOff} onClick={() => setNotice("")} aria-label="Dismiss">OK</button>
        </div>
      )}
      {status && adapter.aiOn && (
        <div className={s.listenBar} data-tone={status.tone} role="status">
          <i className={s.dot} data-hot={status.tone === "hear"} data-still={status.tone === "wait"} />
          <span>{status.text}</span>
          {status.act && <button className={status.act === "end" ? s.end : s.listenOff} onClick={() => doAct(status.act!)}>{ACT_LABEL[status.act]}</button>}
        </div>
      )}

      {!adapter.aiOn ? (
        <div className={s.consent}>
          <p style={{ margin: 0 }}>Help uses AI (Anthropic&apos;s Claude). To answer, it reads what is on this page and a summary of your work so far. Nothing is sent until you ask.</p>
          <button className={p.primary} onClick={adapter.enableAi}><Sparkles size={15} />Turn on AI help</button>
        </div>
      ) : (
        <>
          <div ref={logEl} className={s.log} aria-live="polite">
            {items.length === 0 && (
              <div className={s.empty}>
                Ask anything about where you are. For example:
                <ul>
                  <li>Where do I go next?</li>
                  <li>What does this paragraph mean?</li>
                  <li>I did the first two steps and now I&apos;m stuck.</li>
                  <li>Fill in my end of day update.</li>
                </ul>
              </div>
            )}
            {items.map(it => it.role === "intern" ? (
              <div key={it.id} className={s.mine}>{it.text}</div>
            ) : (
              <div key={it.id} className={s.theirs}>
                <span className={s.theirsFace} data-who={it.speaker}><Character name={it.speaker ?? "mentor"} speaking={speaking === it.id} /></span>
                <div className={s.bubble}>
                  <small>{ROLE[it.speaker ?? "mentor"]}</small>
                  {it.steps?.length
                    ? it.steps.map((t, i) => (t ? <span key={i} className={s.step} data-on={active?.id === it.id && active.i === i}>{t} </span> : null))
                    : it.text}
                  {((it.did?.length ?? 0) > 0 || (it.undo?.length ?? 0) > 0) && (
                    <div className={s.did}>
                      {it.did?.map((d, i) => <span key={i}>{d}</span>)}
                      {it.undo?.map((u, i) => <button key={`u${i}`} onClick={() => { restoreValue(u.field, u.before); setItems(list => list.map(x => (x.id === it.id ? { ...x, undo: x.undo?.filter(y => y !== u), did: [...(x.did ?? []), `Undid the draft in ${u.label}`] } : x))); }}>Undo draft</button>)}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {pendingText && (
              <div className={s.draftTurn} aria-live="polite">
                <span>{pendingText}</span>
                {!hearing && <small><button onClick={flushTurn}>Send now</button></small>}
              </div>
            )}
            {error && <div className={s.error} role="alert">{error}</div>}
            {available && !available.ai && <div className={s.error}>AI is not configured on this machine, so help cannot answer yet.</div>}
          </div>
          <div className={s.composer}>
            <textarea ref={input} rows={1} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKeyDown} placeholder="Type your question..." aria-label="Your question" dir="auto" />
            <div className={s.composerRow}>
              {mode !== "talking" && <button className={s.talk} onClick={() => void talk()} aria-label="Talk to your mentor or manager out loud"><Mic size={15} />Talk</button>}
              <button className={`${p.primary} ${s.send}`} disabled={busy || !text.trim()} onClick={send}><Send size={14} />Ask</button>
            </div>
            <p className={s.fine}>Type, or press Talk and ask out loud; spoken questions get spoken answers. They can point, open pages and draft a box; you always send things yourself.</p>
          </div>
        </>
      )}
    </div>
  );
}
