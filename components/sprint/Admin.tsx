"use client";
import { useCallback, useEffect, useState } from "react";
import type { AdminPerson, AdminState, AdminTeam } from "@/lib/sprint/admin";
import { CHAPTERS, DAY1_STEPS, DRILLS, INCIDENT, LAB, MORE_ASK, ROAD_QUIZ_ASK, TASKS, caseById } from "@/lib/sprint/content";
import type { Metrics } from "@/lib/sprint/metrics";
import type { Idea, Msg, Trial } from "@/lib/sprint/types";
import { Mark } from "./Brand";
import { Board as Whiteboard } from "./Board";
import { Face, hue, initials } from "./bits";
import { ReportBody } from "./Day3";
import { taskName } from "./Tasks";
import { NightView } from "./Code";
import { VERDICT } from "./Trials";
import { trackOf, TRACKS, type Night } from "@/lib/sprint/build";
import "./sprint.css";

type Call = (type: string, input?: object) => Promise<boolean>;
const MEASURES = [["diagnosis", "Finds problems"], ["requirements", "Asks the owner"], ["thinking", "Design thinking"], ["synergy", "Works with others"], ["execution", "Delivers"]] as const;
const LEVEL = ["No real attempt", "Surface", "Explains the cause", "Goes further"];
const KIND: Record<string, string> = { edge_case: "Edge case", architecture: "Architecture", question: "Question", delegate: "Hands it over" };
const clock = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const took = (s: number) => (s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`);
const Score = ({ v }: { v: number | null }) => v === null ? <span className="soft">Not yet</span> : <div className="score"><span style={{ width: 26 }}>{v}</span><div className="m"><i style={{ width: `${v}%` }} /></div></div>;

function where(p: AdminState["people"][number], day: number) {
  if (!p.joined) return "Not joined";
  if (p.hasReport) return "Finished";
  if (day === 3 && (p.done3 || TASKS.some(t => t.id === p.step) || p.step === "incident")) return `Day 3, ${p.done3} of 4 done`;
  if (p.designDone) return "Day 2, team room";
  if (p.asked) return `Day 2, ${p.asked} questions asked`;
  const c = CHAPTERS.find(x => (x.steps as readonly string[]).includes(p.step)), n = `${p.done1} of ${DAY1_STEPS.length - 1} exercises`;
  return p.wrapped ? `Day 1 finished, ${n}` : c ? `Day 1, ${c.name.toLowerCase()} (${n})` : "Day 1, reading the first page";
}

export default function Admin() {
  const [s, setS] = useState<AdminState | null>(null), [locked, setLocked] = useState(false), [err, setErr] = useState(""), [person, setPerson] = useState(""), [team, setTeam] = useState(""), [tick, setTick] = useState(0);
  const load = useCallback(async () => { try { const r = await fetch("/api/admin", { cache: "no-store" }); if (r.status === 401) setLocked(true); else if (r.ok) { setS(await r.json()); setLocked(false); } } catch { /* next poll tries again */ } }, []);
  useEffect(() => { const a = setTimeout(load, 0), t = setInterval(() => { if (!document.hidden) { void load(); setTick(n => n + 1); } }, 5000); return () => { clearTimeout(a); clearInterval(t); }; }, [load]);
  const call: Call = useCallback(async (type, input = {}) => {
    setErr("");
    try { const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, type }) }), v = await r.json(); if (!r.ok) { setErr(v.error); return false; } } catch { setErr("You seem to be offline. Try again."); return false; }
    await load(); setTick(n => n + 1); return true;
  }, [load]);
  const go = (p: string, t: string) => { setPerson(p); setTeam(t); window.scrollTo(0, 0); };
  return <div className="lx con"><header className="top"><button className="brand" onClick={() => go("", "")}><Mark /></button><span className="soft">Company side</span></header>
    <main className="adm">{err && <p className="err" role="alert">{err}</p>}
      {locked ? <SignIn call={call} /> : !s ? <p className="soft">Loading</p> : person ? <PersonPage key={person} id={person} s={s} tick={tick} call={call} go={go} /> : team ? <TeamPage key={team} id={team} tick={tick} go={go} /> : <Board s={s} call={call} go={go} />}</main></div>;
}
function SignIn({ call }: { call: Call }) {
  const [v, setV] = useState("");
  return <form className="card stack" style={{ maxWidth: 420 }} onSubmit={e => { e.preventDefault(); void call("signin", { password: v }); }}><h1>Company sign in</h1><label>Password<input className="field" type="password" autoComplete="current-password" value={v} onChange={e => setV(e.target.value)} /></label><div><button className="btn" disabled={!v}>Sign in</button></div></form>;
}
type Go = (person: string, team: string) => void;
function CopyLink({ token }: { token: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn alt sm" onClick={async () => { await navigator.clipboard.writeText(`${location.origin}/join/${token}`); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? "Copied" : "Copy invite link"}</button>;
}
function Board({ s, call, go }: { s: AdminState; call: Call; go: Go }) {
  const [name, setName] = useState("");
  const waiting = s.people.filter(p => p.waiting);
  return <>
    <div className="row"><h1 className="grow">Teams</h1><form className="row" onSubmit={async e => { e.preventDefault(); if (await call("addTeam", { name })) setName(""); }}><input className="field" style={{ width: 200 }} aria-label="Team name" placeholder="Team name" value={name} onChange={e => setName(e.target.value)} /><button className="btn" disabled={!name.trim()}>Add a team</button></form></div>
    {!s.ai && <p className="err">AI is off because no ANTHROPIC_API_KEY is set. The mentor and the owner use simple built in replies, and answers are only checked for key words.</p>}
    {waiting.length > 0 && <p className="card">Waiting for a person to answer: {waiting.map(p => <button key={p.id} className="link" style={{ marginLeft: 10 }} onClick={() => go(p.id, "")}>{p.name}</button>)}</p>}
    {!s.teams.length && <p className="card">No teams yet. Add one, then add 3 or 4 students and send each their own invite link.</p>}
    {s.teams.map(t => { const ps = s.people.filter(p => p.teamId === t.id); return <section key={t.id} className="card stack">
      <div className="row"><h2 className="grow"><button className="link" onClick={() => go("", t.id)}>{t.name}</button></h2>{t.sent && <span className="tag good">Solution sent</span>}<div className="steps3" role="group" aria-label="Open day">{[1, 2, 3].map(d => <button key={d} aria-pressed={t.day === d} onClick={() => call("day", { team: t.id, day: d })}>Day {d}</button>)}</div></div>
      {ps.length > 0 && <div className="tw"><table><thead><tr><th>Student</th><th>Where they are</th>{MEASURES.map(([k, l]) => <th key={k}>{l}</th>)}<th>Overall</th><th /></tr></thead><tbody>{ps.map((p, i) => <tr key={p.id}><td><div className="row" style={{ flexWrap: "nowrap" }}><Face name={p.name} i={i} on={p.online} /><button className="link" onClick={() => go(p.id, "")}>{p.name}</button></div></td><td className="small">{where(p, t.day)}{p.offer && <><br /><span className="tag sun">Invited to real work</span></>}</td>{MEASURES.map(([k]) => <td key={k}><Score v={p.metrics[k]} /></td>)}<td><b>{p.metrics.readiness ?? ""}</b></td><td>{!p.joined && <CopyLink token={p.token} />}</td></tr>)}</tbody></table></div>}
      <AddPeople team={t.id} call={call} empty={!ps.length} />
    </section>; })}
    {s.teams.length > 0 && <p className="soft small">Scores run from 0 to 100 and are simple sums of what each student did. Open a student to see what is behind them. The overall number appears once all five exist. Use it to decide who to read first, not who to pick.</p>}
  </>;
}
function AddPeople({ team, call, empty }: { team: string; call: Call; empty: boolean }) {
  const [v, setV] = useState("");
  return <form className="row" onSubmit={async e => { e.preventDefault(); if (await call("addPeople", { team, names: v })) setV(""); }}><input className="field grow" style={{ maxWidth: 420 }} aria-label="Student names" placeholder={empty ? "Student names, separated by commas" : "Add another student"} value={v} onChange={e => setV(e.target.value)} /><button className="btn alt" disabled={!v.trim()}>Add</button></form>;
}

const Bubble = ({ m, tag }: { m: { author: string; text: string; at: number; role: string }; tag?: React.ReactNode }) => <div style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}><div className="row small"><b>{m.author}</b><span className="soft">{clock(m.at)}</span>{tag}</div><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.text}</p></div>;
function PersonPage({ id, s, tick, call, go }: { id: string; s: AdminState; tick: number; call: Call; go: Go }) {
  const [d, setD] = useState<AdminPerson | null>(null), [tab, setTab] = useState("over");
  useEffect(() => { let live = true; fetch(`/api/admin?person=${id}`, { cache: "no-store" }).then(r => (r.ok ? r.json() : null)).then(v => { if (live && v) setD(v); }).catch(() => {}); return () => { live = false; }; }, [id, tick]);
  if (!d) return <p className="soft">Loading</p>;
  const t = s.teams.find(x => x.id === d.teamId), of = (th: string) => d.messages.filter(m => m.thread === th);
  return <>
    <div className="row"><div className="grow"><button className="link small" onClick={() => go("", "")}>All teams</button><h1 style={{ marginTop: 6 }}>{d.name}</h1><p className="soft"><button className="link" onClick={() => go("", d.teamId)}>{t?.name}</button>. {d.online ? "Here now" : d.lastSeen ? `Last seen at ${clock(d.lastSeen)}` : "Has not joined yet"}</p></div><CopyLink token={d.token} /></div>
    <div className="steps3">{[["over", "Overview"], ["d1", "Day 1"], ["d2", "Day 2"], ["d3", "Day 3"], ["log", "Everything"]].map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
    <div className="cols"><div className="stack">
      {tab === "over" && <Overview d={d} m={d.metrics} call={call} />}
      {tab === "d1" && <DayOne d={d} />}
      {tab === "d2" && <><section className="card stack"><h2>What they got out of the owner</h2><p>{d.metrics.detail.requirements}</p><ul>{d.allFacts.map(f => { const hit = d.facts.find(x => x.fact === f.id), given = hit?.via === "mentor", q = hit && !given && of("client").find(m => m.id === hit.message_id); return <li key={f.id} style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}><span className={`tag ${given ? "sun" : hit ? "good" : ""}`}>{given ? "The mentor filled it in" : hit ? "Found" : "Missed"}</span> {f.name}{q && <><br /><span className="soft small">Asked at {clock(q.at)}: {q.text}</span></>}</li>; })}</ul></section>
        <Slid d={d} /><Kept d={d} />
        <section className="card"><details><summary>The whole call</summary>{of("client").map(m => <Bubble key={m.id} m={m} />)}</details>{d.pad.length > 0 && <details><summary>Their notebook</summary><ul>{d.pad.map((n, i) => <li key={i} style={{ paddingTop: 6 }}>{n.topic && <b>{n.topic}. </b>}{n.head ? <b>{n.text}</b> : n.text}{n.help && <span className="soft small"> (finished with help)</span>}</li>)}</ul></details>}{d.notes && <><p style={{ marginTop: 12 }}><b>What they think is going on</b></p><blockquote>{d.notes}</blockquote></>}</section>
        <section className="card stack"><h2>How they shaped their solution</h2><p>{d.metrics.detail.thinking}</p><div className="row">{Object.entries(d.metrics.kinds).map(([k, n]) => <span key={k} className={`tag ${k === "delegate" ? "hot" : k === "edge_case" ? "good" : ""}`}>{KIND[k]}: {n}</span>)}</div>{of("builder").map(m => <Bubble key={m.id} m={m} tag={m.role === "student" && <span className={`tag ${m.meta.kind === "delegate" ? "hot" : ""}`}>{KIND[String(m.meta.kind)]}</span>} />)}</section>
        <Tested d={d} />{d.design && <section className="card stack"><h2>Their own design</h2>{d.designWhy && <blockquote>{d.designWhy}</blockquote>}<Whiteboard doc={d.design} /></section>}<TheirPart d={d} /></>}
      {tab === "d3" && <DayThree d={d} />}
      {tab === "log" && <Everything d={d} />}
    </div>
    <aside className="stack"><StepIn d={d} call={call} /><FastTrack d={d} call={call} /><Note d={d} call={call} /></aside></div>
  </>;
}
const GOT = { caught: ["Written down", "good"], wrong: ["Written down wrong", "hot"], missed: ["Not in their notes", ""] } as const;
// Attention to detail: what the owner told them, next to what they wrote.
function Kept({ d }: { d: AdminPerson }) {
  const k = d.answers.find(a => a.step === "notes")?.data as { facts: { id: string; name: string; got: keyof typeof GOT; words: string }[]; helped: number; lines: number } | undefined; if (!k) return null;
  return <section className="card stack"><h2>What they wrote down</h2><p className="soft">They took their own notes, {k.lines} lines. {k.helped ? `${k.helped} of them ${k.helped === 1 ? "was" : "were"} finished with help.` : "They did not ask for help with any of them."}</p><ul>{k.facts.map(f => <li key={f.id} style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}><span className={`tag ${GOT[f.got][1]}`}>{GOT[f.got][0]}</span> {f.name}{f.words && <><br /><span className="soft small">In their words: {f.words}</span></>}</li>)}</ul></section>;
}
function Overview({ d, m, call }: { d: AdminPerson; m: Metrics; call: Call }) {
  const [busy, setBusy] = useState(false);
  return <><section className="card stack"><div className="row"><h2 className="grow">What they showed</h2>{m.readiness !== null && <span><span className="big">{m.readiness}</span> <span className="soft">overall</span></span>}</div>{MEASURES.map(([k, l]) => <div key={k} style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}><div className="row"><b className="grow">{l}</b><div style={{ width: 170 }}><Score v={m[k]} /></div></div>{m[k] !== null && <p className="soft">{m.detail[k]}</p>}</div>)}</section>
    {d.report ? <section className="card stack"><div className="row"><span className="grow soft">The student sees this report</span><button className="btn alt sm" disabled={busy} onClick={async () => { setBusy(true); await call("rewrite", { person: d.id }); setBusy(false); }}>{busy ? "Writing" : "Write it again"}</button></div><ReportBody r={d.report} /></section> : <p className="card soft">The report is written when they finish Day 3.</p>}</>;
}
const Lv = ({ n }: { n: number | null }) => n === null ? null : <span className={`tag ${n >= 2 ? "good" : "hot"}`}>{LEVEL[n]}</span>;
const Open = ({ d, step, ask }: { d: AdminPerson; step: string; ask: string }) => <>{d.answers.filter(a => a.step === step).map(a => <div key={a.attempt} className="stack" style={{ gap: 6 }}><div className="row small"><b>{a.attempt === 1 ? ask : a.attempt === 2 ? "After the mentor pushed back" : "After a second push"}</b><Lv n={a.level} /><span className="soft">{took(a.seconds)}</span></div><blockquote>{String(a.data.text)}</blockquote><p className="soft small">{a.note}</p></div>)}</>;
// the code they wrote in small steps, and how much help they took
const Wrote = ({ d, ch }: { d: AdminPerson; ch: string }) => <>{DRILLS.filter(x => x.id.startsWith(`${ch}.`)).map(x => { const a = d.answers.find(y => y.step === x.id), w = a?.data as { code?: string; shown?: number; alone?: boolean } | undefined; return a && w?.code ? <details key={x.id}><summary>{x.title}: {a.note}</summary><p className="soft small" style={{ paddingTop: 8 }}>{w.alone ? "Written without the small steps." : w.shown ? `Asked to see ${w.shown} ${w.shown === 1 ? "line" : "lines"} before writing.` : "Never asked to see a line."}</p><pre>{w.code}</pre></details> : null; })}</>;
function DayOne({ d }: { d: AdminPerson }) {
  const get = (s: string) => d.answers.filter(a => a.step === s), lab = get("lab.tune")[0]?.data as { perAccount: number; perAddress: number; shared: boolean; buyersBlocked: number; botsThrough: number; tries: number } | undefined;
  return <>{d.marks.length > 0 && <section className="card stack"><h2>What they marked on the pages</h2><p className="soft">Their own highlights and notes, {d.marks.filter(m => m.note).length} with a note. The mentor never writes these for them.</p><ul>{d.marks.map(m => <li key={m.id} style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}><span className="soft small">{CHAPTERS.find(c => c.id === m.ch)?.short}{m.msg ? ", kept an answer of the mentor here" : ""}</span><br /><span style={{ background: "#ffe6d8" }}>{m.text}</span>{m.note && <p style={{ paddingTop: 4, whiteSpace: "pre-wrap" }}>{m.note}</p>}</li>)}</ul></section>}{CHAPTERS.filter(c => c.id !== "lab").map(c => { const spot = get(`${c.id}.spot`)[0]?.data as { found: { name: string; shown?: boolean }[]; misses: number; firstHit?: number } | undefined, quiz = get(`${c.id}.quiz`)[0], kase = caseById(c.id), left = c.steps.filter(x => !d.answers.some(a => a.step === x && a.data.done));
    const talk = d.messages.filter(m => m.thread === "mentor" && String(m.meta.step).startsWith(`${c.id}.`) && m.meta.free);
    return <section key={c.id} className="card stack"><h2>{c.name}</h2>
    {left.length > 0 && <p className="soft">{left.length === c.steps.length ? "No exercise finished yet" : `Not finished: ${left.map(x => taskName(x).toLowerCase()).join(", ")}`}</p>}
    {spot && <p>{spot.firstHit !== undefined ? `First problem found after ${took(spot.firstHit)}.` : "Did not find one alone."} Wrong guesses: {spot.misses}.<br /><span className="soft">{spot.found.map(f => `${f.name}${f.shown ? " (shown by the mentor)" : ""}`).join(". ")}</span></p>}
    {quiz && <p><span className={`tag ${quiz.data.right ? "good" : "hot"}`}>Prediction</span> {(kase?.quiz ?? ROAD_QUIZ_ASK).options[Number(quiz.data.pick)]}. {quiz.note}</p>}
    <Open d={d} step={`${c.id}.why`} ask={kase?.why ?? MORE_ASK[`${c.id}.why`]} />{kase && <Open d={d} step={`${c.id}.deeper`} ask={kase.deeper} />}
    <Wrote d={d} ch={c.id} />
    {talk.length > 0 && <details><summary>What they and the mentor said on this page ({talk.length})</summary>{talk.map(m => <Bubble key={m.id} m={m} tag={m.meta.sel ? <span className="tag">About: {String(m.meta.sel).slice(0, 60)}</span> : m.meta.drew ? <span className="tag">With a drawing</span> : undefined} />)}</details>}</section>; })}
    <section className="card stack"><h2>{LAB.title}</h2>{lab ? <><p>{lab.perAccount || "No"} a minute for one account, {lab.perAddress || "no limit"} for one address, {lab.shared ? "one shared count" : "each server counts alone"}. Blocked {lab.buyersBlocked}% of buyers and let {lab.botsThrough}% of bots in, after {lab.tries} runs.</p><Open d={d} step="lab.defend" ask={LAB.defend} /></> : <p className="soft">Not started</p>}<Wrote d={d} ch="lab" /></section></>;
}
const SLID = { nudge: "To help", deeper: "To go further", well: "Praise" } as const;
function Slid({ d }: { d: AdminPerson }) {
  if (!d.slips.length) return null;
  return <section className="card stack"><h2>Notes the mentor slid over</h2><p className="soft">These are hints for a student who is stuck, and harder questions for one who does well.</p><ul>{d.slips.map(x => <li key={x.id} style={{ padding: "7px 0", borderTop: "1px solid var(--border)" }}><span className={`tag ${x.kind === "nudge" ? "sun" : "good"}`}>{SLID[x.kind]}</span> {x.text} <span className="soft small">{clock(x.at)}</span></li>)}</ul></section>;
}
function TheirPart({ d }: { d: AdminPerson }) {
  const t = trackOf(d.track), b = d.answers.find(a => a.step === "build")?.data as { file: string; code: string; passed: string[]; total: number; tries: number; extra: boolean; done: boolean } | undefined, git = d.events.filter(e => e.kind === "git"); if (!t) return null;
  return <section className="card stack"><h2>Their part of the solution</h2><p><b>{t.name}</b>, in {t.file}. {t.job} {d.code ? d.code.merged.includes(t.id) ? <span className="tag good">In main</span> : <span className="tag sun">Not in main yet</span> : null}</p>
    {b ? <><p>{b.done ? "All of the tests that matter pass" : `${b.passed.filter(x => t.tests.some(y => y.name === x && !y.extra)).length} of ${b.total} tests pass`}, after {b.tries} {b.tries === 1 ? "run" : "runs"}.{b.extra ? " They also did the extra step." : ""}</p><details><summary>Their code when they tested it</summary><pre>{b.code}</pre></details><p className="soft small">Tests run in the student&apos;s browser. Read the code before you trust the number.</p></> : <p className="soft">They have not tested their file yet.</p>}
    {git.length > 0 && <details><summary>What they typed into git, {git.length} commands</summary><ul>{git.map((e, i) => <li key={i} style={{ paddingTop: 6 }}><code>{String(e.data.line)}</code>{e.data.ok === false && <span className="soft small"> (git said no)</span>}</li>)}</ul></details>}</section>;
}
function Tested({ d }: { d: AdminPerson }) {
  const t = d.events.filter(e => e.kind === "trial"); if (!t.length) return null;
  return <section className="card stack"><h2>What they tested</h2><ul>{t.map((e, i) => { const v = VERDICT[e.data.verdict as Trial["verdict"]]; return <li key={i} style={{ padding: "7px 0" }}>{v && <span className={`tag ${v[1]}`}>{v[0]}</span>} {String(e.data.name)}<span className="soft small">{e.data.id === "own" ? ", their own idea" : ""}{e.step === "room" ? ", with the team" : ""}</span></li>; })}</ul></section>;
}
function DayThree({ d }: { d: AdminPerson }) {
  const inc = d.answers.find(a => a.step === "incident"), x = inc?.data as { diagnosis: string; actions: { name: string; result: string; seconds: number }[]; lost?: number } | undefined, msg = d.answers.find(a => a.step === "message");
  const looked = d.events.filter(e => e.kind === "panel").map(e => INCIDENT.panels.find(p => p.id === e.data.what)?.name);
  return <>{TASKS.map(t => { const a = d.answers.find(y => y.step === t.id), runs = d.events.filter(e => e.kind === "run" && e.step === t.id); return <section key={t.id} className="card stack"><h2>{t.title}</h2>{a ? <><p>{(a.data.passed as string[]).length} of {String(a.data.total)} tests passed in {took(a.seconds)}, after {runs.length} runs. {a.note}</p><details><summary>Their code</summary><pre>{String(a.data.code)}</pre></details><p className="soft small">Tests run in the student&apos;s browser. Read the code before you rely on the result.</p></> : <p className="soft">{runs.length ? `Working on it, ${runs.length} runs so far` : "Not started"}</p>}</section>; })}
    <section className="card stack"><h2>The outage</h2>{x ? <>{looked.length > 0 && <p>Looked at: {looked.join(", then ")}.</p>}<div className="row"><b>Their diagnosis</b><Lv n={inc!.level} /></div><blockquote>{x.diagnosis}</blockquote><p className="soft small">{inc!.note}</p>{x.actions.map((a, i) => <p key={i}><b>{a.name}</b> after {took(a.seconds)}. <span className="soft">{a.result}</span></p>)}</> : <p className="soft">Not started</p>}</section>
    {msg && <section className="card stack"><div className="row"><h2>Message to the owner</h2><Lv n={msg.level} /></div><blockquote>{String(msg.data.text)}</blockquote><p className="soft small">{msg.note}</p></section>}</>;
}
const VERB: Record<string, string> = { join: "Joined and agreed to be recorded", open: "Opened", spot: "Tapped a line", lab: "Ran launch night", try: "Tried", panel: "Looked at", run: "Ran the tests", trial: "Tested", edit: "Edited the design by hand" };
function Everything({ d }: { d: AdminPerson }) {
  const what = (e: AdminPerson["events"][number]) => e.kind === "spot" ? `line ${e.data.line}, ${e.data.hit ? "a real problem" : "not a problem"}` : e.kind === "trial" ? `${e.data.name} (${VERDICT[e.data.verdict as Trial["verdict"]]?.[0] ?? ""})` : e.kind === "run" ? `${e.data.passed} of ${e.data.total} passed` : e.kind === "lab" ? `${e.data.buyersBlocked}% of buyers blocked, ${e.data.botsThrough}% of bots in` : String(e.data.what ?? "");
  const all = [...d.events.map(e => ({ at: e.at, a: VERB[e.kind] ?? e.kind, b: [e.step.replace(".", ", "), what(e)].filter(Boolean).join(": ") })), ...d.messages.map(m => ({ at: m.at, a: m.role === "student" ? `Wrote to the ${{ mentor: "mentor", client: "owner", builder: "pencil, to change the design", team: "team" }[m.thread]}` : `${m.author} wrote`, b: m.text }))].sort((x, y) => x.at - y.at);
  return <section className="card"><h2>Everything, in order</h2><div className="tw"><table><tbody>{all.map((x, i) => <tr key={i}><td className="soft small">{clock(x.at)}</td><td style={{ whiteSpace: "nowrap", verticalAlign: "top" }}>{x.a}</td><td>{x.b}</td></tr>)}</tbody></table></div></section>;
}
function StepIn({ d, call }: { d: AdminPerson; call: Call }) {
  const [t, setT] = useState(""), [by, setBy] = useState(""), talk = d.messages.filter(m => m.thread === "mentor").slice(-3);
  return <section className="card stack"><h2>Step in as mentor</h2><p className="soft small">{d.human ? "You have taken over. The AI mentor stays quiet when they ask something. It still answers their case explanations." : "The AI mentor is leading. You can add a message, or take over the questions."}</p>
    {talk.length > 0 && <div className="small">{talk.map(m => <Bubble key={m.id} m={m} />)}</div>}
    <input className="field" aria-label="Your name for the student" placeholder="Your name or role" value={by} onChange={e => setBy(e.target.value)} />
    <textarea className="field" rows={3} aria-label="Message" placeholder={`Write to ${d.name.split(" ")[0]}`} value={t} onChange={e => setT(e.target.value)} />
    <div className="row"><button className="btn sm" disabled={!t.trim()} onClick={async () => { if (await call("speak", { person: d.id, text: t, author: by })) setT(""); }}>Send</button><button className="btn alt sm" onClick={() => call("human", { person: d.id, on: !d.human })}>{d.human ? "Give back to the AI" : "Take over"}</button></div></section>;
}
function FastTrack({ d, call }: { d: AdminPerson; call: Call }) {
  const [f, setF] = useState({ title: "", what: "", contact: "" }), [open, setOpen] = useState(false);
  if (d.offer) return <section className="card stack" style={{ background: "#fdf6e6" }}><h2>Invited to real work</h2><p><b>{d.offer.title}</b><br />{d.offer.what}<br />With {d.offer.contact}</p><div><button className="btn alt sm" onClick={() => call("offer", { person: d.id, remove: true })}>Take it back</button></div></section>;
  return <section className="card stack"><h2>Invite to real work</h2><p className="soft small">For students you want beside your own team. They see the invitation on their report page.</p>{!open ? <div><button className="btn sm" onClick={() => setOpen(true)}>Invite {d.name.split(" ")[0]}</button></div> : <><label>The work<input className="field" value={f.title} placeholder="A feature or fix you are building" onChange={e => setF({ ...f, title: e.target.value })} /></label><label>What they will do<textarea className="field" rows={3} value={f.what} onChange={e => setF({ ...f, what: e.target.value })} /></label><label>Who they work with<input className="field" value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })} /></label><div className="row"><button className="btn sm" onClick={async () => { if (await call("offer", { person: d.id, ...f })) setOpen(false); }}>Send the invitation</button><button className="btn alt sm" onClick={() => setOpen(false)}>Cancel</button></div></>}</section>;
}
function Note({ d, call }: { d: AdminPerson; call: Call }) {
  const [t, setT] = useState(d.adminNote);
  return <section className="card stack"><h2>Private note</h2><textarea className="field" rows={4} aria-label="Private note" placeholder="Only your team sees this" value={t} onChange={e => setT(e.target.value)} /><div><button className="btn alt sm" disabled={t === d.adminNote} onClick={() => call("note", { person: d.id, text: t })}>Save</button></div></section>;
}

// ── The team: who said what, and how ideas moved
const DID = { raised: "raised it", built_on: "built on it", challenged: "challenged it" };
function TeamPage({ id, tick, go }: { id: string; tick: number; go: Go }) {
  const [d, setD] = useState<AdminTeam | null>(null), [at, setAt] = useState(0);
  useEffect(() => { let live = true; fetch(`/api/admin?team=${id}`, { cache: "no-store" }).then(r => (r.ok ? r.json() : null)).then(v => { if (live && v) setD(v); }).catch(() => {}); return () => { live = false; }; }, [id, tick]);
  if (!d) return <p className="soft">Loading</p>;
  const name = (p: string | null) => d.people.find(x => x.id === p)?.name ?? "Someone", ideas = d.solution?.ideas ?? [];
  const show = (m: number) => { setAt(m); document.getElementById(`m${m}`)?.scrollIntoView({ block: "center" }); };
  return <><div><button className="link small" onClick={() => go("", "")}>All teams</button><h1 style={{ marginTop: 6 }}>{d.name}</h1><p className="row">{d.people.map((p, i) => <button key={p.id} className="link row" onClick={() => go(p.id, "")}><Face name={p.name} i={i} />{p.name}</button>)}</p></div>
    <div className="cols"><div className="stack">
      <section className="card stack"><h2>How ideas moved between them</h2><Graph d={d} ideas={ideas} /></section>
      <section className="card stack"><h2>Where each idea came from</h2>{!ideas.length && <p className="soft">Ideas appear here once the team starts talking.</p>}{ideas.map(i => <div key={i.id} style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}><div className="row"><b className="grow">{i.title}</b><span className={`tag ${i.status === "adopted" ? "good" : i.status === "dropped" ? "hot" : ""}`}>{i.status === "adopted" ? "In the solution" : i.status === "dropped" ? "Turned down" : "Being discussed"}</span></div><p>{i.steps.map((x, n) => <span key={n}>{n > 0 && ", then "}<button className="link" onClick={() => show(x.message)}>{name(x.person)} {DID[x.did]}</button></span>)}</p></div>)}</section>
      {d.solution && d.solution.doc.parts.length > 0 && <section className="card stack"><h2>{d.solution.sentAt ? "What they sent" : "Their solution so far"}</h2>{d.solution.clientReply && <blockquote>{d.solution.clientReply}</blockquote>}<Whiteboard doc={d.solution.doc} /></section>}
      {d.code && <section className="card stack"><h2>Their code together</h2><p>{d.code.merged.length === TRACKS.length ? "All four parts are in main." : `In main: ${TRACKS.filter(t => d.code!.merged.includes(t.id)).map(t => t.file).join(", ") || "nothing yet"}.`}</p>
        {d.code.night ? <><h3>The last launch night they played on it</h3><NightView night={d.code.night as unknown as Night} /></> : <p className="soft">They have not played launch night on this version.</p>}
        <details><summary>What happened to main</summary><ul>{d.code.log.map((c, i) => <li key={i} style={{ paddingTop: 6 }}><span className="soft small">{clock(c.at)}</span> <b>{c.name}.</b> {c.text}</li>)}</ul></details></section>}
      {d.revisions.length > 0 && <section className="card"><h2>How the solution changed</h2>{d.revisions.map(r => <p key={r.version} style={{ padding: "8px 0" }}><span className="soft small">{clock(r.at)}</span> <b>{r.by}.</b> {r.summary}</p>)}</section>}
      {d.canon.length > 0 && <section className="card"><details style={{ border: 0, padding: 0 }}><summary>Extra details the client has made up, kept the same for everyone</summary><ul>{d.canon.map((c, i) => <li key={i} style={{ paddingTop: 8 }}>{c}</li>)}</ul></details></section>}
    </div>
    <section className="card" style={{ maxHeight: "80vh", overflow: "auto", position: "sticky", top: 16 }}><h2>The conversation</h2>{!d.messages.length && <p className="soft">Nobody has written yet.</p>}{d.messages.map(m => { const up = d.messages.find(x => x.id === m.replyTo); return <div key={m.id} id={`m${m.id}`} style={at === m.id ? { background: "#fdf6e6", margin: "0 -10px", padding: "0 10px", borderRadius: 8 } : {}}><Bubble m={{ ...m, text: `${m.role === "test" && m.meta.trial ? `Tested: ${(m.meta.trial as Trial).name}. ` : m.meta.proposal ? "Idea for the board: " : ""}${m.text}` }} tag={up && <button className="link soft" onClick={() => show(up.id)}>to {up.author}</button>} /></div>; })}</section></div></>;
}
function Graph({ d, ideas }: { d: AdminTeam; ideas: Idea[] }) {
  const ps = d.people, W = 560, H = 330, R = 112, pos = ps.map((_, i) => ({ x: W / 2 + R * 1.55 * Math.cos((2 * Math.PI * i) / ps.length - Math.PI / 2), y: H / 2 + R * Math.sin((2 * Math.PI * i) / ps.length - Math.PI / 2) }));
  const edge = new Map<string, { n: number; ideas: number }>(), add = (a: string | null, b: string | null, idea: boolean) => { if (!a || !b || a === b) return; const k = `${a}|${b}`, e = edge.get(k) ?? { n: 0, ideas: 0 }; e.n++; if (idea) e.ideas++; edge.set(k, e); };
  for (const m of d.messages) if (m.role === "student" && m.replyTo) add(m.personId, d.messages.find(x => x.id === m.replyTo)?.personId ?? null, false);
  for (const i of ideas) i.steps.forEach((x, n) => { if (n) add(x.person, i.steps[n - 1].person, true); });
  const at = (id: string) => ps.findIndex(p => p.id === id), rows = [...edge].map(([k, e]) => { const [a, b] = k.split("|"); return { a: at(a), b: at(b), ...e }; }).filter(e => e.a >= 0 && e.b >= 0).sort((x, y) => y.n - x.n);
  if (!rows.length) return <p className="soft">Lines appear when students reply to each other or build on each other&apos;s ideas.</p>;
  return <><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Who responded to whom" style={{ width: "100%", height: "auto" }}><defs><marker id="lxg" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill="#5b6b7b" /></marker></defs>
    {rows.map((e, i) => { const a = pos[e.a], b = pos[e.b], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, c = { x: (a.x + b.x) / 2 - uy * 22, y: (a.y + b.y) / 2 + ux * 22 }; return <path key={i} d={`M${a.x + ux * 28} ${a.y + uy * 28}Q${c.x} ${c.y} ${b.x - ux * 34} ${b.y - uy * 34}`} fill="none" stroke={e.ideas ? "#1a93ac" : "#b9c8d6"} strokeWidth={Math.min(8, 1.5 + e.n)} markerEnd="url(#lxg)" />; })}
    {ps.map((p, i) => <g key={p.id}><circle cx={pos[i].x} cy={pos[i].y} r="25" fill={hue(i)} /><text x={pos[i].x} y={pos[i].y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#0c1b2a">{initials(p.name)}</text><text x={pos[i].x} y={pos[i].y + (pos[i].y < H / 2 - 20 ? -33 : 43)} textAnchor="middle" fontSize="14" fill="#0c1b2a">{p.name}</text></g>)}</svg>
    <p className="soft small">An arrow points to the person being answered. Thicker means more often. Teal means an idea was developed between them.</p>
    <ul>{rows.slice(0, 4).map((e, i) => <li key={i}>{ps[e.a].name} responded to {ps[e.b].name}: {e.n} {e.n === 1 ? "time" : "times"}{e.ideas ? `, ${e.ideas} on an idea` : ""}</li>)}</ul></>;
}
export type { Msg };
