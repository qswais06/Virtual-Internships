"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Hand, Mic, MicOff, Square, Volume2, VolumeX, X } from "lucide-react";
import Character, { VoiceLevel, type CharacterName } from "@/components/workplace/Character";
import type { Beat, Chapter, Line, Sketch, StudentState, Trial } from "@/lib/sprint/types";
import { AutoDrawn, drawSketch } from "./pen";
import type { Player } from "./player";
import { lastTurns, useTalk, type About, type Talk } from "./talk";
import { useDictation, useVoice, type Voice } from "./voice";

export type Result = { say?: Line; id?: number; trial?: Trial; sketch?: Sketch; right?: boolean; help?: { text?: string; ask?: string }; points?: string[] };
export type Act = (type: string, input?: object) => Promise<{ result?: Result; state: StudentState } | null>;
export type Extras = { day2: Beat[]; openers: Record<string, Line> };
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

// A moving face, small enough to sit in a margin.
export const Pic = ({ who = "mentor", voice, thinking, size = 64, on, level }: { who?: CharacterName; voice?: Voice; thinking?: boolean; size?: number; on?: boolean; level?: () => boolean | null }) => (
  <div className="pic" style={{ width: size, height: size }}><VoiceLevel.Provider value={level ?? (voice?.line?.mouth ? voice.level : null)}><Character name={who} speaking={on ?? voice?.mode === "playing"} thinking={thinking} /></VoiceLevel.Provider></div>
);
// A lesson line, word by word with the recording.
export function Karaoke({ beat, player, index }: { beat: Beat; player: Player; index: number }) {
  const box = useRef<HTMLParagraphElement>(null), words = beat.say.split(/\s+/);
  useEffect(() => player.subscribe((b, t) => { const w = box.current?.children; if (!w) return; for (let i = 0; i < w.length; i++) w[i].className = b > index || (b === index && t >= beat.words[i] - 0.05) ? "" : "dim"; }), [beat, player, index]);
  return <p className="cap" ref={box}>{words.map((w, i) => <span key={i} className="dim">{w}{i < words.length - 1 ? " " : ""}</span>)}</p>;
}

// A text box you can also dictate into. What you say shows up as text first, you send it yourself.
// fill: words somebody put in the box for them, which they can still change
export type Fill = { n: number; text: string };
export function Speak({ label, onSend, busy, rows = 2, hint, fill, children }: { fill?: Fill; label: string; onSend: (t: string) => Promise<unknown>; busy: boolean; rows?: number; hint?: string; children?: ReactNode }) {
  const [t, setT] = useState(fill?.text ?? ""), before = useRef(""), [had, setHad] = useState(fill?.n), box = useRef<HTMLTextAreaElement>(null);
  if (fill && fill.n !== had) { setHad(fill.n); setT(fill.text); }
  useEffect(() => { if (fill) box.current?.focus(); }, [fill]);
  const ear = useDictation(x => setT(`${before.current}${before.current && x ? " " : ""}${x}`));
  const send = async () => { const x = t.trim(); if (!x || busy) return; ear.stop(); setT(""); if (!(await onSend(x))) setT(x); };
  return <form className="speak" onSubmit={e => { e.preventDefault(); void send(); }}>
    {ear.can && <button type="button" className={`mic small3 ${ear.on ? "on" : ""}`} disabled={busy} onClick={() => { if (ear.on) ear.stop(); else { before.current = t; ear.start(); } }} aria-label={ear.on ? "Stop writing down what I say" : "Say it instead of typing"}>{ear.on ? <Square aria-hidden /> : <Mic aria-hidden />}</button>}
    <div className="box"><textarea ref={box} className="field" rows={rows} aria-label={label} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder={ear.on ? "Go on, I am writing it down" : hint ?? "Talk or type"} />
      <button className="go" disabled={!t.trim() || busy} aria-label="Send"><ArrowUp aria-hidden /></button></div>
    {ear.err && <p className="err small" role="alert">{ear.err}</p>}{children}
  </form>;
}

// The controls of a live conversation: one button to talk, a line to type in, and what is going on.
export function TalkBar({ talk, about, name = "your mentor", hint, start = "Talk", fill, children }: { fill?: Fill; talk: Talk; about: About; name?: string; hint?: string; start?: string; children?: ReactNode }) {
  const [t, setT] = useState(fill?.text ?? ""), ring = useRef<HTMLButtonElement>(null), on = talk.state === "on", { loud, fresh } = talk, [had, setHad] = useState(fill?.n), box = useRef<HTMLTextAreaElement>(null);
  if (fill && fill.n !== had) { setHad(fill.n); setT(fill.text); }
  useEffect(() => { if (fill) box.current?.focus(); }, [fill]);
  useEffect(() => { if (on) fresh({ step: about.step, code: about.code }); }, [on, fresh, about.step, about.code]);
  useEffect(() => { if (!on) return; let raf = 0; const tick = () => { ring.current?.style.setProperty("--loud", String(loud())); raf = requestAnimationFrame(tick); }; tick(); return () => { cancelAnimationFrame(raf); }; }, [on, loud]);
  const send = async () => { const x = t.trim(); if (!x) return; setT(""); if (!(await talk.say(x, about))) setT(x); };
  const status = talk.state === "joining" ? "Connecting" : !on ? "" : talk.talking ? talk.local ? "Press the microphone to cut in" : "You can interrupt at any time" : talk.mic === "none" ? "No microphone, so type. You will hear the answer." : talk.mic === "off" ? "Your microphone is off" : talk.think ? "Thinking" : "Listening. Take your time.";
  if (!talk.live) return <div className="talkbar"><Speak label={`Write to ${name}`} rows={1} fill={fill} busy={talk.think} hint={hint ?? "Talk or type"} onSend={x => talk.say(x, about)} />{children && <div className="row talkrow"><span className="grow" />{children}</div>}{talk.err && <p className="err small" role="alert">{talk.err}</p>}</div>;
  return <div className="talkbar">
    <form className="speak" onSubmit={e => { e.preventDefault(); void send(); }}>
      {talk.live && <button ref={ring} type="button" className={`mic ${on && talk.mic === "on" ? "live" : on ? "off" : ""}`} disabled={talk.state === "joining" || on && talk.mic === "none" && !talk.local} onClick={() => { if (on) talk.mute(); else void talk.start(about); }} aria-label={!on ? `${start} with ${name}` : talk.mic === "on" ? "Turn my microphone off" : "Turn my microphone on"}>{on && talk.mic !== "on" ? <MicOff aria-hidden /> : <Mic aria-hidden />}</button>}
      <div className="box"><textarea ref={box} className="field" rows={1} aria-label={`Write to ${name}`} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder={hint ?? (on ? "Or type it" : talk.live ? "Press the microphone, or type" : "Type here")} /><button className="go" disabled={!t.trim()} aria-label="Send"><ArrowUp aria-hidden /></button></div>
    </form>
    {(status || children) && <div className="row talkrow"><span className="soft small grow" role="status">{status}</span>{children}</div>}
    {talk.err && <p className="err small" role="alert">{talk.err}</p>}
  </div>;
}
// The last thing each side said.
export function Words({ talk, human }: { talk: Talk; human?: boolean }) {
  const l = lastTurns(talk.turns);
  return <>{l.map(t => t.who === "you" ? <p key={t.id} className="you">{t.text}</p> : <p key={t.id} className={`cap ${l.at(-1) === t ? "" : "past"}`}>{t.text}</p>)}{talk.think && <Dots />}{talk.waiting && human && <p className="soft small">Sent. A person from the company will answer you here.</p>}</>;
}
export function SketchView({ sketch, label, still }: { sketch: Sketch; label: string; still?: boolean }) { const d = useMemo(() => drawSketch(sketch), [sketch]); return <div className="mini"><AutoDrawn list={d.list} h={d.h} label={label} still={still} /></div>; }

export function FromCompany({ s }: { s: StudentState }) {
  const key = `lx-${s.me.id}-human`, [seen, setSeen] = useState(() => Number(localStorage.getItem(key)) || 0), m = s.messages.filter(x => x.thread === "mentor" && x.role === "human" && x.id > seen).at(-1);
  return m ? <div className="note stack" style={{ gap: 6 }}><p><b>{m.author}, from the company</b><br />{m.text}</p><div><button className="btn alt sm" onClick={() => { localStorage.setItem(key, String(m.id)); setSeen(m.id); }}>Got it</button></div></div> : null;
}

// Days 2 and 3: the mentor stays out of the way, one press away in the corner.
export function Corner({ s, act, step, opener, code }: Pick<Props, "s" | "act"> & { step: string; opener?: Line; code?: string }) {
  const [open, setOpen] = useState(false), voice = useVoice(), talk = useTalk(s, act, "mentor"), { play, stop } = voice;
  const human = s.messages.some(m => m.thread === "mentor" && m.role === "human" && m.id > (typeof localStorage === "undefined" ? 0 : Number(localStorage.getItem(`lx-${s.me.id}-human`)) || 0));
  useEffect(() => { if (opener) play([opener]); return stop; }, [opener, play, stop]);
  const saying = opener && voice.line?.say === opener.say && voice.mode === "playing" ? opener.say : null, shown = open || Boolean(saying) || human, busy = talk.state !== "off";
  return <aside className={`corner ${shown ? "open" : ""}`} aria-label="Your mentor">
    {shown && <div className="bubble stack">
      <FromCompany s={s} />
      {saying && !talk.turns.length && <p className="cap">{saying}</p>}
      {open && <>{talk.turns.length ? <Words talk={talk} human={s.me.human} /> : !busy && <p className="soft small">{s.me.human ? "A person from the company will answer you here." : "Stuck, or not sure if you are on the right track? Talk it through."}</p>}
        {talk.sketch && <SketchView sketch={talk.sketch} label={lastTurns(talk.turns, 1)[0]?.text ?? "A drawing by your mentor"} />}
        <TalkBar talk={talk} about={{ step, code }}>{busy && <button className="btn alt sm" onClick={talk.close}>End</button>}</TalkBar></>}
    </div>}
    <div className="row" style={{ gap: 8 }}>
      {voice.mode === "playing" && <button className="ico" onClick={voice.mute} aria-label={voice.quiet ? "Turn sound on" : "Turn sound off"}>{voice.quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>}
      <button className="tap" aria-expanded={open} onClick={() => { stop(); if (open) talk.wipe(); setOpen(!open); }}><Pic on={talk.talking || voice.mode === "playing"} thinking={talk.think} level={() => (talk.talking ? talk.mouth() : voice.line?.mouth ? voice.level() : null)} size={38} /><span>{open ? "Close" : "Ask your mentor"}</span>{open ? <X aria-hidden /> : <Hand aria-hidden />}</button>
    </div>
  </aside>;
}
export const Dots = () => <span className="dots" role="status" aria-label="Thinking"><i /><i /><i /></span>;
