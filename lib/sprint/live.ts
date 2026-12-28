import "server-only";
import { one, q } from "./db";
import { VOICES } from "./voices";
import type { Sketch, SketchRow } from "./types";

// Live talk. The voice service carries the sound and does the turn taking. What the mentor or the
// owner knows is written here for every call, and every sentence comes back to this server as it
// is said, so the words land in the same place as everything typed.
// When the service refuses a new call (no credit left, too many at once, or it is down), everything
// goes on in writing and live talk is tried again ten minutes later.
let downUntil = 0;
export const liveOn = () => Boolean(process.env.RETELL_API_KEY && process.env.RETELL_AGENT_ID) && Date.now() > downUntil;
const headers = () => ({ Authorization: `Bearer ${process.env.RETELL_API_KEY}`, "Content-Type": "application/json" });
async function api<T>(path: string, method: string, body: object): Promise<T | null> {
  try {
    const r = await fetch(`https://api.retellai.com/${path}`, { method, headers: headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
    if (r.ok) return (await r.json().catch(() => ({}))) as T;
    console.error("sprint live failed:", path.split("/").slice(0, 2).join("/"), r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error("sprint live failed:", e instanceof Error ? e.message : e); }
  return null;
}

const ROW = "2 to 4 things in order, with what moves between them. At most three words each. Write it as: Buyer A: reads > Database: says 1 left > Buyer A";
export const DRAW = {
  type: "extract_dynamic_variable", name: "draw", description: "Draw a small picture on the board while you talk. Use it when the student has something important wrong, or when an idea is hard to follow in words. At most once every few turns. Go on talking right after it, and mention what is on the board.",
  variables: [
    { type: "string", name: "wrong", description: `Only when they have something wrong: the situation the way they described it. ${ROW}` },
    { type: "string", name: "right", description: `What really happens. ${ROW}` },
    { type: "string", name: "note", description: "The one thing to see in the picture, at most six words." },
  ],
};
export const FINISH = { type: "end_call", name: "finish", description: "Finish the talk and let the student go on with the page. Use it once they have understood and have no question left, or when they say they want to go on. Say one short closing sentence first." };

// "Buyer A: reads > Database: says 1 left > Buyer A" becomes boxes with arrows between them.
export function row(text: unknown, title: string, mark: SketchRow["mark"], note = ""): SketchRow | null {
  const bits = String(text ?? "").split(/\s*(?:>|→)\s*/).map(x => x.trim()).filter(Boolean).slice(0, 4).map(x => x.split(/\s*:\s*/));
  if (bits.length < 2) return null;
  return { title, boxes: bits.map(b => b[0].slice(0, 30)), arrows: bits.slice(0, -1).map(b => (b[1] ?? "").slice(0, 28)), mark, note: note.slice(0, 60) };
}
export function sketchOf(v: { wrong?: unknown; right?: unknown; note?: unknown }): Sketch | null {
  const wrong = row(v.wrong, "The way you said it", "wrong"), right = row(v.right, wrong ? "What really happens" : "", wrong ? "right" : "", String(v.note ?? "")), rows = [wrong, right].filter(r => r !== null);
  return rows.length ? { rows } : null;
}

export type Kind = "mentor" | "owner";
export type Call = { id: string; person_id: string; team_id: string; author: string; kind: Kind; step: string; meta: Record<string, unknown>; started_at: Date; secs: number | null };
export type Join = { call: string; accessToken: string; transport: "gateway"; iceServers: unknown };
// opening: a sentence to start with, "" to wait for the student, null to begin from the brief
export async function startCall(p: { id: string; team_id: string; name: string }, kind: Kind, step: string, brief: string, o: { opening: string | null; tools?: object[]; secs: number; meta?: object }): Promise<Join | null> {
  const r = await api<{ call_id: string; access_token: string; transport: "gateway"; ice_servers: unknown }>("v3/create-web-call", "POST", {
    agent_id: process.env.RETELL_AGENT_ID, retell_llm_dynamic_variables: { brief: brief.replace(/\{\{|\}\}/g, " ") },
    agent_override: { agent: { ...VOICES[kind].live, max_call_duration_ms: Math.max(60, Math.round(o.secs)) * 1000 }, retell_llm: { start_speaker: o.opening === "" ? "user" : "agent", begin_message: o.opening, general_tools: o.tools ?? [] } },
  });
  if (!r) { downUntil = Date.now() + 10 * 60_000; return null; }
  await q("insert into sprint.calls (id, person_id, team_id, author, kind, step, meta) values ($1,$2,$3,$4,$5,$6,$7)", [r.call_id, p.id, p.team_id, p.name, kind, step, JSON.stringify(o.meta ?? {})]);
  return { call: r.call_id, accessToken: r.access_token, transport: r.transport, iceServers: r.ice_servers };
}
// Something typed in the middle of a call. The voice answers it out loud.
export const tellCall = (id: string, text: string) => api(`v2/update-live-call/${id}`, "PATCH", { call_control: { additional_context: `The student typed this just now. Answer it: ${text}`, trigger_response: true } });
// After a pause the words of the last call are still being saved for a moment.
export const settled = async (person: string, kind: Kind) => { for (let i = 0; i < 10; i++) { if (!(await one("select 1 from sprint.calls where person_id=$1 and kind=$2 and joined and secs is null and started_at > now() - interval '20 minutes'", [person, kind]))) return; await new Promise(ok => setTimeout(ok, 250)); } };
export const callOf = (id: string, person: string) => one<Call>("select * from sprint.calls where id=$1 and person_id=$2", [id, person]);
// How long somebody has talked with the owner. Pausing ends a call, so a pause costs nothing.
export const talked = async (person: string, kind: Kind) => (await one<{ s: number }>("select coalesce(sum(coalesce(secs, least(900, extract(epoch from now() - started_at)))),0)::int s from sprint.calls where person_id=$1 and kind=$2 and (joined or secs is not null)", [person, kind]))!.s;

export type LiveEvent = { k: "said"; id: string; who: "you" | "them"; text: string } | { k: "draw"; sketch: Sketch } | { k: "end"; why: string };
type Item = { id: string; role: string; content?: string; name?: string; tool_call_id?: string };
// Follows one call from beginning to end: passes every word on, and keeps every finished turn.
export function follow(call: Call, emit: (e: LiveEvent) => void, signal: AbortSignal, onTurn: (reply: number) => Promise<unknown>, onEnd: (why: string) => Promise<unknown>) {
  const items = new Map<string, Item>(), tools = new Map<string, string>(), saved = new Map<string, string>(), judged = new Set<string>(), ids = new Map<string, number>();
  let line: Promise<unknown> = Promise.resolve(), work: Promise<unknown> = Promise.resolve(), timer: ReturnType<typeof setTimeout> | undefined, tries = 0, over = false, live = false, sketch: Sketch | null = null;
  const role = call.kind === "mentor" ? "mentor" : "client", queue = (f: () => Promise<unknown>) => (line = line.then(f).catch(e => console.error("live turn:", e))), think = (f: () => Promise<unknown>) => { const saved = line; work = work.then(() => saved).then(f).catch(e => console.error("live turn:", e)); }; // reading a reply takes seconds, so it never holds up saving the words
  const turns = () => [...items.values()].filter(i => (i.role === "user" || i.role === "agent") && i.content?.trim());
  const keep = async () => {
    for (const i of turns()) {
      const text = i.content!.trim(), key = `${call.id}:${i.id}`; if (saved.get(i.id) === text) continue;
      const meta = { step: call.step, item: key, live: true, ...(i.role === "agent" && sketch ? { sketch } : {}) }; if (i.role === "agent") sketch = null;
      const r = await one<{ id: number }>("insert into sprint.messages (team_id, person_id, thread, role, author, body, meta) values ($1,$2,$3,$4,$5,$6,$7) on conflict ((meta->>'item')) where meta ? 'item' do update set body=excluded.body, meta=sprint.messages.meta || excluded.meta returning id",
        [call.team_id, call.person_id, role, i.role === "user" ? "student" : role, i.role === "user" ? call.author : call.kind === "mentor" ? "Your mentor" : "The owner", text.slice(0, 4000), JSON.stringify(meta)]);
      saved.set(i.id, text); ids.set(i.id, r!.id);
    }
  };
  // a reply is finished once something comes after it, or the call is over
  const judge = async (all: boolean) => { const t = turns(); for (let n = 0; n < t.length; n++) if (t[n].role === "agent" && !judged.has(t[n].id) && (all || n < t.length - 1)) { judged.add(t[n].id); const id = ids.get(t[n].id); if (id) await onTurn(id); } };
  const end = (why: string) => {
    if (over) return; over = true; clearTimeout(timer);
    queue(async () => { await keep(); await q("update sprint.calls set secs=case when joined then greatest(0, extract(epoch from now() - started_at))::int else 0 end where id=$1", [call.id]); });
    think(() => judge(true)); think(() => onEnd(why)); think(async () => emit({ k: "end", why }));
  };
  const take = (list: Item[]) => {
    for (const i of list) {
      const had = items.get(i.id); items.set(i.id, i);
      if (i.role === "tool_call_invocation" && i.tool_call_id) tools.set(i.tool_call_id, i.name ?? "");
      if (i.role === "tool_call_result" && !had && tools.get(i.tool_call_id ?? "") === "draw") { try { sketch = sketchOf((JSON.parse(i.content ?? "{}") as { variables?: object }).variables ?? {}); } catch { sketch = null; } if (sketch) emit({ k: "draw", sketch }); }
      if ((i.role === "user" || i.role === "agent") && i.content?.trim() && had?.content !== i.content) emit({ k: "said", id: i.id, who: i.role === "user" ? "you" : "them", text: i.content.trim() });
    }
    clearTimeout(timer); timer = setTimeout(() => { queue(keep); think(() => judge(false)); }, 700);
  };
  const open = () => {
    if (over || signal.aborted) return;
    // Node's own WebSocket takes headers, so the key never leaves the server
    const ws = new WebSocket(`wss://api.retellai.com/v2/monitor-call/${call.id}`, { headers: { Authorization: `Bearer ${process.env.RETELL_API_KEY}` } } as unknown as string[]);
    const bye = () => ws.close(); signal.addEventListener("abort", bye, { once: true });
    ws.onmessage = e => {
      if (!live) { live = true; queue(() => q("update sprint.calls set joined=true where id=$1", [call.id])); }
      const d = JSON.parse(String(e.data)) as { type: string; transcripts?: Item[]; disconnection_reason?: string };
      if (d.transcripts) take(d.transcripts); if (d.type === "call_ended") end(d.disconnection_reason ?? "");
    };
    ws.onclose = () => { signal.removeEventListener("abort", bye); if (signal.aborted) end("left"); else if (!over) { if (tries++ < (live ? 6 : 40)) setTimeout(open, live ? 800 : 350); else end("lost"); } };
    ws.onerror = () => {};
  };
  signal.addEventListener("abort", () => { if (!live) end("left"); }, { once: true });
  open();
}
