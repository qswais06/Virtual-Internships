import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin, student } from "@/lib/sprint/auth";
import { spoken } from "@/lib/sprint/content";
import { one } from "@/lib/sprint/db";
import { hear, speak } from "@/lib/sprint/voice";

export const maxDuration = 60;
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
// speaking and listening cost money: a steady but limited number for each student
const calls = new Map<string, number[]>();
function tooMany(key: string, most: number) {
  const now = Date.now(), recent = (calls.get(key) ?? []).filter(t => now - t < 60_000);
  calls.set(key, [...recent, now]);
  return recent.length >= most;
}

// Reads out one part of a reply the mentor or the owner already gave this student. It never reads other text.
export async function GET(req: NextRequest) {
  const p = await student(); if (!p) return no("Open your invite link to start.", 401);
  const id = Number(req.nextUrl.searchParams.get("m")), part = Number(req.nextUrl.searchParams.get("part"));
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(part)) return no("Not understood.", 400);
  const m = await one<{ body: string; role: string }>("select body, role from sprint.messages where id=$1 and person_id=$2 and role in ('mentor','client') and thread=role", [id, p.id]);
  const text = m && spoken(m.body)[part];
  if (!text) return no("Not found.", 404);
  if (tooMany(`speak ${p.id}`, 40)) return no("Wait a minute.", 429);
  const r = await speak(text, m.role === "client" ? "owner" : "mentor");
  return r ? new Response(new Uint8Array(r), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } }) : no("No voice right now.", 503);
}

// Turns a spoken answer into text. The recording is not stored here.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return no("Not allowed.", 403);
  const p = await student(); if (!p) return no("Open your invite link to start.", 401);
  const type = req.headers.get("content-type") ?? "";
  if (!/^audio\/(webm|mp4)/.test(type) || Number(req.headers.get("content-length") ?? 0) > 6_000_000) return no("That recording cannot be used.", 400);
  if (tooMany(`hear ${p.id}`, 10)) return no("That was a lot at once. Wait a minute.", 429);
  const sound = await req.arrayBuffer();
  if (sound.byteLength < 800 || sound.byteLength > 6_000_000) return no("I did not hear anything. Try again.", 400);
  const text = await hear(new Blob([sound], { type }));
  return text === null ? no("I cannot listen right now. Type your answer.", 503) : NextResponse.json({ text: text.slice(0, 3000) }, { headers: { "Cache-Control": "no-store" } });
}
