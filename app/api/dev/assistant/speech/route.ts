import { NextRequest, NextResponse } from "next/server";

// Voice for the help agent, local preview only. GET ?op=speak&speaker=&t= streams an MP3 of the
// reply in the character's voice, so an audio element starts playing within about a second (POST
// with { text, speaker } returns the same, whole). POST ?op=listen with an audio body returns what
// the intern said. Both use OpenAI (the same voices as the walkthrough narration).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const MAX_AUDIO = 4_000_000;
const VOICE = { manager: "cedar", mentor: "ash" } as const;
const SOFT = "Speak softly and warmly, at a relaxed, unhurried pace, with small natural pauses between sentences and gentle, varied intonation, the way people talk when they sit next to someone. Keep the volume low and friendly; never sound like an announcer, a presenter or a robot. Say file and function names the way an engineer says them aloud (format.js as \"format dot J S\").";
const MANNER = {
  manager: `You are a kind, practical program lead talking to an intern at their desk. A slight smile in the voice. ${SOFT}`,
  mentor: `You are a friendly senior colleague in his late twenties helping an intern who is stuck, thinking it through with them. Calm and encouraging. ${SOFT}`,
} as const;
const attempts: number[] = [];
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Waits this long for OpenAI to start answering, then gives up: a stuck connection once held the
// voice back for minutes. The audio itself may keep streaming after that.
const START_TIMEOUT = 8_000;
async function upstream(url: string, init: RequestInit): Promise<Response | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), START_TIMEOUT);
  try { return await fetch(url, { ...init, signal: stop.signal }); }
  catch { return null; }
  finally { clearTimeout(timer); }
}

function speech(key: string, text: string, speaker: "manager" | "mentor") {
  return upstream("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: VOICE[speaker], input: text, instructions: MANNER[speaker], response_format: "mp3" }),
  });
}

function limited() {
  const now = Date.now();
  while (attempts.length && now - attempts[0] > 15 * 60_000) attempts.shift();
  if (attempts.length >= 400) return true;
  attempts.push(now);
  return false;
}

// Audio elements fetch with GET and no Origin header; they still say where they come from.
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") return json({ error: "Not found." }, 404);
  const url = new URL(request.url);
  if (!LOCAL_HOSTS.has(url.hostname) || request.headers.get("host") !== url.host) return json({ error: "Local preview only." }, 403);
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return json({ error: "A same origin request is required." }, 403);
  if (url.searchParams.get("op") !== "speak") return json({ error: "Unknown operation." }, 400);
  const key = process.env.OPENAI_API_KEY;
  if (!key) return json({ error: "Voice is not configured." }, 503);
  if (limited()) return json({ error: "Too many voice requests. Try again shortly." }, 429);
  const text = (url.searchParams.get("t") ?? "").trim().slice(0, 1200);
  if (!text) return json({ error: "Nothing to say." }, 400);
  const res = await speech(key, text, url.searchParams.get("speaker") === "manager" ? "manager" : "mentor");
  if (!res?.ok || !res.body) return json({ error: "Voice is unavailable right now." }, 502);
  // OpenAI sends the audio as it is made; pass it straight through.
  return new NextResponse(res.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
}

function guard(request: NextRequest) {
  if (process.env.NODE_ENV === "production") return json({ error: "Not found." }, 404);
  const url = new URL(request.url), origin = request.headers.get("origin");
  if (!LOCAL_HOSTS.has(url.hostname) || request.headers.get("host") !== url.host) return json({ error: "Local preview only." }, 403);
  if (!origin || origin !== url.origin) return json({ error: "A same origin request is required." }, 403);
  return null;
}

export async function POST(request: NextRequest) {
  const blocked = guard(request);
  if (blocked) return blocked;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return json({ error: "Voice is not configured." }, 503);
  if (limited()) return json({ error: "Too many voice requests. Try again shortly." }, 429);
  const op = new URL(request.url).searchParams.get("op");

  if (op === "speak") {
    let body: Record<string, unknown>;
    try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ error: "Invalid JSON." }, 400); }
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 1200) : "";
    const speaker = body.speaker === "manager" ? "manager" : "mentor";
    if (!text) return json({ error: "Nothing to say." }, 400);
    const res = await speech(key, text, speaker);
    if (!res?.ok) return json({ error: "Voice is unavailable right now." }, 502);
    return new NextResponse(await res.arrayBuffer(), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  }

  if (op === "listen") {
    const type = request.headers.get("content-type") ?? "";
    if (!type.startsWith("audio/")) return json({ error: "Send audio." }, 415);
    const audio = await request.arrayBuffer();
    if (!audio.byteLength) return json({ text: "" });
    if (audio.byteLength > MAX_AUDIO) return json({ error: "That recording is too long." }, 413);
    const base = type.split(";")[0].trim();
    const ext = base.includes("mp4") || base.includes("m4a") ? "m4a" : base.includes("mpeg") || base.includes("mp3") ? "mp3" : base.includes("ogg") ? "ogg" : base.includes("wav") ? "wav" : "webm";
    const form = new FormData();
    form.append("file", new Blob([audio], { type: base }), `speech.${ext}`);
    form.append("model", "gpt-4o-mini-transcribe");
    form.append("prompt", "An intern talking to their virtual mentor or manager during an internship. They may start with \"Hello mentor\" or \"Hey manager\". English, sometimes Arabic.");
    const res = await upstream("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
    if (!res?.ok) {
      console.warn(`assistant listen: transcription failed with ${res?.status ?? "no answer in time"}`);
      return json({ error: "Could not hear that. Try again." }, 502);
    }
    const out = (await res.json()) as { text?: string };
    return json({ text: (out.text ?? "").trim().slice(0, 1500) });
  }

  return json({ error: "Unknown operation." }, 400);
}
