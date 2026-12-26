"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mouthAt } from "@/components/workplace/Character";
import { spoken } from "@/lib/sprint/content";
import type { Line, Msg, Told } from "@/lib/sprint/types";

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

// The mentor's lines for one step. The lines after a task arrive once the task is done.
export function useStory(step: string, done: boolean): { before?: Line[]; after?: Line[] } {
  const [all, setAll] = useState<Record<string, Told>>({}), key = `${step}|${done}`;
  useEffect(() => {
    let on = true, tries = 0;
    const load = async () => {
      try {
        const r = await fetch(`/api/sprint?story=${step}`, { cache: "no-store" }); if (!r.ok) throw new Error();
        const t = await r.json() as Told; if (!on) return;
        setAll(x => ({ ...x, [`${step}|${done}`]: t }));
        for (const l of done ? t.after : t.before) if (l.clip) void fetch(l.clip).catch(() => {});
      } catch { if (on && tries++ < 5) setTimeout(load, 1500); }
    };
    void load();
    return () => { on = false; };
  }, [step, done]);
  return { before: (all[key] ?? all[`${step}|${!done}`])?.before, after: all[`${step}|true`]?.after };
}

// Records a spoken answer and gives back its text.
export function useMic(onText: (t: string) => void) {
  const [state, setState] = useState<"off" | "on" | "busy">("off"), [err, setErr] = useState(""), rec = useRef<MediaRecorder | null>(null);
  const stop = useCallback(() => { if (rec.current?.state === "recording") rec.current.stop(); }, []);
  const start = async () => {
    setErr("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }), type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const r = new MediaRecorder(s, { mimeType: type }), bits: Blob[] = [], limit = setTimeout(stop, 120_000);
      rec.current = r;
      r.ondataavailable = e => bits.push(e.data);
      r.onstop = async () => {
        clearTimeout(limit); s.getTracks().forEach(t => t.stop()); setState("busy");
        try {
          const v = await fetch("/api/sprint/voice", { method: "POST", headers: { "Content-Type": type }, body: new Blob(bits, { type }) }), j = await v.json();
          if (v.ok && j.text) onText(j.text); else setErr(j.error ?? "I did not hear anything. Try again.");
        } catch { setErr("You seem to be offline. Try again."); }
        setState("off");
      };
      r.start(); setState("on");
    } catch { setErr("The microphone is not allowed. You can type instead."); setState("off"); }
  };
  useEffect(() => () => { const r = rec.current; if (r) { r.onstop = null; r.stream.getTracks().forEach(t => t.stop()); } }, []);
  return { state, err, start, stop };
}
