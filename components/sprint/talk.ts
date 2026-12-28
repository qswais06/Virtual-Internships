"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RetellWebClient } from "retell-client-js-sdk";
import type { Sketch, StudentState } from "@/lib/sprint/types";
import { pieces } from "@/lib/sprint/pieces";
import type { Act } from "./mentor";

export type Turn = { id: string; who: "you" | "them"; text: string };
export type About = { step: string; beat?: number; answer?: boolean; sel?: string; code?: string; image?: string; want?: "draw" | "explain" };
export type Talk = ReturnType<typeof useTalk>;
type Said = { id: number; text: string }; type Reply = { ok: boolean; m: Said | null; over: boolean };
type Join = { call: string; accessToken: string; transport: "gateway"; iceServers: RTCIceServer[] };

type Ear = { lang: string; continuous: boolean; interimResults: boolean; start(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const deafen = (c: { ear: Ear | null; heard: (() => void) | null; wait: number; restart: number }) => { clearTimeout(c.wait); clearTimeout(c.restart); const e = c.ear; c.ear = null; c.heard = null; try { e?.abort(); } catch { /* it had stopped already */ } };

// Only one person can talk with the student at a time.
let closeOther: (() => void) | null = null;

// A live conversation with the mentor or the owner. Both can speak at any moment, interrupt each
// other and be silent. Typing works too, and is answered out loud. Where live talk is not possible
// (no keys, or a person from the company answers) the same screen works in writing.
// There are two ways to talk. Retell carries a real call. Without it, the browser listens, the
// reply is thought up like a written one, and the free voice on the server says it (speech.ts).
export function useTalk(s: StudentState, act: Act, who: "mentor" | "owner", ended?: () => void) {
  const [state, setState] = useState<"off" | "joining" | "on">("off"), [turns, setTurns] = useState<Turn[]>([]), [sketch, setSketch] = useState<Sketch | null>(null), [about, setAbout] = useState<About | null>(null);
  const [talking, setTalking] = useState(false), [think, setThink] = useState(false), [err, setErr] = useState(""), [mic, setMic] = useState<"on" | "off" | "none">("on"), [waiting, setWaiting] = useState(false);
  const r = useRef({ n: 0, client: null as RetellWebClient | null, call: "", stream: null as MediaStream | null, ctx: null as AudioContext | null, tick: 0, loud: 0, lastLoud: 0, lastThem: 0, held: false, last: "them" as Turn["who"],
    local: false, k: 0, ear: null as Ear | null, heard: null as (() => void) | null, wait: 0, restart: 0, fails: 0, deaf: false, off: false, player: null as HTMLAudioElement | null, node: null as AnalyserNode | null, saying: 0, about: null as About | null });
  const cb = useRef(ended), human = s.me.human, speaks = s.speaks && !human, live = (s.live || s.speaks) && !human, [local, setLocal] = useState(false);
  const again = useRef<() => void>(() => {}), wrote = useRef<(text: string, a: About, id?: string) => Promise<boolean>>(async () => false);
  useEffect(() => { cb.current = ended; });
  const put = useCallback((t: Turn) => { r.current.last = t.who; setTurns(l => (l.some(x => x.id === t.id) ? l.map(x => (x.id === t.id ? t : x)) : [...l, t])); }, []);

  // puts everything down on this side. What was said is kept by the server.
  const drop = useCallback(() => {
    const c = r.current; c.n++; clearInterval(c.tick); const cl = c.client; c.client = null; c.call = ""; try { cl?.stopCall(); } catch { /* it was over already */ }
    deafen(c); c.saying++; c.player?.pause(); c.local = false; setLocal(false); c.about = null;
    c.stream?.getTracks().forEach(t => t.stop()); c.stream = null; void c.ctx?.close().catch(() => {}); c.ctx = null; c.loud = 0;
    setState("off"); setTalking(false); setThink(false); setWaiting(false);
  }, []);
  const close = useCallback(() => { drop(); if (closeOther === close) closeOther = null; }, [drop]); // eslint-disable-line react-hooks/immutability
  const wipe = useCallback(() => { close(); setTurns([]); setSketch(null); setErr(""); setAbout(null); }, [close]);
  const seen = useCallback(() => setSketch(null), []);

  // the same conversation in writing
  const consider = useCallback(async (text: string, a: About, id?: string, rid?: string): Promise<Reply> => {
    const mine = r.current.n; put({ id: id ?? `w${++r.current.k}`, who: "you", text }); setAbout(a); setThink(true); setErr(""); setSketch(null);
    const graded = /\.(why|deeper|defend)$/.test(a.step) && !s.answers.some(x => x.step === a.step && x.data.done);
    const v = await act(who === "owner" ? "ask" : graded ? "explain" : "mentor", { ...a, text, rid }); if (mine !== r.current.n) return { ok: Boolean(v), m: null, over: false };
    if (!rid) setThink(false); if (!v) return { ok: false, m: null, over: false };
    const m = v.state.messages.find(x => x.id === v.result?.id) ?? null; if (m) setSketch((m.meta.sketch as Sketch | undefined) ?? null);
    return { ok: true, m: m && m.role !== "student" ? m : null, over: Boolean((v.result as { over?: boolean } | undefined)?.over) || (graded && v.state.answers.some(x => x.step === a.step && x.data.done)) };
  }, [act, put, s.answers, who]);
  const write = useCallback(async (text: string, a: About) => {
    r.current.n++; const x = await consider(text, a); if (x.m) put({ id: `m${x.m.id}`, who: "them", text: x.m.text }); else if (x.ok && human) setWaiting(true);
    return x.ok;
  }, [consider, put, human]);

  // ── The free voice: listen, think, answer, listen again
  const hear = useCallback(() => {
    const c = r.current, mine = c.n; if (!c.local || c.held || c.ear || c.deaf || c.off) return;
    const W = window as unknown as Record<string, new () => Ear>, Make = W.SpeechRecognition ?? W.webkitSpeechRecognition; if (!Make) { c.deaf = true; setMic("none"); return; }
    const e = new Make(), id = `y${++c.k}`, t0 = performance.now(); let text = "";
    const send = () => { deafen(c); if (text.trim() && mine === c.n) void wrote.current(text.trim(), c.about!, id); };
    e.lang = "en-US"; e.continuous = true; e.interimResults = true;
    e.onresult = x => { if (c.ear !== e) return; const l = Array.from(x.results); text = l.map(y => y[0].transcript.trim()).join(" "); if (!text) return; c.fails = 0; c.lastLoud = performance.now(); put({ id, who: "you", text }); clearTimeout(c.wait); c.wait = window.setTimeout(send, (l.at(-1) as { isFinal?: boolean }).isFinal ? 1100 : 2400); };
    e.onerror = x => { if (c.ear !== e || x.error === "no-speech" || x.error === "aborted") return; c.deaf = true; setMic("none"); setErr(x.error === "network" ? "This browser cannot turn your voice into words. Chrome can. You can also type, and you still hear the answer." : "Your browser does not let this page use the microphone. Allow it next to the address bar, or type. You still hear the answer."); };
    e.onend = () => { if (c.ear !== e) return; if (text.trim()) { send(); return; } c.ear = null; c.heard = null; c.fails = performance.now() - t0 < 800 ? c.fails + 1 : 0; if (c.fails > 4) { c.deaf = true; setMic("none"); return; } c.restart = window.setTimeout(() => { if (mine === c.n) again.current(); }, 250); };
    c.ear = e; c.heard = () => { if (text.trim()) send(); }; c.last = "them"; try { e.start(); } catch { c.ear = null; }
  }, [put]);
  useEffect(() => { again.current = hear; });
  // Says a reply piece by piece. The words appear as they are spoken. With an rid the first
  // sentences are already heard while the rest of the reply is still being written.
  const utter = useCallback(async (reply: Promise<Reply>, rid = "") => {
    const c = r.current, mine = c.n, turn = ++c.saying, id = `a${++c.k}`, stop = new AbortController(), here = () => mine === c.n && turn === c.saying, got: { v: Reply | null } = { v: null }, done = reply.then(v => (got.v = v));
    let said: string[] = []; const show = (text: string) => put({ id, who: "them", text });
    const get = async (at: string) => { try { const x = await fetch(`/api/sprint/say?${at}`, { signal: stop.signal }); return x.status === 200 ? { src: URL.createObjectURL(await x.blob()) as string | null, text: decodeURIComponent(x.headers.get("X-Said") ?? "") } : null; } catch { return null; } };
    const load = async (n: number) => {
      if (rid && !got.v) { const x = await Promise.race([get(`live=${rid}&n=${n}&who=${who}`), done.then(() => null)]); if (x) return x; }
      const { m } = await done, text = m && pieces(m.text)[n]; return text ? { src: (await get(`m=${m.id}&n=${n}`))?.src ?? null, text } : null;
    };
    for (let n = 0, next = load(0); ; n++) {
      const x = await next; if (!here()) break; if (!x) break;
      if (!x.src) { setErr("The voice did not come through, so here it is in writing."); break; }
      // the answer was written anew in the meantime, so it is said from the start
      if (got.v?.m && n > 0 && pieces(got.v.m.text).slice(0, n).join(" ") !== said.join(" ")) { said = []; n = -1; next = load(0); continue; }
      next = load(n + 1); said.push(x.text);
      const a = (c.player ??= new Audio()); a.muted = localStorage.getItem("lx-quiet") === "1"; setThink(false); show(said.join(" ")); setTalking(true); a.src = x.src;
      if (!c.node && c.ctx?.state === "running") { try { const w = c.ctx.createMediaElementSource(a); c.node = c.ctx.createAnalyser(); c.node.fftSize = 1024; w.connect(c.node); c.node.connect(c.ctx.destination); } catch { c.node = null; } }
      const ok = await new Promise<boolean>(end => { a.onended = () => end(true); a.onerror = () => end(false); a.onpause = () => { if (!a.ended) end(false); }; a.play().catch(() => end(false)); });
      URL.revokeObjectURL(x.src); if (!here() || !ok) break;
    }
    const last = here() ? await done : null; stop.abort(); if (!last || !here()) return;
    setThink(false); setTalking(false); if (last.m) show(last.m.text);
    if (last.over) { close(); cb.current?.(); } else hear();
  }, [close, hear, put, who]);
  useEffect(() => { wrote.current = async (text, a, id) => {
    const c = r.current, rid = crypto.randomUUID(); deafen(c); c.saying++; c.player?.pause(); setTalking(false); c.last = "you";
    const reply = consider(text, a, id, rid); c.about = { ...a, image: undefined, want: undefined }; void utter(reply, rid);
    const x = await reply; return x.ok;
  }; });
  const cutIn = useCallback(() => { const c = r.current; c.saying++; c.player?.pause(); setTalking(false); setThink(false); hear(); }, [hear]);
  const startLocal = useCallback(async (a: About, text?: string) => {
    const c = r.current, mine = c.n; c.local = true; c.about = a; c.deaf = c.off = false; c.fails = 0; setLocal(true); setMic("on"); setState("on");
    if (!c.ctx) { c.ctx = new AudioContext(); c.node = null; c.player = null; } void c.ctx.resume();
    if (text) return wrote.current(text, a, "typed");
    if (who === "owner" && !s.messages.some(m => m.thread === "client")) { setThink(true); const v = await act("startClient"); if (mine !== c.n) return false; setThink(false); const m = v?.state.messages.filter(x => x.thread === "client" && x.role === "client").at(-1); if (m) { void utter(Promise.resolve({ ok: true, m, over: false })); return true; } }
    hear(); return true;
  }, [act, hear, s.messages, utter, who]);

  // held: connect quietly ahead of time, so there is no gap when the question comes
  const start = useCallback(async (a: About, o: { held?: boolean; text?: string } = {}) => {
    drop(); if (closeOther && closeOther !== close) closeOther(); closeOther = close;
    const c = r.current, mine = c.n, here = () => mine === c.n; c.held = Boolean(o.held); c.last = "them"; c.lastThem = 0;
    setTurns(o.text ? [{ id: "typed", who: "you", text: o.text }] : []); setSketch(null); setErr(""); setAbout(a); setState("joining");
    if (!s.live) return startLocal(a, o.text);
    const sdk = import("retell-client-js-sdk"); let stream: MediaStream | null = null;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* they can still listen and type */ }
    if (!here()) { stream?.getTracks().forEach(t => t.stop()); return false; }
    c.stream = stream; setMic(stream ? "on" : "none");
    const v = await act("talk", { ...a, who, text: o.text }), join = (v?.result as { join?: Join } | undefined)?.join; if (!here()) return false;
    if (!join && speaks) { stream?.getTracks().forEach(t => t.stop()); c.stream = null; return startLocal(a, o.text); }
    if (!join) { drop(); if (!v) return false; if (o.text) { setTurns([]); return write(o.text, a); } setErr("Talking does not work right now. Type instead, you get an answer in writing."); return false; }
    const { RetellWebClient } = await sdk; if (!here()) return false;
    const cl = new RetellWebClient(); c.client = cl; c.call = join.call;
    const over = () => { if (!here()) return; close(); cb.current?.(); };
    cl.on("call_started", () => { if (!here()) return; if (c.held) cl.mute(); setState("on"); });
    cl.on("call_ready", () => { if (here() && c.held) cl.mute(); });
    cl.on("call_ended", over);
    cl.on("error", () => { if (!here()) return; close(); setErr("The line dropped. Press the microphone to go on where you stopped."); });
    // without a microphone the call gets a silent one, so the student can still listen and type
    const real = navigator.mediaDevices.getUserMedia; if (!stream) { const x = new AudioContext(); navigator.mediaDevices.getUserMedia = async () => x.createMediaStreamDestination().stream; }
    try { await cl.startCall({ callId: join.call, accessToken: join.accessToken, transport: join.transport, iceServers: join.iceServers, emitRawAudioSamples: true }); } catch { if (here()) { close(); setErr("That did not connect. Try once more, or type."); } return false; } finally { navigator.mediaDevices.getUserMedia = real; }
    if (!here()) { cl.stopCall(); return false; }
    const es = new EventSource(`/api/sprint/live?call=${join.call}`); // the words, as they are said
    es.onmessage = e => { const d = JSON.parse(e.data) as { k: "said"; id: string; who: Turn["who"]; text: string } | { k: "draw"; sketch: Sketch } | { k: "end" }; if (d.k === "end") { es.close(); void act("sync"); return; } if (!here()) return; if (d.k === "said") put(d); else setSketch(d.sketch); };
    es.onerror = () => { if (es.readyState === EventSource.CLOSED) void act("sync"); };
    // how loud each side is: for the mouth, the ring around the microphone, and who is thinking
    let ear: AnalyserNode | null = null; if (stream) { c.ctx = new AudioContext(); ear = c.ctx.createAnalyser(); ear.fftSize = 1024; c.ctx.createMediaStreamSource(stream).connect(ear); }
    const buf = new Float32Array(1024); c.lastLoud = performance.now();
    c.tick = window.setInterval(() => {
      const t = performance.now(); if (ear) { ear.getFloatTimeDomainData(buf); let sum = 0; for (const x of buf) sum += x * x; c.loud = Math.min(1, Math.sqrt(sum / buf.length) * 9); if (c.loud > 0.14) c.lastLoud = t; }
      if ((cl.analyzerComponent?.calculateVolume() ?? 0) > 0.02) c.lastThem = t;
      const them = c.lastThem > 0 && t - c.lastThem < 500; setTalking(them); setThink(!them && c.last === "you" && t - c.lastLoud > 700);
    }, 100);
    return true;
  }, [act, close, drop, put, s.live, speaks, startLocal, who, write]);
  // their code changes while they talk, so the next question goes out with the code as it is now
  const fresh = useCallback((a: About) => { const c = r.current; if (c.about && c.about.step === a.step) c.about = { ...c.about, code: a.code }; }, []);
  const open = useCallback(() => { const c = r.current; if (!c.held) return; c.held = false; if (c.local) hear(); else c.client?.unmute(); }, [hear]);
  const mute = useCallback(() => { const c = r.current; if (c.local) { if (!c.player?.paused && c.player?.src) cutIn(); else if (c.ear) { if (c.heard && performance.now() - c.lastLoud < 4000) c.heard(); else { deafen(c); c.off = true; setMic("off"); } } else { c.deaf = c.off = false; setErr(""); setMic("on"); hear(); } return; } if (!c.client || !c.stream) return; setMic(m => { if (m === "on") c.client?.mute(); else c.client?.unmute(); return m === "on" ? "off" : "on"; }); }, [cutIn, hear]);
  const say = useCallback(async (text: string, a: About) => {
    const c = r.current;
    if (c.local) { c.held = false; return wrote.current(text, c.about ?? a); }
    if (c.client && c.call) { c.held = false; put({ id: `t${Date.now()}`, who: "you", text }); return Boolean(await act("tell", { call: c.call, text })); }
    return live ? start(a, { text }) : write(text, a);
  }, [act, live, put, start, write]);
  const mouth = useCallback(() => { const c = r.current; if (!c.local) return (c.client?.analyzerComponent?.calculateVolume() ?? 0) > 0.035; if (!c.node) return Math.sin(performance.now() / 90) > 0; const b = new Float32Array(1024); c.node.getFloatTimeDomainData(b); let sum = 0; for (const x of b) sum += x * x; return Math.sqrt(sum / b.length) > 0.03; }, []);
  const loud = useCallback(() => { const c = r.current; return c.local ? Math.max(0, 0.8 - (performance.now() - c.lastLoud) / 700) : c.loud; }, []);
  useEffect(() => close, [close]);
  return useMemo(() => ({ live, local, state, turns, sketch, about, talking, think, err, mic, waiting, start, fresh, open, say, close, wipe, seen, mute, mouth, loud }), [live, local, state, turns, sketch, about, talking, think, err, mic, waiting, start, fresh, open, say, close, wipe, seen, mute, mouth, loud]);
}
// What was said last, with short pieces by the same person joined together.
export function lastTurns(turns: Turn[], n = 2): Turn[] {
  const out: Turn[] = [];
  for (const t of turns) { const l = out.at(-1); if (l && l.who === t.who) out[out.length - 1] = { ...l, text: `${l.text} ${t.text}` }; else out.push(t); }
  return out.slice(-n);
}
// The end of something long, from the start of a sentence, the way subtitles do it.
export function tail(text: string, most = 170) {
  const parts = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]; let out = "";
  for (const p of parts.toReversed()) { if (out && out.length + p.length > most) break; out = p + out; }
  return out.trim();
}
