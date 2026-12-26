"use client";
import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import styles from "./workplace.module.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToMotionPreference(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
function prefersReducedMotion() {
  return typeof window === "undefined" || window.matchMedia(motionQuery).matches;
}
const staticServerAvatar = () => true;

// The manager and the mentor are nameless virtual characters. The older prototypes still
// use the founders' first names for the same two drawings.
export type CharacterName = "manager" | "mentor" | "Qais" | "Suhail";
const ROW: Record<CharacterName, number> = { manager: 0, Qais: 0, mentor: 1, Suhail: 1 };
// Sprite columns: resting, gesturing, thinking, resting with the mouth open. Talking swaps only
// the mouth, so the hands stay still while he speaks.
const COLUMNS = 4;
const at = (column: number, row: number) => `${(column * 100) / (COLUMNS - 1)}% ${row * 100}%`;

// Mouth envelopes: one character per 40 ms of a narration clip, "1" while the voice sounds.
export const MOUTH_FPS = 25;
export function mouthAt(envelope: string | undefined, seconds: number): boolean | null {
  if (!envelope) return null;
  return envelope[Math.floor(seconds * MOUTH_FPS)] === "1";
}

// Whether the voice is sounding right now, for any Character inside a player: true or false
// from the clip's envelope, or null when unknown, in which case the mouth keeps a talking rhythm.
export const VoiceLevel = createContext<(() => boolean | null) | null>(null);

export default function Character({ name, speaking = false, thinking = false, className, decorative = true }: { name: CharacterName; speaking?: boolean; thinking?: boolean; className?: string; decorative?: boolean }) {
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion, staticServerAvatar);
  const level = useContext(VoiceLevel);
  const mouth = useRef<HTMLDivElement>(null);
  const talking = speaking && !thinking && !reducedMotion;
  const row = ROW[name];

  useEffect(() => {
    const el = mouth.current;
    if (!talking || !el) return;
    // Without an envelope: syllables of 90 to 180 ms with short closes, and a breath every
    // few words, rather than a metronome.
    let raf = 0, open = false, until = 0, left = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const heard = level?.() ?? null;
      if (heard === null && now >= until) {
        if (open) {
          open = false;
          if (--left <= 0) { left = 4 + Math.floor(Math.random() * 6); until = now + 260 + Math.random() * 300; }
          else until = now + 60 + Math.random() * 90;
        } else { open = true; until = now + 90 + Math.random() * 90; }
      }
      el.style.opacity = (heard ?? open) ? "1" : "0";
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); el.style.opacity = "0"; };
  }, [talking, level]);

  return <div role={decorative ? undefined : "img"} aria-hidden={decorative ? true : undefined} aria-label={decorative ? undefined : `${name}, ${speaking ? "speaking" : thinking ? "thinking" : "listening"}`} className={cn(styles.character, className, talking && styles.speaking)}>
    <div className={styles.sprite} style={{ backgroundPosition: at(thinking ? 2 : 0, row) }} />
    <div ref={mouth} className={styles.sprite} style={{ backgroundPosition: at(3, row), opacity: 0 }} />
  </div>;
}
