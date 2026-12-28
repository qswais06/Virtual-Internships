import "server-only";
import type { Person } from "./auth";
import { CHECKS, conflicted, filesOf, FIRST_FILES, nightGood, SHOP_FILE, templateFor, trackOf, TRACKS, type Night, type TrackId } from "./build";
import { log, one, q } from "./db";
import { clone, contains, filesAt, fork, git, history, newRepo, nextStep, pushBranch, workingOn, type Desk, type Repo } from "./git";
import { MATE_FILES } from "./mates";
import { BASE, DEEPER, STOP, WELL, YOURS } from "./meeting";
import { answer, day, inRoom, need, save, say, Say, since, text } from "./student";
import { FACTS } from "./story";
import { MATE } from "./trials";
import type { Design, GitView, Lane, Meeting, Slip, StudentState } from "./types";
import { line as voiced } from "./voice";

// Day 2 as a team: who builds which file, the meeting with the mentor's paper notes, and the code
// they branch, merge and test together.
type In = Record<string, unknown>;
type Mate = { id: string; name: string; track: string | null };
const mates = (team: string) => q<Mate>("select id, name, track from sprint.people where team_id=$1 order by created_at, id", [team]);
// everybody gets a file, in the order they joined. A fifth person shares one, on a branch of their own
export async function lanes(team: string): Promise<Mate[]> {
  const all = await mates(team), left = () => TRACKS.map(t => ({ t, n: all.filter(p => p.track === t.id).length })).sort((a, b) => a.n - b.n)[0].t.id;
  for (const p of all) if (!trackOf(p.track)) { p.track = left(); await q("update sprint.people set track=$2 where id=$1 and track is null", [p.id, p.track]); }
  return all;
}
const branchOf = (all: Mate[], id: string) => { const me = all.find(p => p.id === id)!, t = trackOf(me.track)!, n = all.filter(p => p.track === me.track).findIndex(p => p.id === id); return n > 0 ? `${t.branch}-${n + 1}` : t.branch; };

// ── The meeting
type Known = { fact: string; via: string };
const known = (id: string) => q<Known>("select fact, via from sprint.facts where person_id=$1 order by at", [id]);
const slips = async (id: string) => (await one<{ slips: Slip[] }>("select slips from sprint.people where id=$1", [id]))?.slips ?? [];
const mineFirst = (t: TrackId) => [...BASE].sort((a, b) => Number(OWN[t].includes(b.id)) - Number(OWN[t].includes(a.id)));
const OWN: Record<TrackId, string[]> = { stock: ["shop_stock"], payments: ["payment_limit", "double_paid"], gate: ["bots"], pages: ["export", "traffic"] };

async function slide(p: Person, s: Omit<Slip, "id" | "at">) {
  const all = await slips(p.id), slip: Slip = { ...s, id: `s${all.length + 1}`, at: Date.now() };
  await q("update sprint.people set slips = slips || $2::jsonb where id=$1 and jsonb_array_length(slips) = $3", [p.id, JSON.stringify([slip]), all.length]); await log(p.id, "slip", "call", { topic: s.topic, level: s.level, kind: s.kind }); return slip;
}
// The next note about something they do not know yet: about their own part first, a little clearer each time.
async function nudge(p: Person, why: "idle" | "stuck" | "more", topic = "") {
  const t = (await lanes(p.team_id)).find(x => x.id === p.id)!.track as TrackId, have = new Set((await known(p.id)).map(f => f.fact)), all = await slips(p.id), last = all.at(-1);
  if (why === "idle" && last && Date.now() - last.at < 25_000) return null;
  const open = mineFirst(t).filter(x => !have.has(x.id)), deep = DEEPER.filter(x => !have.has(x.id)).sort((a, b) => Number(b.unlocks === t) - Number(a.unlocks === t));
  const lately = open.find(x => x.id === last?.topic), pick = [...BASE, ...DEEPER].find(x => x.id === topic && !have.has(x.id)) ?? (lately && last!.level < 3 ? lately : open[0]) ?? deep[0]; if (!pick) return null;
  const level = Math.min(3, all.filter(x => x.topic === pick.id).length + 1); if (why === "more" && all.some(x => x.topic === pick.id && x.level === 3)) return null;
  return slide(p, { topic: pick.id, level, kind: DEEPER.some(x => x.id === pick.id) ? "deeper" : "nudge", text: pick.notes[level - 1], doodle: pick.doodle, ...(level === 3 ? { ask: pick.asks[0] } : {}) });
}
// After every answer of the owner: help when the last questions brought nothing, and give people who
// ask well something harder to find.
export async function afterTurn(p: Person, fresh: string[]) {
  const [all, have, asked] = await Promise.all([slips(p.id), known(p.id), one<{ n: number }>("select count(*)::int n from sprint.messages where person_id=$1 and thread='client' and role='student'", [p.id])]), last = all.at(-1);
  await log(p.id, "turn", "call", { fresh: fresh.length });
  const dry = (await q<{ data: { fresh: number } }>("select data from sprint.events where person_id=$1 and kind='turn' order by id desc limit 2", [p.id])).filter(e => !e.data.fresh).length;
  if (!fresh.length) { if (dry >= 2 && !(last && Date.now() - last.at < 20_000)) await nudge(p, "stuck"); return; }
  const mine = have.filter(f => f.via === "asked"), deep = fresh.some(f => DEEPER.some(d => d.id === f)), done = all.filter(x => x.kind === "deeper").length, sharp = mine.length / Math.max(1, asked!.n) >= 0.7;
  if (deep || (sharp && mine.length >= 2 && done < Math.floor(mine.length / 2))) {
    const t = (await lanes(p.team_id)).find(x => x.id === p.id)!.track, ids = new Set(have.map(f => f.fact)), next = DEEPER.filter(x => !ids.has(x.id) && !all.some(s => s.topic === x.id)).sort((a, b) => Number(b.unlocks === t) - Number(a.unlocks === t))[0];
    if (next) await slide(p, { topic: next.id, level: 1, kind: "deeper", text: next.notes[0], doodle: next.doodle }); else if (!last || last.kind !== "well") await slide(p, { topic: "", level: 1, kind: "well", text: WELL[all.length % WELL.length], doodle: "star" });
  }
}

// ── The code
const SHOP = { id: "shop", name: "The shop" };
type Row = { doc: Repo; night: { main: string; result: Night } | null; rev: number };
async function repoOf(team: string): Promise<Row> {
  await q("insert into sprint.repos (team_id, doc) values ($1,$2) on conflict do nothing", [team, JSON.stringify(newRepo(FIRST_FILES, SHOP, "The shop as it runs today"))]);
  return (await one<Row>("select doc, night, rev from sprint.repos where team_id=$1", [team]))!;
}
const deskOf = async (id: string) => (await one<{ desk: Desk | null }>("select desk from sprint.people where id=$1", [id]))?.desk ?? null;
const putDesk = (id: string, d: Desk) => q("update sprint.people set desk=$2 where id=$1", [id, JSON.stringify(d)]);
// change the team's code. When a teammate was faster it is done again on top of theirs
async function change<T>(team: string, f: (r: Repo) => { repo: Repo; value: T }): Promise<T> {
  for (let n = 0; n < 6; n++) { const row = await repoOf(team), x = f(row.doc); if (x.repo === row.doc) return x.value; if ((await q("update sprint.repos set doc=$2, rev=rev+1 where team_id=$1 and rev=$3 returning rev", [team, JSON.stringify(x.repo), row.rev])).length) return x.value; }
  throw new Say("Your team is very fast right now. Try that again.");
}
// files nobody in the team has are written by the practice teammate
async function practice(team: string) {
  const all = await lanes(team), free = TRACKS.filter(t => !all.some(p => p.track === t.id)); if (!free.length) return;
  await change(team, r => { let n = r; for (const t of free) if (!n.heads[t.branch]) n = pushBranch(n, t.branch, { [t.file]: MATE_FILES[t.id].code }, { id: "mate", name: MATE }, MATE_FILES[t.id].commit); return { repo: n, value: null }; });
}
// Files from the whiteboard: a template for every part. What a student already wrote is never touched.
function fill(desk: Desk, doc: Design, own: string, was: Record<string, string>): { desk: Desk; made: Record<string, string> } {
  const files = { ...desk.files }, made = { ...was };
  for (const f of filesOf(doc)) {
    if (f === SHOP_FILE || (f !== own && TRACKS.some(t => t.file === f))) continue; // the shop is there already, and the others write theirs
    const fresh = templateFor(doc, f), now = files[f]; if (now === undefined || now === was[f] || (f === own && now === FIRST_FILES[f])) { files[f] = fresh; made[f] = fresh; }
  }
  for (const f of Object.keys(was)) if (files[f] === was[f] && f !== own && !filesOf(doc).includes(f)) { delete files[f]; delete made[f]; }
  return { desk: { ...desk, files }, made };
}
const designOf = (id: string) => one<{ doc: Design; submitted_at: Date | null }>("select doc, submitted_at from sprint.designs where person_id=$1", [id]);

export async function teamState(p: Person, designDone: boolean): Promise<Pick<StudentState, "track" | "lanes" | "meeting" | "git">> {
  if (p.day < 2) return { track: null, lanes: [], meeting: null, git: null };
  const all = await lanes(p.team_id), me = all.find(x => x.id === p.id)!, t = trackOf(me.track)!;
  const lane: Lane[] = TRACKS.flatMap((x): Lane[] => { const who = all.filter(y => y.track === x.id); return who.length ? who.map(y => ({ id: x.id, by: y.id, name: y.name })) : [{ id: x.id, by: null, name: MATE }]; });
  const [facts, row] = await Promise.all([known(p.id), one<{ slips: Slip[]; left_call: Date | null; desk: Desk | null; made: Record<string, string> | null }>("select slips, left_call, desk from sprint.people where id=$1", [p.id])]), from = new Map(facts.map(f => [f.fact, f.via]));
  const meeting: Meeting = {
    about: t.job, dig: t.dig, line: voiced(YOURS[t.id]), left: Boolean(row!.left_call), slips: row!.slips,
    topics: BASE.map(b => ({ id: b.id, doodle: b.doodle, name: from.has(b.id) ? b.name : null, mine: OWN[t.id].includes(b.id), from: from.has(b.id) ? (from.get(b.id) === "mentor" ? "mentor" as const : "you" as const) : null })),
    more: FACTS.filter(f => from.get(f.id) === "asked" && !BASE.some(b => b.id === f.id)).map(f => f.name), page: BASE.filter(b => from.get(b.id) === "mentor").map(b => b.page),
  };
  return { track: me.track, lanes: lane, meeting, git: row!.desk || designDone ? await gitView(p, all, row!.desk, designDone) : null };
}
async function gitView(p: Person, all: Mate[], had: Desk | null, room: boolean): Promise<GitView> {
  const { doc: r, night } = await repoOf(p.team_id), d = had ?? clone(r), mine = branchOf(all, p.id), w = workingOn(r, d), root = history(r, r.heads.main).at(-1)!.id;
  const names = Object.keys(r.heads).filter(b => b !== "main" && (room || r.commits[r.heads[b]].who === p.id)); // teammates' code stays closed until your own solution is in
  const waiting = [mine, ...names.filter(b => r.commits[r.heads[b]].who === "mate"), ...names.filter(b => TRACKS.some(t => t.branch === b)), ...names].filter((b, i, a) => a.indexOf(b) === i);
  return {
    on: d.on, mine, made: Boolean(had), files: d.files, staged: w.staged, loose: w.loose, clash: w.clash, merging: d.from ?? null, heads: Object.keys(d.heads), pushed: Boolean(r.heads[mine]) && r.heads[mine] === d.heads[mine],
    next: { build: nextStep(r, d, mine, "build"), merge: nextStep(r, d, mine, "merge", waiting) },
    branches: names.map(b => { const c = r.commits[r.heads[b]], base = filesAt(r, fork(r, c.id) ?? root), now = filesAt(r, c.id); return { name: b, by: c.who, who: c.name, track: TRACKS.find(t => b === t.branch || b.startsWith(`${t.branch}-`))?.id ?? null, text: c.text, at: c.at, merged: contains(r, r.heads.main, c.id), files: Object.keys(now).filter(f => now[f] !== base[f]).map(f => ({ file: f, before: base[f] ?? "", after: now[f] })) }; }).sort((a, b) => a.at - b.at),
    main: { id: r.heads.main, files: room ? filesAt(r, r.heads.main) : {}, log: room ? history(r, r.heads.main).slice(0, 14).map(c => ({ id: c.id, name: c.name, text: c.text, at: c.at })) : [], night: night?.main === r.heads.main ? night.result : null },
  };
}
// Called when somebody brings their solution to the team.
export const openRoom = (team: string) => practice(team);
// Their branch has to be with the team before they walk into the room.
export async function pushedYet(p: Person) { const all = await lanes(p.team_id), r = (await repoOf(p.team_id)).doc; return Boolean(r.heads[branchOf(all, p.id)]); }
export async function teamCode(team: string) { const { doc: r, night } = await repoOf(team); return { files: filesAt(r, r.heads.main), night: night?.main === r.heads.main ? night.result : null, merged: TRACKS.filter(t => Object.keys(r.heads).some(b => (b === t.branch || b.startsWith(`${t.branch}-`)) && contains(r, r.heads.main, r.heads[b]))).map(t => t.id), log: history(r, r.heads.main).map(c => ({ who: c.who, name: c.name, text: c.text, at: c.at, merge: c.parents.length > 1 })) }; }
export const askOfMate = async (team: string) => { const all = await lanes(team), free = TRACKS.filter(t => !all.some(p => p.track === t.id)); return free.map(t => ({ file: t.file, name: t.name, ...MATE_FILES[t.id] })); };

export const teamAct: Record<string, (p: Person, i: In) => Promise<unknown>> = {
  // another specialisation, as long as nobody has it and the meeting has not started
  async track(p, i) {
    day(p, 2); const t = trackOf(String(i.id)), all = await lanes(p.team_id); if (!t) throw new Say("Unknown part.");
    if (all.some(x => x.id !== p.id && x.track === t.id)) throw new Say("A teammate has that one."); if (await deskOf(p.id)) throw new Say("You have already started with your file.");
    await q("update sprint.people set track=$2 where id=$1", [p.id, t.id]);
  },
  async slip(p, i) { day(p, 2); const why = i.why === "more" ? "more" as const : "idle" as const, s = await nudge(p, why, text(i.topic, 30)); return { slip: s?.id ?? null }; },
  // They want to hang up. With little on the page the mentor steps in, twice at most, and then
  // shares their own page, so everybody starts the solution with the same six things.
  async leave(p) {
    day(p, 2); const t = (await lanes(p.team_id)).find(x => x.id === p.id)!.track as TrackId, facts = await known(p.id), have = new Set(facts.map(f => f.fact)), open = mineFirst(t).filter(x => !have.has(x.id)), given = BASE.filter(b => facts.some(f => f.fact === b.id && f.via === "mentor"));
    const stops = (await one<{ n: number }>("select count(*)::int n from sprint.events where person_id=$1 and kind='stop'", [p.id]))!.n, asked = (await one<{ n: number }>("select count(*)::int n from sprint.messages where person_id=$1 and thread='client' and role='student'", [p.id]))!.n;
    const go = async () => { await q("update sprint.people set left_call=coalesce(left_call, now()) where id=$1", [p.id]); };
    if (!open.length) { await go(); return given.length ? { left: true, say: voiced(STOP.page), page: given.map(x => x.page) } : { left: true, say: voiced(STOP.good) }; }
    if (stops < 1 || (stops < 2 && asked < 4)) { await log(p.id, "stop", "call", { open: open.map(x => x.id), asked }); return { left: false, say: voiced(stops ? STOP.more : STOP.few), asks: open.slice(0, 3).map(x => ({ topic: x.id, name: x.name, doodle: x.doodle, ask: x.asks[0] })), missing: open.length }; }
    for (const x of open) await q("insert into sprint.facts (person_id, fact, via) values ($1,$2,'mentor') on conflict do nothing", [p.id, x.id]);
    await go(); await log(p.id, "page", "call", { given: open.map(x => x.id) }); return { left: true, say: voiced(STOP.page), page: open.map(x => x.page) };
  },
  // the whiteboard makes the files
  async make(p) {
    day(p, 2); const all = await lanes(p.team_id), t = trackOf(all.find(x => x.id === p.id)!.track)!, d = await designOf(p.id); if (!d) throw new Say("Put something on the whiteboard first.");
    if (d.submitted_at) throw new Say("Your solution is with your team already."); if (!filesOf(d.doc).includes(t.file)) throw new Say(`${t.part.name} is your part, and it is not on the whiteboard yet. Drag it in.`);
    const was = (await answer(p.id, "files"))?.data as { made?: Record<string, string> } | undefined, desk = (await deskOf(p.id)) ?? clone((await repoOf(p.team_id)).doc), x = fill(desk, d.doc, t.file, was?.made ?? {});
    await putDesk(p.id, x.desk); await save(p, "files", 1, { made: x.made, file: t.file }); return { file: t.file };
  },
  async edit(p, i) {
    day(p, 2); const d = await deskOf(p.id), f = text(i.file, 60), code = typeof i.code === "string" ? i.code.slice(0, 16_000) : ""; if (!d) throw new Say("Make your files first."); if (d.files[f] === undefined && !/^[A-Za-z][\w-]{0,40}\.js$/.test(f)) throw new Say("That is not one of your files.");
    await q("update sprint.people set desk=jsonb_set(desk, array['files',$2::text], to_jsonb($3::text)) where id=$1", [p.id, f, code]);
  },
  async git(p, i) {
    day(p, 2); const line = need(i.line, 400, "Type a command first."), had = await deskOf(p.id); if (!had && !(await designOf(p.id))?.submitted_at) throw new Say("Make your files first.");
    const now = new Date().getTime(), ran = await change(p.team_id, r => { const x = git(r, had ?? clone(r), line, { id: p.id, name: p.name }, now); return { repo: x.repo, value: { ...x, old: r } }; });
    await putDesk(p.id, ran.desk); await log(p.id, "git", ran.did ?? "", { line: line.slice(0, 200), ok: !ran.out.some(o => o.k === "bad") });
    if (ran.did === "push" && ran.branch === "main") {
      const c = ran.repo.commits[ran.repo.heads.main], tip = c.parents[1] ?? c.id, from = Object.keys(ran.repo.heads).find(b => b !== "main" && ran.repo.heads[b] === tip); // main moved, so everybody looks again
      await q("update sprint.solutions set approvals='{}' where team_id=$1 and sent_at is null", [p.team_id]); await say(p, "team", "scribe", "Scribe", `${p.name} brought ${from ?? "a change"} into main. Play launch night again and see what it did.`, { main: c.id });
    } else if (ran.did === "push" && (await designOf(p.id))?.submitted_at) await say(p, "team", "scribe", "Scribe", `${p.name} pushed ${ran.branch}: ${ran.repo.commits[ran.repo.heads[ran.branch!]].text}`, { branch: ran.branch });
    return { out: ran.out, did: ran.did ?? null };
  },
  // the tests ran in the student's browser
  async check(p, i) {
    day(p, 2); const f = text(i.file, 60), t = TRACKS.find(x => x.file === f), names = (Array.isArray(i.passed) ? i.passed : []) as string[]; if (!t) return {};
    const base = t.tests.filter(x => !x.extra), passed = t.tests.filter(x => names.includes(x.name)), n = passed.filter(x => !x.extra).length, extra = passed.some(x => x.extra), step = "build", before = (await answer(p.id, step))?.data as { file: string; passed: string[]; tries: number; extra: boolean } | undefined, own = !before || before.file === f;
    const mine = (await lanes(p.team_id)).find(x => x.id === p.id)!.track === t.id; await log(p.id, "tests", f, { passed: n, total: base.length, extra }); if (!mine || !own) return {};
    const best = before && before.passed.length > passed.length ? before.passed : passed.map(x => x.name), done = base.every(x => best.includes(x.name)), hard = Boolean(before?.extra || extra);
    await save(p, step, 1, { file: f, track: t.id, code: text(i.code, 12_000), passed: best, total: base.length, tries: (before?.tries ?? 0) + 1, extra: hard, done }, done ? (hard ? 3 : 2) : best.length ? 1 : 0, `${base.filter(x => best.includes(x.name)).length} of ${base.length} tests for ${f} after ${(before?.tries ?? 0) + 1} tries${hard ? ", and the extra step" : ""}.`, await since(p, step));
  },
  // launch night, played on what is in main
  async night(p, i) {
    await inRoom(p); const row = await repoOf(p.team_id), r = i.result as Record<string, unknown> | null, out = Object.fromEntries(["pairs", "sold", "oversold", "lost", "left", "extra", "reseller", "refused", "asked", "biggest", "wrong", "looks", "away", "gone", "wait"].map(k => [k, Math.max(0, Math.min(1e6, Number(r?.[k]) || 0))])) as Night;
    if (i.main !== row.doc.heads.main) throw new Say("main changed while it was playing. Play it again."); if (Object.values(filesAt(row.doc, row.doc.heads.main)).some(conflicted)) throw new Say("There is still a conflict in main.");
    if (row.night?.main === i.main) return {}; await q("update sprint.repos set night=$2 where team_id=$1", [p.team_id, JSON.stringify({ main: i.main, result: out })]);
    const bad = CHECKS.filter(c => !c.ok(out)); await log(p.id, "night", "room", { good: nightGood(out), bad: bad.map(c => c.id) });
    await say(p, "team", "test", p.name, bad.length ? `Launch night on main: ${CHECKS.length - bad.length} of ${CHECKS.length} are right. Still wrong: ${bad.map(c => c.name.toLowerCase()).join("; ")}.` : "Launch night on main: everything holds.", { night: out });
  },
};
