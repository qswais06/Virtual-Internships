"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mouthAt } from "@/components/workplace/Character";
import { spoken } from "@/lib/sprint/content";
import type { Line, Msg } from "@/lib/sprint/types";

export type Said = Line & { all?: string; part?: number };
export const reply = (m: Msg): Said[] => spoken(m.text).map((say, part) => ({ say, all: m.text, part, clip: `/api/sprint/voice?m=${m.id}&part=${part}`, secs: say.split(/\s+/).length / 2.5 + 0.8 }));

// Plays lines one after another. Without sound, a clip or permission, the words stay up just as long.
export function useVoice() {
  const [line, setLine] = useState<Said | null>(null), [mode, setMode] = useState<"idle" | "playing" | "paused" | "blocked">("idle");
  const [quiet, setQuiet] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem("lx-quiet") === "1");
  const audio = useRef<HTMLAudioElement | null>(null), timer = useRef(0), turn = useRef(0), muted = useRef(quiet), again = useRef<() => void>(() => {}), clip = useRef<string | undefined>(undefined);
  const hush = useCallback(() => { turn.current++; clearTimeout(timer.current); const a = audio.current; if (a) { a.onended = a.onerror = null; a.pause(); } }, []);
  const stop = useCallback(() => { hush(); setMode("idle"); }, [hush]);
  const play = useCallback((lines: Said[], end?: () => void) => {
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

// Records a spoken answer and gives back its text. It stops by itself when the student stops
// talking, so a conversation needs one press. The loudness is there for the ring around the button.
export function useMic(onText: (t: string) => void) {
  const [state, setState] = useState<"off" | "on" | "busy">("off"), [err, setErr] = useState(""), rec = useRef<MediaRecorder | null>(null), loud = useRef(0), alive = useRef(true), cb = useRef(onText);
  useEffect(() => { cb.current = onText; });
  const stop = useCallback(() => { if (rec.current?.state === "recording") rec.current.stop(); }, []);
  const start = useCallback(async () => {
    setErr("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { s.getTracks().forEach(t => t.stop()); return; }
      localStorage.setItem("lx-mic", "1");
      const type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4", r = new MediaRecorder(s, { mimeType: type }), bits: Blob[] = [], limit = setTimeout(stop, 120_000);
      const ctx = new AudioContext(), ear = ctx.createAnalyser(); ear.fftSize = 1024; ctx.createMediaStreamSource(s).connect(ear); void ctx.resume();
      const buf = new Float32Array(ear.fftSize), t0 = performance.now(); let heard = 0, lastLoud = t0, floor = 0.01, worked = false;
      // people pause to think: only a long silence after real speech ends the turn
      const listen = setInterval(() => {
        ear.getFloatTimeDomainData(buf); let sum = 0; for (const x of buf) sum += x * x;
        const v = Math.sqrt(sum / buf.length), now = performance.now(); if (v > 0) worked = true;
        loud.current = Math.min(1, v * 9); if (v < floor * 1.5) floor = floor * 0.95 + v * 0.05;
        if (v > Math.max(0.012, floor * 3)) { heard += 60; lastLoud = now; }
        if (worked && heard > 350 && now - lastLoud > 2200) stop();
        if (worked && heard < 200 && now - t0 > 15_000) stop();
      }, 60);
      rec.current = r;
      r.ondataavailable = e => bits.push(e.data);
      r.onstop = async () => {
        clearTimeout(limit); clearInterval(listen); loud.current = 0; void ctx.close(); s.getTracks().forEach(t => t.stop());
        if (!alive.current) return;
        if (worked && heard < 200) { setState("off"); setErr("I did not hear anything. Press the button and try again, or type."); return; }
        setState("busy");
        try {
          const v = await fetch("/api/sprint/voice", { method: "POST", headers: { "Content-Type": type }, body: new Blob(bits, { type }) }), j = await v.json();
          if (!alive.current) return;
          if (v.ok && j.text) cb.current(j.text); else setErr(j.error ?? "I did not hear anything. Try again.");
        } catch { setErr("You seem to be offline. Try again."); }
        setState("off");
      };
      r.start(); setState("on");
    } catch { setErr("The microphone is not allowed. You can type instead."); setState("off"); }
  }, [stop]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (rec.current?.state === "recording") rec.current.stop(); }; }, []);
  return { state, err, start, stop, loud };
}
