import { NextResponse, type NextRequest } from "next/server";
import { adminAct, adminPerson, adminState, adminTeam } from "@/lib/sprint/admin";
import { isAdmin, sameOrigin, signInAdmin } from "@/lib/sprint/auth";
import { Say } from "@/lib/sprint/student";

export const maxDuration = 120;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f-]{36}$/;
const fail = (e: unknown) => { if (e instanceof Say) return json({ error: e.message }, 400); console.error("admin:", e); return json({ error: "Something went wrong. Try again." }, 500); };

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return json({ error: "Sign in first." }, 401);
  const person = req.nextUrl.searchParams.get("person"), team = req.nextUrl.searchParams.get("team");
  if ((person && !UUID.test(person)) || (team && !UUID.test(team))) return json({ error: "Not found." }, 404);
  try { return json(person ? await adminPerson(person) : team ? await adminTeam(team) : await adminState()); } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ error: "Not allowed." }, 403);
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.type !== "string") return json({ error: "Not understood." }, 400);
  if (body.type === "signin") { const error = await signInAdmin(String(body.password ?? "")); return error ? json({ error }, 401) : json({ ok: true }); }
  if (!(await isAdmin())) return json({ error: "Sign in first." }, 401);
  if ((body.person && !UUID.test(String(body.person))) || (body.team && !UUID.test(String(body.team)))) return json({ error: "Not found." }, 404);
  try { return json({ result: await adminAct(body.type, body) }); } catch (e) { return fail(e); }
}
