import type { NextRequest } from "next/server";
import { student } from "@/lib/sprint/auth";
import { one } from "@/lib/sprint/db";
import { pieces } from "@/lib/sprint/pieces";
import { OPENING } from "@/lib/sprint/story";
import { heard, speak, speaks, wake } from "@/lib/sprint/speech";

export const maxDuration = 60;
// One piece of something the mentor or the owner has just said to this student, out loud.
export async function GET(req: NextRequest) {
  const p = await student(), at = req.nextUrl.searchParams, id = Number(at.get("m")), n = Number(at.get("n") ?? 0);
  if (!p || !speaks()) return new Response("Not found.", { status: 404 });
  if (at.has("wake")) { void wake().then(() => (p.day >= 2 ? speak(pieces(OPENING)[0], "owner") : null)).catch(e => console.error("local voice:", e)); return new Response(null, { status: 204 }); }
  // the first sentences of a reply that is still being written
  const live = at.get("live") ?? "", who = at.get("who") === "owner" ? "owner" : "mentor";
  if (/^[\w-]{8,40}$/.test(live)) {
    const said = await heard(`${p.id} ${live}`, n, req.signal), sound = said ? await speak(said, who, n === 0).catch(() => null) : null;
    return said && sound ? new Response(new Uint8Array(sound), { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store", "X-Said": encodeURIComponent(said) } }) : new Response(null, { status: 204 });
  }
  const m = Number.isSafeInteger(id) ? await one<{ body: string; role: string }>("select body, role from sprint.messages where id=$1 and person_id=$2 and ((thread='mentor' and role='mentor') or (thread='client' and role='client'))", [id, p.id]) : null, text = m && pieces(m.body)[n];
  if (!text) return new Response("Not found.", { status: 404 });
  try { return new Response(new Uint8Array(await speak(text, m.role === "client" ? "owner" : "mentor", n === 0)), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" } }); }
  catch (e) { console.error("local voice:", e); return new Response("No voice.", { status: 503 }); }
}
