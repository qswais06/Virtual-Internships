"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mouthAt } from "@/components/workplace/Character";
import type { Line } from "@/lib/sprint/types";

// Plays recorded lines one after another. Without sound, a clip or permission, the words stay up just as long.
export function useVoice() {
  const [line, setLine] = useState<Line | null>(null), [mode, setMode] = useState<"idle" | "playing" | "paused" | "blocked">("idle");
  const [quiet, setQuiet] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem("lx-quiet") === "1");
  const audio = useRef<HTMLAudioElement | null>(null), timer = useRef(0), turn = useRef(0), muted = useRef(quiet), again = useRef<() => void>(() => {}), clip = useRef<string | undefined>(undefined);
  const hush = useCallback(() => { turn.current++; clearTimeout(timer.current); const a = audio.current; if (a) { a.onended = a.onerror = null; a.pause(); } }, []);
  const stop = useCallback(() => { hush(); setMode("idle"); }, [hush]);
  const play = useCallback((lines: Line[], end?: () => void) => {
    hush();
    const mine = turn.current, live = () => mine === turn.current;
    if (!muted.current) for (const l of lines.slice(1)) if (l.clip) void fetch(l.clip).catch(() => {});
    const go = (n: number) => {
      if (!live()) return;
      const l = lines[n];
      if (!l) { setMode("idle"); end?.(); return; }
      const next = () => { if (live()) { clearTimeout(timer.current); timer.current = window.setTimeout(() => go(n + 1), 450); } };
      const wait = () => { clip.current = undefined; clearTimeout(timer.current); timer.current = window.setTimeout(next, l.secs * 1000); };
      again.current = () => go(n); clip.current = l.mouth;
      setLine(l); setMode("playing");
      if (!l.clip || muted.current) { wait(); return; }
      const a = (audio.current ??= new Audio());
      a.onended = next; a.onerror = () => { if (live()) wait(); };
      a.src = l.clip;
      a.play().catch((e: Error) => { if (live() && e.name === "NotAllowedError") setMode("blocked"); });
    };
    go(0);
  }, [hush]);
  const pause = useCallback(() => { clearTimeout(timer.current); audio.current?.pause(); setMode("paused"); }, []);
  const resume = useCallback(() => {
    const a = audio.current;
    if (a?.src && !a.ended && a.currentTime > 0 && !muted.current) { setMode("playing"); void a.play().catch(() => setMode("blocked")); } else again.current();
  }, []);
  const mute = useCallback(() => {
    muted.current = !muted.current; setQuiet(muted.current); localStorage.setItem("lx-quiet", muted.current ? "1" : "0");
    if (mode === "playing") { audio.current?.pause(); again.current(); }
  }, [mode]);
  const level = useCallback(() => mouthAt(clip.current, audio.current?.currentTime ?? 0), []);
  useEffect(() => hush, [hush]);
  return useMemo(() => ({ line, mode, quiet, play, stop, pause, resume, mute, level }), [line, mode, quiet, play, stop, pause, resume, mute, level]);
}
export type Voice = ReturnType<typeof useVoice>;

// Dictation for the text boxes, done by the browser itself where it can. What it hears goes into
// the box, so the student reads it before it is sent.
type Ear = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
export function useDictation(onText: (t: string) => void) {
  const [on, setOn] = useState(false), [err, setErr] = useState(""), ear = useRef<Ear | null>(null), cb = useRef(onText);
  const [can] = useState(() => typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window));
  useEffect(() => { cb.current = onText; });
  const stop = useCallback(() => ear.current?.stop(), []);
  const start = useCallback(() => {
    const w = window as unknown as Record<string, new () => Ear>, e = new (w.SpeechRecognition ?? w.webkitSpeechRecognition)();
    e.lang = "en-US"; e.continuous = true; e.interimResults = true; setErr("");
    e.onresult = r => cb.current(Array.from(r.results, x => x[0].transcript.trim()).join(" "));
    e.onerror = x => { if (x.error !== "no-speech" && x.error !== "aborted") setErr("The microphone does not work here. You can type instead."); };
    e.onend = () => { ear.current = null; setOn(false); };
    ear.current = e; e.start(); setOn(true);
  }, []);
  useEffect(() => () => { const e = ear.current; if (e) { e.onresult = e.onend = null; e.stop(); } }, []);
  return { can, on, err, start, stop };
}
