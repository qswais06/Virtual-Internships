"use client";
import { useState, type ReactNode } from "react";
import { Hand, Mic, Pause, Play, RotateCcw, SkipBack, SkipForward, Square, Volume2, VolumeX } from "lucide-react";
import Character, { VoiceLevel } from "@/components/workplace/Character";
import type { StudentState } from "@/lib/sprint/types";
import { useMic, type Voice } from "./voice";

type Send = (kind: "explain" | "mentor", text: string) => Promise<boolean>;
type Props = { s: StudentState; voice: Voice; busy: string; answer?: boolean; send: Send; onBack?: () => void; onNext?: () => void; children?: ReactNode };

// The mentor stands under the stage, says one thing at a time, and listens when it is your turn.
export function Host({ s, voice, busy, answer, send, onBack, onNext, children }: Props) {
  const [asking, setAsking] = useState(false), { line, mode } = voice, thinking = busy === "explain" || (busy === "mentor" && !s.me.human);
  const seenKey = `lx-${s.me.id}-human`, [seen, setSeen] = useState(() => Number(localStorage.getItem(seenKey)) || 0);
  const human = s.messages.filter(m => m.thread === "mentor" && m.role === "human" && m.id > seen).at(-1);
  const box = asking ? "mentor" : answer ? "explain" : null;
  const parts = line?.all ? line.all.split(line.say) : null;
  return (
    <section className="host" aria-label="Your mentor" data-box={box ? "" : undefined}>
      <div className="pose"><VoiceLevel.Provider value={line?.mouth ? voice.level : null}><Character name="mentor" speaking={mode === "playing"} thinking={thinking} /></VoiceLevel.Provider></div>
      <div className="tell">
        {human && <div className="note row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><p className="grow"><b>{human.author}, from the company</b><br />{human.text}</p><button className="btn alt sm" onClick={() => { localStorage.setItem(seenKey, String(human.id)); setSeen(human.id); }}>Got it</button></div>}
        <p className="cap" aria-live="polite">{thinking ? "Let me think about that." : !line ? "" : parts && parts.length > 1 ? <><span className="dim">{parts[0]}</span>{line.say}<span className="dim">{parts.slice(1).join(line.say)}</span></> : line.say}</p>
        {box && <Speak key={box} kind={box} busy={!!busy} human={s.me.human} send={async (k, t) => { const ok = await send(k, t); if (ok) setAsking(false); return ok; }} onListen={voice.pause} onClose={asking ? () => setAsking(false) : undefined} />}
        <div className="row ctl">
          {onBack && <button className="ico" onClick={onBack} aria-label="Back"><SkipBack aria-hidden /></button>}
          {mode === "blocked" ? <button className="btn sm" onClick={voice.resume}><Play aria-hidden /> Hear your mentor</button>
            : mode === "playing" ? <button className="ico main" onClick={voice.pause} aria-label="Pause"><Pause aria-hidden /></button>
            : line && <button className="ico main" onClick={voice.resume} aria-label={mode === "paused" ? "Play" : "Say it again"}>{mode === "paused" ? <Play aria-hidden /> : <RotateCcw aria-hidden />}</button>}
          {onNext && <button className="ico" onClick={onNext} aria-label="Skip ahead"><SkipForward aria-hidden /></button>}
          <button className="ico" onClick={voice.mute} aria-label={voice.quiet ? "Turn sound on" : "Turn sound off"}>{voice.quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>
          {!asking && <button className="btn alt sm" disabled={!!busy} onClick={() => { voice.pause(); setAsking(true); }}><Hand aria-hidden /> Ask a question</button>}
          <span className="grow" />{children}
        </div>
      </div>
    </section>
  );
}
function Speak({ kind, busy, human, send, onListen, onClose }: { kind: "explain" | "mentor"; busy: boolean; human: boolean; send: Send; onListen: () => void; onClose?: () => void }) {
  const [t, setT] = useState(""), mic = useMic(x => setT(v => (v ? `${v} ${x}` : x))), label = kind === "explain" ? "Your answer" : "Your question";
  return <form className="speak" onSubmit={async e => { e.preventDefault(); if (t.trim() && await send(kind, t)) setT(""); }}>
    <button type="button" className={`mic ${mic.state}`} disabled={mic.state === "busy" || busy} onClick={() => { if (mic.state === "on") mic.stop(); else { onListen(); void mic.start(); } }} aria-label={mic.state === "on" ? "Stop recording" : "Answer by speaking"}>{mic.state === "on" ? <Square aria-hidden /> : <Mic aria-hidden />}</button>
    <textarea className="field" rows={3} aria-label={label} value={t} onChange={e => setT(e.target.value)} placeholder={mic.state === "on" ? "I am listening. Press the button again when you are done." : mic.state === "busy" ? "Writing down what you said" : human && kind === "mentor" ? "A person from the company will answer you here" : "Speak or type"} />
    <div className="stack" style={{ gap: 8 }}><button className="btn sm" disabled={!t.trim() || busy || mic.state !== "off"}>{kind === "explain" ? "Send my answer" : "Ask"}</button>{onClose && <button type="button" className="btn alt sm" onClick={onClose}>Never mind</button>}</div>
    {mic.err && <p className="err" role="alert">{mic.err}</p>}
  </form>;
}
