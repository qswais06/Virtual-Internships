"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Hand, Mic, Square, Volume2, VolumeX, X } from "lucide-react";
import Character, { VoiceLevel, type CharacterName } from "@/components/workplace/Character";
import type { Beat, Chapter, Line, Msg, Sketch, StudentState, Trial } from "@/lib/sprint/types";
import { AutoDrawn, drawSketch } from "./pen";
import type { Player } from "./player";
import { reply, useMic, useVoice, type Voice } from "./voice";

export type Act = (type: string, input?: object) => Promise<{ result?: { say?: Line; id?: number; trial?: Trial }; state: StudentState } | null>;
export type Extras = { thinking: Line[]; day2: Beat[]; owner: Line[]; openers: Record<string, Line> };
export type Props = { s: StudentState; act: Act; busy: string; extras: Extras };
export const stepDone = (s: StudentState, step: string) => s.answers.some(a => a.step === step && a.data.done);
export const answerOf = <T,>(s: StudentState, step: string) => s.answers.filter(a => a.step === step).at(-1)?.data as T | undefined;

const kept = new Map<string, Promise<unknown>>();
export function useGet<T>(id: string | null): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    if (!id) return; let on = true, tries = 0;
    const load = () => { if (!kept.has(id)) kept.set(id, fetch(`/api/sprint?chapter=${id}`).then(r => { if (!r.ok) throw new Error(); return r.json(); })); kept.get(id)!.then(x => { if (on) setV(x as T); }).catch(() => { kept.delete(id); if (on && tries++ < 6) setTimeout(load, 1500); }); };
    load(); return () => { on = false; };
  }, [id]);
  return v;
}
export function useChapters(ids: readonly string[]): Chapter[] | null {
  const [all, setAll] = useState<Chapter[] | null>(null), key = ids.join();
  useEffect(() => { let on = true, tries = 0; const load = () => { Promise.all(key.split(",").map(id => fetch(`/api/sprint?chapter=${id}`).then(r => { if (!r.ok) throw new Error(); return r.json() as Promise<Chapter>; }))).then(x => { if (on) setAll(x); }).catch(() => { if (on && tries++ < 6) setTimeout(load, 1500); }); }; load(); return () => { on = false; }; }, [key]);
  return all;
}

// One conversation with the mentor or the owner: you speak, they think out loud, they answer.
export type Said = { you: string; reply: Msg | null };
export type Convo = ReturnType<typeof useConvo>;
export function useConvo(s: StudentState, act: Act, thinking: Line[], role: "mentor" | "client" = "mentor") {
  const voice = useVoice(), [now, setNow] = useState<Said | null>(null), [think, setThink] = useState(false), n = useRef(0), { play, stop } = voice;
  const send = useCallback(async (type: string, you: string, input: object, end?: () => void) => {
    const mine = ++n.current; stop(); setNow({ you, reply: null }); setThink(true);
    if (thinking.length && !s.me.human) play([thinking[mine % thinking.length]]);
    const v = await act(type, input);
    if (mine !== n.current) return v;
    setThink(false);
    if (!v) { stop(); setNow(null); return null; }
    const m = v.state.messages.find(x => x.id === v.result?.id) ?? null;
    if (m && m.role === role) { setNow({ you, reply: m }); play(reply(m), end); } else stop();
    return v;
  }, [act, play, role, s.me.human, stop, thinking]);
  const clear = useCallback(() => { n.current++; setThink(false); setNow(null); stop(); }, [stop]);
  return useMemo(() => ({ voice, now, think, send, clear, talking: voice.mode === "playing" }), [voice, now, think, send, clear]);
}

// A moving face, small enough to sit in a margin.
export const Pic = ({ who = "mentor", voice, thinking, size = 64, on, level }: { who?: CharacterName; voice?: Voice; thinking?: boolean; size?: number; on?: boolean; level?: () => boolean | null }) => (
  <div className="pic" style={{ width: size, height: size }}><VoiceLevel.Provider value={level ?? (voice?.line?.mouth ? voice.level : null)}><Character name={who} speaking={on ?? voice?.mode === "playing"} thinking={thinking} /></VoiceLevel.Provider></div>
);
// What is being said. The part you hear now is dark, the rest waits in grey.
export function Heard({ text, voice }: { text: string; voice: Voice }) {
  const l = voice.line, parts = voice.mode === "playing" && l?.all === text ? text.replace(/\s+/g, " ").split(l.say) : null;
  return <p className="cap">{parts && parts.length > 1 ? <><span className="dim">{parts[0]}</span>{l!.say}<span className="dim">{parts.slice(1).join(l!.say)}</span></> : text}</p>;
}
// A lesson line, word by word with the recording.
export function Karaoke({ beat, player, index }: { beat: Beat; player: Player; index: number }) {
  const box = useRef<HTMLParagraphElement>(null), words = beat.say.split(/\s+/);
  useEffect(() => player.subscribe((b, t) => { const w = box.current?.children; if (!w) return; for (let i = 0; i < w.length; i++) w[i].className = b > index || (b === index && t >= beat.words[i] - 0.05) ? "" : "dim"; }), [beat, player, index]);
  return <p className="cap" ref={box}>{words.map((w, i) => <span key={i} className="dim">{w}{i < words.length - 1 ? " " : ""}</span>)}</p>;
}

// Speak or type. In a conversation what you said goes out at once; a graded answer waits so you can check it.
export function Speak({ label, onSend, busy, direct, onListen, auto, rows = 2, hint, children }: { label: string; onSend: (t: string) => Promise<unknown>; busy: boolean; direct?: boolean; onListen?: () => void; auto?: number | boolean; rows?: number; hint?: string; children?: ReactNode }) {
  const [t, setT] = useState(""), ring = useRef<HTMLButtonElement>(null);
  const send = async (v: string) => { const x = v.trim(); if (!x || busy) return; setT(""); if (!(await onSend(x))) setT(x); };
  const mic = useMic(x => { const v = t ? `${t} ${x}` : x; if (direct) void send(v); else setT(v); }), { start } = mic;
  useEffect(() => { if (mic.state !== "on") return; let raf = 0; const tick = () => { ring.current?.style.setProperty("--loud", String(mic.loud.current)); raf = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(raf); }, [mic.state, mic.loud]);
  // once they have used the microphone, the mentor simply listens after a question
  useEffect(() => { if (auto && localStorage.getItem("lx-mic") === "1") void start(); }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  return <form className="speak" onSubmit={e => { e.preventDefault(); void send(t); }}>
    <button ref={ring} type="button" className={`mic ${mic.state}`} disabled={mic.state === "busy" || busy} onClick={() => { if (mic.state === "on") mic.stop(); else { onListen?.(); void start(); } }} aria-label={mic.state === "on" ? "I am done talking" : "Talk"}>{mic.state === "on" ? <Square aria-hidden /> : <Mic aria-hidden />}</button>
    <div className="box"><textarea className="field" rows={rows} aria-label={label} value={t} disabled={mic.state === "busy"} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && direct) { e.preventDefault(); void send(t); } }}
      placeholder={mic.state === "on" ? "I'm listening. Take your time." : mic.state === "busy" ? "Writing down what you said" : hint ?? "Talk or type"} />
      <button className="go" disabled={!t.trim() || busy || mic.state !== "off"} aria-label="Send"><ArrowUp aria-hidden /></button></div>
    {mic.err && <p className="err small" role="alert">{mic.err}</p>}{children}
  </form>;
}

export function FromCompany({ s }: { s: StudentState }) {
  const key = `lx-${s.me.id}-human`, [seen, setSeen] = useState(() => Number(localStorage.getItem(key)) || 0), m = s.messages.filter(x => x.thread === "mentor" && x.role === "human" && x.id > seen).at(-1);
  return m ? <div className="note stack" style={{ gap: 6 }}><p><b>{m.author}, from the company</b><br />{m.text}</p><div><button className="btn alt sm" onClick={() => { localStorage.setItem(key, String(m.id)); setSeen(m.id); }}>Got it</button></div></div> : null;
}

// Days 2 and 3: the mentor stays out of the way, one press away in the corner.
export function Corner({ s, act, busy, extras, step, opener }: Props & { step: string; opener?: Line }) {
  const [open, setOpen] = useState(false), c = useConvo(s, act, extras.thinking), { voice } = c, { play, stop } = voice;
  const human = s.messages.some(m => m.thread === "mentor" && m.role === "human" && m.id > (typeof localStorage === "undefined" ? 0 : Number(localStorage.getItem(`lx-${s.me.id}-human`)) || 0));
  useEffect(() => { if (opener) play([opener]); return stop; }, [opener, play, stop]);
  const saying = opener && voice.line?.say === opener.say && voice.mode === "playing" ? opener.say : null, sketch = c.now?.reply?.meta.sketch as Sketch | undefined, list = useMemo(() => (sketch ? drawSketch(sketch) : null), [sketch]);
  const shown = open || Boolean(saying) || human;
  return <aside className={`corner ${shown ? "open" : ""}`} aria-label="Your mentor">
    {shown && <div className="bubble stack">
      <FromCompany s={s} />
      {saying && !c.now && <p className="cap">{saying}</p>}
      {open && c.now && <><p className="you">{c.now.you}</p>{c.think ? (s.me.human ? <p className="soft small">Sent. A person from the company will answer you here.</p> : <Dots />) : c.now.reply ? <Heard text={c.now.reply.text} voice={voice} /> : <p className="soft small">Sent. A person from the company will answer you here.</p>}</>}
      {open && list && <div className="mini"><AutoDrawn list={list} label={c.now!.reply!.text} /></div>}
      {open && <Speak label="Ask your mentor" direct busy={!!busy} hint={s.me.human ? "A person from the company will answer" : "What are you stuck on?"} onListen={stop} onSend={t => c.send("mentor", t, { step, text: t })} />}
    </div>}
    <div className="row" style={{ gap: 8 }}>
      {voice.mode === "playing" && <button className="ico" onClick={voice.mute} aria-label={voice.quiet ? "Turn sound on" : "Turn sound off"}>{voice.quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>}
      <button className="tap" aria-expanded={open} onClick={() => { if (open) { c.clear(); setOpen(false); } else setOpen(true); }}><Pic voice={voice} thinking={c.think} size={38} /><span>{open ? "Close" : "Ask your mentor"}</span>{open ? <X aria-hidden /> : <Hand aria-hidden />}</button>
    </div>
  </aside>;
}
export const Dots = () => <span className="dots" role="status" aria-label="Thinking"><i /><i /><i /></span>;
