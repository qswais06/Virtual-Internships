"use client";
import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import a from "../../internship/app.module.css";

const BARS = [6, 10, 14, 9, 16, 12, 7, 13, 17, 11, 8, 15, 12, 6, 10, 16, 13, 9, 14, 7, 11, 15, 9, 12, 6, 10, 13, 8];

// A voice note. If the clip has not been generated, the player hides and the text stands alone.
export default function VoiceNote({ src, label, onPlay }: { src: string; label: string; onPlay?: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  return (
    <div className={a.voice}>
      <button aria-label={playing ? "Pause voice note" : label} onClick={() => {
        const el = audio.current; if (!el) return;
        if (el.paused) { void el.play(); onPlay?.(); } else el.pause();
      }}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
      <span className={a.voiceBars} aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: h }} data-on={duration > 0 && i / BARS.length < progress / duration} />)}</span>
      <span>{duration ? fmt(playing || progress ? progress : duration) : "Voice note"}</span>
      <audio ref={audio} src={src} preload="metadata"
        onLoadedMetadata={e => setDuration(e.currentTarget.duration)} onTimeUpdate={e => setProgress(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setProgress(0); }} onError={() => setFailed(true)} />
    </div>
  );
}
