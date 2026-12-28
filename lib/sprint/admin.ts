import "server-only";
import { aiOn } from "./ai";
import { newToken } from "./auth";
import { DAY1_STEPS } from "./content";
import { one, q } from "./db";
import { loadPerson, metricsFor } from "./metrics";
import { FACTS } from "./story";
import { Say, writeReport } from "./student";
import { teamCode } from "./team";
import type { Design, Idea } from "./types";

type In = Record<string, unknown>;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function adminState() {
  const teams = await q<{ id: string; name: string; day: number }>("select id, name, day from sprint.teams order by created_at");
  const ids = await q<{ id: string }>("select id from sprint.people order by created_at");
  const people = await Promise.all(ids.map(async ({ id }) => {
    const d = await loadPerson(id), m = metricsFor(d);
    const flags = d.messages.filter(x => x.thread === "mentor" && x.role === "student").at(-1);
    const lastHuman = d.messages.filter(x => x.thread === "mentor" && x.role !== "student").at(-1);
    return {
      id, name: d.name, teamId: d.teamId, token: d.token, joined: d.joined, online: d.online, lastSeen: d.lastSeen, human: d.human, offer: d.offer, hasReport: Boolean(d.report), metrics: m,
      waiting: d.human && Boolean(flags && (!lastHuman || lastHuman.id < flags.id)),
      done1: new Set(d.answers.filter(a => a.data.done).map(a => a.step).filter(s => DAY1_STEPS.includes(s))).size, wrapped: d.answers.some(a => a.step === "wrap"),
      asked: m.asked, designDone: Boolean(d.designAt), done3: d.answers.filter(a => ["limiter", "events", "incident", "message"].includes(a.step) && a.data.done).length,
      step: d.events.filter(e => e.kind === "open").at(-1)?.step ?? "",
    };
  }));
  const sols = await q<{ team_id: string; sent_at: Date | null }>("select team_id, sent_at from sprint.solutions");
  return { ai: aiOn(), teams: teams.map(t => ({ ...t, sent: Boolean(sols.find(s => s.team_id === t.id)?.sent_at) })), people };
}
export type AdminState = Awaited<ReturnType<typeof adminState>>;

export async function adminPerson(id: string) {
  const d = await loadPerson(id);
  return { ...d, metrics: metricsFor(d), allFacts: FACTS.map(f => ({ id: f.id, name: f.name })) };
}
export type AdminPerson = Awaited<ReturnType<typeof adminPerson>>;

export async function adminTeam(id: string) {
  const [t, people, msgs, s, revs, canon] = await Promise.all([
    one<{ id: string; name: string; day: number }>("select id, name, day from sprint.teams where id=$1", [id]),
    q<{ id: string; name: string }>("select id, name from sprint.people where team_id=$1 order by created_at", [id]),
    q("select id, person_id, role, author, body, reply_to, meta, at from sprint.messages where team_id=$1 and thread='team' order by id", [id]),
    one<{ doc: Design; version: number; ideas: Idea[]; approvals: string[]; sent_at: Date | null; client_reply: string | null }>("select * from sprint.solutions where team_id=$1", [id]),
    q("select version, person_id, summary, at from sprint.revisions where team_id=$1 order by id", [id]),
    q<{ detail: string }>("select detail from sprint.canon order by id"),
  ]);
  if (!t) throw new Say("No such team.");
  return {
    ...t, people, code: (await one("select 1 from sprint.repos where team_id=$1", [id])) ? await teamCode(id) : null, canon: canon.map(c => c.detail),
    messages: msgs.map(m => ({ id: m.id as number, personId: m.person_id as string | null, role: m.role as string, author: m.author as string, text: m.body as string, replyTo: m.reply_to as number | null, meta: m.meta as Record<string, unknown>, at: +m.at })),
    solution: s ? { doc: s.doc, version: s.version, ideas: s.ideas, approvals: s.approvals, sentAt: s.sent_at ? +s.sent_at : null, clientReply: s.client_reply } : null,
    revisions: revs.map(r => ({ version: r.version as number, by: people.find(p => p.id === r.person_id)?.name ?? "Scribe", summary: r.summary as string, at: +r.at })),
  };
}
export type AdminTeam = Awaited<ReturnType<typeof adminTeam>>;

const act: Record<string, (i: In) => Promise<unknown>> = {
  async addTeam(i) { const n = text(i.name, 60); if (!n) throw new Say("Name the team."); return one("insert into sprint.teams (name) values ($1) returning id", [n]); },
  async addPeople(i) {
    const names = text(i.names, 2000).split(/[\n,]+/).map(s => s.trim().slice(0, 80)).filter(Boolean);
    if (!names.length) throw new Say("Write at least one name.");
    const have = (await one<{ n: number }>("select count(*) n from sprint.people where team_id=$1", [i.team]))!.n;
    if (have + names.length > 6) throw new Say("A team works best with 3 or 4 people. The most it can have is 6.");
    const out = [];
    for (const n of names) out.push(await one("insert into sprint.people (team_id, name, token) values ($1,$2,$3) returning id, name, token", [i.team, n, newToken()]));
    return { people: out };
  },
  async day(i) { const d = Number(i.day); if (![1, 2, 3].includes(d)) throw new Say("Pick a day."); await q("update sprint.teams set day=$2 where id=$1", [i.team, d]); },
  async human(i) { await q("update sprint.people set human=$2 where id=$1", [i.person, Boolean(i.on)]); },
  async speak(i) {
    const body = text(i.text, 2000); if (!body) throw new Say("Write something first.");
    await q("insert into sprint.messages (team_id, person_id, thread, role, author, body, meta) select team_id, id, 'mentor', 'human', $3, $2, '{\"free\":true}' from sprint.people where id=$1", [i.person, body, text(i.author, 60) || "Company mentor"]);
  },
  async note(i) { await q("update sprint.people set admin_note=$2 where id=$1", [i.person, text(i.text, 4000)]); },
  async offer(i) {
    if (i.remove) { await q("update sprint.people set offer=null where id=$1", [i.person]); return; }
    const o = { title: text(i.title, 120), what: text(i.what, 1500), contact: text(i.contact, 160) };
    if (!o.title || !o.what || !o.contact) throw new Say("Fill in the work, what they will do and who they work with.");
    await q("update sprint.people set offer=$2 where id=$1", [i.person, JSON.stringify(o)]);
  },
  async rewrite(i) { await writeReport(String(i.person)); },
  async removePerson(i) { await q("delete from sprint.people where id=$1", [i.person]); },
  async removeTeam(i) { await q("delete from sprint.teams where id=$1", [i.team]); },
};
export async function adminAct(type: string, input: In) {
  if (!Object.hasOwn(act, type)) throw new Say("Unknown action.");
  return (await act[type](input)) ?? {};
}
