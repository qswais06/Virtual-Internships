import { NextResponse, type NextRequest } from "next/server";
import { byToken, sameOrigin, signInStudent, student } from "@/lib/sprint/auth";
import { log, q } from "@/lib/sprint/db";
import { Say, studentAct, studentState } from "@/lib/sprint/student";
import { chapter, extras } from "@/lib/sprint/voice";

export const maxDuration = 120;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const p = await student(), id = req.nextUrl.searchParams.get("chapter");
  if (p && id !== null) { const c = id === "extras" ? extras() : chapter(id); return c ? json(c) : json({ error: "Not found." }, 404); }
  return p ? json(await studentState(p)) : json({ error: "Open your invite link to start." }, 401);
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ error: "Not allowed." }, 403);
  const body = await req.json().catch(() => null) as { type?: string } | null;
  if (!body || typeof body.type !== "string") return json({ error: "Not understood." }, 400);
  try {
    if (body.type === "join") {
      const p = await byToken(String((body as { token?: unknown }).token ?? ""));
      if (!p) return json({ error: "This invite link is not valid. Ask for a new one." }, 404);
      if (!p.consent_at) { await q("update sprint.people set consent_at=now() where id=$1", [p.id]); await log(p.id, "join"); }
      await signInStudent(String((body as { token?: unknown }).token));
      return json({ ok: true });
    }
    const p = await student();
    if (!p) return json({ error: "Open your invite link to start." }, 401);
    const result = await studentAct(p, body.type, body as Record<string, unknown>);
    return json({ result, state: await studentState((await student())!) });
  } catch (e) {
    if (e instanceof Say) return json({ error: e.message }, 400);
    console.error("sprint:", e);
    return json({ error: "Something went wrong. Your work is saved, try again." }, 500);
  }
}
