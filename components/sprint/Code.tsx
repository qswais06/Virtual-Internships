"use client";
import { useState } from "react";
import { Check, ChevronDown, GitBranch, GitMerge, MessageCircle, Moon, TriangleAlert, X } from "lucide-react";
import { CHECKS, conflicted, joined, LAUNCH, nightGood, TALK_ABOUT, trackOf, TRACKS, type Night } from "@/lib/sprint/build";
import { diff } from "@/lib/sprint/git";
import type { BranchView, StudentState } from "@/lib/sprint/types";
import { paint, type Piece } from "./bits";
import { Editor } from "./Editor";
import { whoHas } from "./Make";
import type { Act } from "./mentor";
import { runTests } from "./runner";
import { Term, type Desk } from "./Term";

// The team's code. Everybody's branch can be read and quoted in the chat, somebody merges it, and
// launch night is played on what is in main until all of them are happy with what happens.
type Bring = (p: Omit<Piece, "by">) => void;
export async function playNight(files: Record<string, string>): Promise<{ night?: Night; error?: string }> {
  const bad = Object.keys(files).find(f => conflicted(files[f])); if (bad) return { error: `There is still a conflict in ${bad}.` };
  const r = await runTests({ tests: [{ name: "night", body: "return await launchNight()" }] }, joined(files), { help: LAUNCH, seconds: 9 }), x = r.results[0];
  return x?.ok ? { night: x.value as Night } : { error: r.error ?? x?.error ?? "The shop did not open." };
}

export function TeamCode({ s, act, desk, onBring, sent }: { s: StudentState; act: Act; desk: Desk; onBring?: Bring; sent: boolean }) {
  const git = s.git!, [play, setPlay] = useState(""), [mine, setMine] = useState<{ night?: Night; error?: string } | null>(null), [err, setErr] = useState(""), [file, setFile] = useState(""), own = trackOf(s.track)!, night = git.main.night as Night | null, merged = TRACKS.filter(t => git.branches.some(b => b.track === t.id && b.merged)).length;
  const main = async () => { setPlay("main"); setErr(""); const r = await playNight(git.main.files); if (r.night) await act("night", { main: git.main.id, result: r.night }); else setErr(r.error!); setPlay(""); };
  const here = async () => { setPlay("desk"); setMine(await playNight(desk.files)); setPlay(""); };
  const shown = git.clash[0] ?? file, touched = [...new Set([...git.staged, ...git.loose])];
  return <div className="stack codeside">
    <section className="card stack night"><div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><div className="grow"><h2>Launch night on main</h2><p className="small soft">{night ? nightGood(night) ? "Everything holds. Now argue about the numbers below." : "This is what happens with the code all of you have in main." : merged ? "main has changed. Nobody has played launch night on this version yet." : "main still has the old code of the shop. Play it once, so you see what you are up against."}</p></div><button className="btn" disabled={!!play} onClick={main}><Moon aria-hidden /> {play === "main" ? "The night is running" : night ? "Play it again" : "Play launch night"}</button></div>
      {err && <p className="err small" role="alert">main does not run. {err}</p>}
      {night && <NightView night={night} onBring={onBring} />}</section>

    <section className="stack" style={{ gap: 10 }}><h2>The branches</h2><p className="small soft">Read a branch before you merge it. Press a line to talk about it.</p>
      {TRACKS.flatMap(t => { const all = git.branches.filter(b => b.track === t.id); return all.length ? all.map(b => <BranchCard key={b.name} b={b} me={b.by === s.me.id} onBring={onBring} />) : [<div key={t.id} className="branch6 wait"><GitBranch aria-hidden /><span className="grow"><b>{t.branch}</b> <span className="soft small">{whoHas(s, t.id)} {s.lanes.some(l => l.id === t.id && l.by === s.me.id) ? "have" : "has"} not pushed it yet</span></span></div>]; })}
      {git.branches.filter(b => !b.track).map(b => <BranchCard key={b.name} b={b} me={b.by === s.me.id} onBring={onBring} />)}</section>

    {!sent && <section className="stack" style={{ gap: 12 }}><h2>Your desk</h2>
      {git.clash.length > 0 && <div className="note clash7"><TriangleAlert aria-hidden /><p><b>Two people changed the same lines.</b> Git does not know who is right, so you decide. Open {git.clash.join(" and ")}, keep the lines you want, and delete the three marker lines. Talk to the person who wrote the other half first.</p></div>}
      <Term git={git} desk={desk} next={git.next.merge} title="Your terminal" onRan={() => setMine(null)} />
      <div className="tabs4" role="group" aria-label="Files on your desk">{Object.keys(desk.files).sort((a, b) => Number(b === own.file) - Number(a === own.file) || a.localeCompare(b)).map(f => <button key={f} aria-pressed={shown === f} className={git.clash.includes(f) ? "hot" : ""} onClick={() => setFile(shown === f && !git.clash.length ? "" : f)}>{f}{touched.includes(f) && <i aria-label="changed" />}</button>)}</div>
      {shown && desk.files[shown] !== undefined && <Editor key={shown} file={shown} label="On your desk" value={desk.files[shown]} onChange={v => desk.write(shown, v)} rows={12} mark={mark(desk.files[shown])} note={conflicted(desk.files[shown]) ? "Conflict" : git.on} />}
      <div className="row"><button className="btn alt sm" disabled={!!play} onClick={here}>{play === "desk" ? "The night is running" : "Try launch night on my desk"}</button><span className="small soft grow">Only you see this one. It uses the files as they are here, on {git.on}.</span></div>
      {mine && <div className="card stack"><div className="row"><b className="grow">On your desk, not in main yet</b><button className="ico slim" aria-label="Close" onClick={() => setMine(null)}><X aria-hidden /></button></div>{mine.error ? <p className="err small">{mine.error}</p> : <NightView night={mine.night!} was={night} onBring={onBring} />}</div>}</section>}

    <details><summary>What happened to main so far</summary><ul className="glog">{git.main.log.map(c => <li key={c.id}><code>{c.id.slice(0, 7)}</code> {c.text} <span className="soft small">{c.name}</span></li>)}</ul></details>
  </div>;
}
// the half between the markers that belongs to somebody else is easy to miss, so all of it is coloured
const mark = (code: string) => { let on = false; const hot = code.split("\n").map(l => { if (/^<{7}/.test(l)) on = true; const x = on; if (/^>{7}/.test(l)) on = false; return x; }); return (n: number) => (hot[n - 1] ? "clash" : ""); };

export function NightView({ night, was, onBring }: { night: Night; was?: Night | null; onBring?: Bring }) {
  return <><ul className="checks8">{CHECKS.map(c => { const ok = c.ok(night), say = c.say(night); return <li key={c.id} className={ok ? "ok" : "no"}>{ok ? <Check aria-hidden /> : <X aria-hidden />}<span className="grow"><b>{c.name}</b> <span className="small">{say}</span></span>{!ok && onBring && <button className="link small" onClick={() => onBring({ title: c.name, body: `Launch night says: ${say}` })}>Talk about it</button>}</li>; })}</ul>
    <h3 className="debate">Worth a discussion</h3><div className="nums9">{TALK_ABOUT.map(t => <button key={t.id} disabled={!onBring} title="Talk about it" onClick={() => onBring?.({ title: t.name, body: t.say(night) })}><b>{t.say(night)}</b>{was && was[t.id] !== night[t.id] && <small>was {t.say(was)}</small>}<span>{t.name}</span></button>)}</div></>;
}

function BranchCard({ b, me, onBring }: { b: BranchView; me: boolean; onBring?: Bring }) {
  const [open, setOpen] = useState(false), t = TRACKS.find(x => x.id === b.track);
  return <article className={`branch6 ${b.merged ? "in" : ""} ${open ? "open" : ""}`}><button className="bhead" aria-expanded={open} onClick={() => setOpen(!open)}>{b.merged ? <GitMerge aria-hidden /> : <GitBranch aria-hidden />}<span className="grow"><b>{b.name}</b> <span className="soft small">{me ? "yours" : b.who.replace(" (AI)", "")}</span><br /><span className="small">{b.text}</span></span><span className={`tag ${b.merged ? "good" : "sun"}`}>{b.merged ? "In main" : "Not merged"}</span><ChevronDown aria-hidden className="chev" /></button>
    {open && <div className="stack bbody">{t && <p className="small soft">{t.job}</p>}{b.files.map(f => <Diff key={f.file} f={f} onBring={onBring} />)}{!b.files.length && <p className="small">Nothing is different from main.</p>}</div>}</article>;
}
function Diff({ f, onBring }: { f: BranchView["files"][number]; onBring?: Bring }) {
  const [all, setAll] = useState(false), lines = diff(f.before, f.after), near = lines.map((_, i) => lines.slice(Math.max(0, i - 2), i + 3).some(l => l.k !== "same")); let n = 0;
  return <figure className="ed gdiff"><figcaption><b>{f.file}</b><button className="link small" onClick={() => setAll(!all)}>{all ? "Only what changed" : "The whole file"}</button></figcaption><div className="dlines">{lines.map((l, i) => {
    if (l.k !== "minus") n++; const no = l.k === "minus" ? "" : n; if (!all && !near[i]) return near[i - 1] || i === 0 ? <div key={i} className="gap3">…</div> : null;
    return <button key={i} type="button" className={l.k} disabled={!onBring || !l.t.trim()} title={onBring && l.t.trim() ? "Talk about this line" : undefined} onClick={() => onBring?.({ title: `${f.file}${no ? `, line ${no}` : ", the old code"}`, body: l.t.trim() })}><i>{no}</i><span>{l.k === "plus" ? "+ " : l.k === "minus" ? "- " : "  "}{paint(l.t)}</span>{onBring && l.t.trim() && <MessageCircle aria-hidden />}</button>; })}</div></figure>;
}
