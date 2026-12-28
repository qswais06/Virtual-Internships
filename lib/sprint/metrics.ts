import "server-only";
import { one, q } from "./db";
import { BASE } from "./meeting";
import { teamCode } from "./team";
import type { Answer, Design, Idea, Msg, Margin, Note, Offer, Report, Slip } from "./types";

// Everything recorded about one student, and the five measures built from it. The measures are
// simple sums a reviewer can check by hand. They guide a reading, they never decide.

export type PersonData = {
  id: string; name: string; teamId: string; token: string; joined: boolean; online: boolean; lastSeen: number | null; human: boolean; adminNote: string; notes: string; pad: Note[]; marks: Margin[];
  report: Report | null; offer: Offer | null; answers: Answer[]; messages: Msg[]; facts: { fact: string; message_id: number | null; via: string; at: number }[]; track: string | null; slips: Slip[]; code: Awaited<ReturnType<typeof teamCode>> | null;
  events: { kind: string; step: string; data: Record<string, unknown>; at: number }[]; design: Design | null; designWhy: string; designAt: number | null; ideas: Idea[]; teamMessages: Msg[];
};
type Row = Record<string, never> & { at: Date };

export async function loadPerson(id: string): Promise<PersonData> {
  const p = (await one<Record<string, unknown> & { last_seen: Date | null; name: string }>("select * from sprint.people where id=$1", [id]));
  if (!p) throw new Error("No such person.");
  const [answers, msgs, facts, events, d, s] = await Promise.all([
    q("select * from sprint.answers where person_id=$1 order by at", [id]),
    q("select * from sprint.messages where team_id=$1 and (person_id=$2 or thread='team') order by id", [p.team_id, id]),
    q<{ fact: string; message_id: number; via: string; at: Date }>("select * from sprint.facts where person_id=$1 order by at", [id]),
    q("select * from sprint.events where person_id=$1 order by id", [id]),
    one<{ doc: Design; why: string; submitted_at: Date | null }>("select * from sprint.designs where person_id=$1", [id]),
    one<{ ideas: Idea[] }>("select ideas from sprint.solutions where team_id=$1", [p.team_id]),
  ]);
  const all = msgs.map((m): Msg => ({ id: m.id, personId: m.person_id, thread: m.thread, role: m.role, author: m.author, text: m.body, replyTo: m.reply_to, meta: m.meta, at: +m.at }));
  return {
    id, name: p.name, teamId: String(p.team_id), token: String(p.token), joined: Boolean(p.consent_at), online: Boolean(p.last_seen && Date.now() - +p.last_seen < 30_000), lastSeen: p.last_seen ? +p.last_seen : null,
    human: Boolean(p.human), adminNote: String(p.admin_note), notes: String(p.notes), pad: (p.pad as Note[] | null) ?? [], marks: (p.marks as Margin[] | null) ?? [], report: p.report as Report | null, offer: p.offer as Offer | null,
    answers: answers.map(a => ({ step: a.step, attempt: a.attempt, data: a.data, level: a.level, note: a.note, seconds: a.seconds, at: +(a as Row).at })),
    messages: all.filter(m => m.personId === id), teamMessages: all.filter(m => m.thread === "team"),
    facts: facts.map(f => ({ ...f, at: +f.at })), events: events.map(e => ({ kind: e.kind, step: e.step, data: e.data, at: +e.at })),
    track: (p.track as string | null) ?? null, slips: (p.slips as Slip[] | null) ?? [], code: d?.submitted_at ? await teamCode(String(p.team_id)) : null,
    design: d?.doc ?? null, designWhy: d?.why ?? "", designAt: d?.submitted_at ? +d.submitted_at : null, ideas: s?.ideas ?? [],
  };
}

const avg = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0);
const pct = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export type Metrics = ReturnType<typeof metricsFor>;

export function metricsFor(d: PersonData) {
  // 1. Finding problems: did they see it themselves, and could they say why it mattered
  const spots = d.answers.filter(a => a.step.endsWith(".spot") && a.data.done);
  const best = new Map<string, number>();
  for (const a of d.answers) if (/\.(why|deeper|defend)$/.test(a.step) && a.level !== null) best.set(a.step, Math.max(best.get(a.step) ?? 0, a.level - 0.5 * (a.attempt - 1)));
  const own = spots.map(a => { const f = a.data.found as { shown?: boolean }[]; return Math.max(0, f.filter(x => !x.shown).length / f.length - 0.05 * Number(a.data.misses ?? 0) - 0.05 * Number(a.data.hints ?? 0)); });
  const first = spots.map(a => a.data.firstHit).filter((x): x is number => typeof x === "number");
  const diagnosis = spots.length ? pct(best.size ? 0.5 * avg(own) + 0.5 * (avg([...best.values()]) / 3) : avg(own)) : null;
  // 2. Hidden facts found before the design was handed in
  const asked = d.messages.filter(m => m.thread === "client" && m.role === "student" && m.text.split(/\s+/).length > 3).length;
  const own2 = d.facts.filter(f => f.via !== "mentor" && (!d.designAt || f.at <= d.designAt)), facts = own2.length, base = own2.filter(f => BASE.some(b => b.id === f.fact)).length, more = facts - base, found = 0.75 * (base / BASE.length) + 0.25 * Math.min(1, more / 3);
  // and how much of what they were told is in their own notes
  const kept = (d.answers.find(a => a.step === "notes")?.data.facts as { got: string }[] | undefined) ?? null, caught = kept?.filter(x => x.got === "caught").length ?? 0;
  const requirements = asked ? pct(kept?.length ? 0.7 * found + (0.3 * caught) / kept.length : found) : null;
  // 3. The decisions they gave a reason for, the problems they had an answer to, and what they tested.
  // Drawing by hand counts as much as telling the pencil what to draw. Handing the job over does not.
  const kinds = { edge_case: 0, architecture: 0, question: 0, delegate: 0 };
  for (const m of d.messages) if (m.thread === "builder" && m.role === "student" && String(m.meta.kind) in kinds) kinds[m.meta.kind as keyof typeof kinds]++;
  const prompts = Object.values(kinds).reduce((a, b) => a + b, 0), edges = d.design?.edgeCases.filter(e => e.handling).length ?? 0;
  const tests = new Set(d.events.filter(e => e.kind === "trial").map(e => String(e.data.name))).size;
  const ideas = d.design?.decisions.filter(x => x.why).length ?? 0, led = prompts ? (kinds.edge_case + kinds.architecture + 0.6 * kinds.question) / prompts : (d.design?.parts.length ?? 0) > 3 ? 1 : 0;
  const thinking = prompts || d.designAt ? pct(0.35 * Math.min(1, ideas / 3) + 0.25 * Math.min(1, edges / 3) + 0.2 * Math.min(1, tests / 4) + 0.2 * led) : null;
  // 4. What their words did in the team room
  const said = d.messages.filter(m => m.thread === "team" && m.role === "student");
  const did = { raised: 0, adopted: 0, built_on: 0, challenged: 0 };
  for (const i of d.ideas) for (const s of i.steps) if (s.person === d.id) { did[s.did]++; if (s.did === "raised" && i.status === "adopted") did.adopted++; }
  const replies = said.filter(m => m.replyTo && d.teamMessages.find(x => x.id === m.replyTo)?.personId !== d.id).length;
  const synergy = said.length ? Math.min(100, did.adopted * 25 + (did.raised - did.adopted) * 10 + did.built_on * 15 + did.challenged * 12 + replies * 4) : null;
  // 5. Their file on Day 2, and the last day
  const file = d.answers.find(a => a.step === "build")?.data as { passed: string[]; total: number } | undefined, wrote = file ? Math.min(file.total, file.passed.length) : 0;
  const tasks = d.answers.filter(a => a.step === "limiter" || a.step === "events"), inc = d.answers.find(a => a.step === "incident"), msg = d.answers.find(a => a.step === "message");
  const acts = (inc?.data.actions as { good: number }[] | undefined) ?? [];
  const passed = tasks.reduce((n, a) => n + (a.data.passed as string[]).length, 0), total = tasks.reduce((n, a) => n + Number(a.data.total), 0);
  // the first action counts most, wrong turns before the fix cost a little
  const handled = acts.length ? Math.max(0, Math.max(...acts.map(a => a.good)) / 3 - 0.15 * (acts.length - 1)) : 0;
  const parts = [...(file ? [{ w: 0.25, v: wrote / file.total }] : []), ...tasks.map(a => ({ w: 0.3, v: (a.data.passed as string[]).length / Number(a.data.total) })), ...(inc ? [{ w: 0.25, v: 0.6 * handled + 0.4 * ((inc.level ?? 0) / 3) }] : []), ...(msg ? [{ w: 0.15, v: (msg.level ?? 0) / 3 }] : [])];
  const execution = parts.length ? pct(parts.reduce((n, x) => n + x.w * x.v, 0) / parts.reduce((n, x) => n + x.w, 0)) : null;
  const have = [diagnosis, requirements, thinking, synergy, execution].filter((x): x is number => x !== null);
  return {
    diagnosis, requirements, thinking, synergy, execution, readiness: have.length === 5 && (tasks.length || inc) ? Math.round(avg(have)) : null,
    facts, factsTotal: BASE.length, asked, kinds, edges, tests, did, replies, said: said.length, firstHit: first.length ? Math.round(avg(first)) : null,
    detail: {
      diagnosis: `${first.length ? `First problem found after ${Math.round(avg(first))} seconds on average` : "Needed hints to find the problems"}, with ${plural(spots.reduce((n, a) => n + Number(a.data.misses ?? 0), 0), "wrong guess").replace("guesss", "guesses")}.`,
      requirements: `${base} of the ${BASE.length} things everybody needs, and ${plural(more, "thing")} on top, found with ${plural(asked, "question")}.${d.facts.some(f => f.via === "mentor") ? ` The mentor filled in ${d.facts.filter(f => f.via === "mentor").length}.` : ""}${kept?.length ? ` ${caught} of ${kept.length} are in their own notes.` : ""}`,
      thinking: `${plural(ideas, "decision")} with a reason, ${plural(edges, "problem")} with an answer, ${plural(tests, "situation")} tested.${kinds.delegate ? ` They asked the pencil to do the thinking ${plural(kinds.delegate, "time")}.` : ""}`,
      synergy: `${plural(did.raised, "idea")} raised, ${did.adopted} adopted. Built on others ${plural(did.built_on, "time")}, challenged ${plural(did.challenged, "time")}.`,
      execution: `${file ? `${wrote} of ${file.total} tests passed in their Day 2 file. ` : ""}${total ? `${passed} of ${total} tests passed on Day 3` : "Day 3 has not started"}${acts.length ? `, and the outage took ${plural(acts.length, "action")} to stop` : ""}.`,
    },
  };
}
