import type { NextRequest } from "next/server";
import { student } from "@/lib/sprint/auth";
import { callOf, follow, type LiveEvent } from "@/lib/sprint/live";
import { liveEnd, liveTurn } from "@/lib/sprint/student";

export const maxDuration = 800;
// The words of one live call, as they are said. Only the person on the call can listen in.
export async function GET(req: NextRequest) {
  const p = await student(), call = p && await callOf(req.nextUrl.searchParams.get("call") ?? "", p.id);
  if (!call || call.secs !== null) return new Response("Not found.", { status: 404 });
  const enc = new TextEncoder(), gone = new AbortController(), leave = () => gone.abort(); req.signal.addEventListener("abort", leave, { once: true });
  let beat: ReturnType<typeof setInterval>;
  return new Response(new ReadableStream({
    start(out) {
      const send = (t: string) => { try { out.enqueue(enc.encode(t)); } catch { /* the page is gone */ } };
      beat = setInterval(() => send(": still here\n\n"), 15_000); send(": hello\n\n");
      follow(call, (e: LiveEvent) => { send(`data: ${JSON.stringify(e)}\n\n`); if (e.k === "end") { clearInterval(beat); try { out.close(); } catch { /* closed already */ } } }, gone.signal, id => liveTurn(call, id), () => liveEnd(call));
    },
    cancel() { clearInterval(beat); leave(); },
  }), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}
