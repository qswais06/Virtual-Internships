import "server-only";
import { createHash } from "node:crypto";
import { STORY } from "./narration";
import type { Line, Told } from "./types";
import clips from "./voice.json";

// The mentor's voice. The story is recorded ahead of time (npm run voice) into public/voice,
// under names that cannot be guessed. Replies are spoken as they are written.
const VOICE = process.env.MENTOR_VOICE || "ash";
const STYLE = "Voice: a friendly senior software engineer in his late twenties, telling a story to a new intern who sits beside him. Tone: relaxed, warm, precise, a little playful. Pacing: conversational and clear for someone still learning English, with small natural pauses. Pronounce Rasif as ra SEEF and Amman as am MAN.";
export const clipId = (text: string) => createHash("sha256").update([VOICE, STYLE, text].join("|")).digest("hex").slice(0, 24);

export function line(text: string): Line {
  const id = clipId(text), c = (clips as Record<string, { secs: number; mouth?: string }>)[id];
  return c ? { say: text, clip: `/voice/${id}.mp3`, ...c } : { say: text, secs: text.split(/\s+/).length / 2.5 + 0.8 };
}
export function told(step: string, done: { right?: boolean } | null): Told | null {
  if (!Object.hasOwn(STORY, step)) return null;
  const s = STORY[step], out = (l: (typeof s.before)[number]) => ({ ...line(l.say), frame: l.frame });
  return { before: s.before.map(out), after: done ? (s.after ?? []).filter(l => !l.if || (l.if === "right") === Boolean(done.right)).map(out) : [] };
}

export const voiceOn = () => Boolean(process.env.OPENAI_API_KEY);
async function openai(path: string, init: RequestInit): Promise<Response | null> {
  if (!voiceOn()) return null;
  try {
    const r = await fetch(`https://api.openai.com/v1/audio/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, signal: AbortSignal.timeout(45_000) });
    if (r.ok) return r;
    console.error("sprint voice failed:", r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error("sprint voice failed:", e instanceof Error ? e.message : e); }
  return null;
}
export const speak = (text: string) => openai("speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: VOICE, input: text, instructions: STYLE, response_format: "mp3" }) });
export async function hear(sound: Blob): Promise<string | null> {
  const f = new FormData(); f.set("model", "gpt-4o-mini-transcribe"); f.set("file", sound, sound.type.includes("mp4") ? "answer.mp4" : "answer.webm");
  const r = await openai("transcriptions", { method: "POST", body: f });
  return r ? String(((await r.json()) as { text?: string }).text ?? "").trim() : null;
}
