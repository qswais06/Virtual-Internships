"use client";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { INCIDENT, TASKS, type Task } from "@/lib/sprint/content";
import type { Msg, Report, Sketch, StudentState } from "@/lib/sprint/types";
import { lastReply, stepDone, type Props } from "./Day1";
import { Board, sketch } from "./Board";
import { Host } from "./Host";
import { reply, useStory, useVoice } from "./voice";
import { runTests, type Result } from "./runner";

const STEPS = [...TASKS.map(t => ({ id: t.id, name: t.title })), { id: "incident", name: "Launch night" }, { id: "message", name: "Tell the owner" }, { id: "report", name: "Your report" }];
export default function Day3({ s, act, busy }: Props) {
  const first = STEPS.find(x => x.id !== "report" && !stepDone(s, x.id))?.id ?? "report";
  const [at, setAt] = useState(first), task = TASKS.find(t => t.id === at);
  // the incident clock starts when the student opens it, not when the page loads
  useEffect(() => { if (at !== "report" && at !== "incident") void act("open", { step: at }); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const voice = useVoice(), story = useStory(at === "report" ? "message" : at, false), [aside, setAside] = useState<Msg | null>(null), opening = story.before?.[0], done = stepDone(s, at), { play: tell, stop } = voice;
  useEffect(() => { if (opening && at !== "report" && !done) tell([opening]); }, [at, Boolean(opening)]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x: string) => { stop(); setAside(null); setAt(x); };
  const send = async (_: string, text: string) => {
    stop();
    const v = await act("mentor", { step: at, text }); if (!v) return false;
    const m = lastReply(v.state, at); if (m && !s.me.human) { setAside(m); tell(reply(m)); }
    return true;
  };
  const tabs = <div className="steps3">{STEPS.map((x, i) => <button key={x.id} aria-pressed={at === x.id} disabled={STEPS.findIndex(y => y.id === first) < i} onClick={() => go(x.id)}>{(x.id === "report" ? Boolean(s.report) : stepDone(s, x.id)) && <Check aria-hidden />}{x.name}</button>)}</div>;
  if (at === "report") return <main className="stage" style={{ flex: 1 }}><div className="in" style={{ maxWidth: 860 }}>{tabs}<ReportView s={s} act={act} busy={busy} /></div></main>;
  return <div className="film"><main className="stage"><div className="in">{tabs}{aside?.meta.sketch ? <Board frame={sketch(aside.meta.sketch as Sketch)} label={aside.text} /> : null}
    {task && <Coding key={task.id} task={task} s={s} act={act} busy={busy} />}
    {at === "incident" && <Incident s={s} act={act} busy={busy} />}
    {at === "message" && <Tell s={s} act={act} busy={busy} />}
    {stepDone(s, at) && <div><button className="btn" onClick={() => go(STEPS[STEPS.findIndex(x => x.id === at) + 1].id)}>Continue <ArrowRight aria-hidden /></button></div>}
  </div></main><Host s={s} voice={voice} busy={busy} send={send}>{aside && <button className="btn sm" onClick={() => { setAside(null); stop(); }}>Back to my task</button>}</Host></div>;
}
function Coding({ task, s, act, busy }: Props & { task: Task }) {
  const done = s.answers.find(a => a.step === task.id), key = `lx-${s.me.id}-${task.id}`;
  const [code, setCode] = useState(() => (done?.data.code as string) ?? (typeof localStorage === "undefined" ? null : localStorage.getItem(key)) ?? task.starter), [res, setRes] = useState<{ results: Result[]; error?: string } | null>(null), [run, setRun] = useState(false);
  const change = (v: string) => { setCode(v); localStorage.setItem(key, v); };
  const test = async () => { setRun(true); const r = await runTests(task, code); setRes(r); setRun(false); void act("run", { task: task.id, passed: r.results.filter(x => x.ok).length, total: task.tests.length }); return r; };
  return <><h1>{task.title}</h1><div className="card stack"><p>{task.story}</p><ul className="rules">{task.rules.map(r => <li key={r}>{r}.</li>)}</ul></div>
    <textarea className="editor" spellCheck={false} aria-label="Your code" value={code} readOnly={!!done} onChange={e => change(e.target.value)} onKeyDown={e => { if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const t = e.currentTarget, a = t.selectionStart; change(code.slice(0, a) + "  " + code.slice(t.selectionEnd)); requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2)); } }} />
    {!done && <div className="row"><button className="btn alt" disabled={run} onClick={test}>{run ? "Running" : "Run the tests"}</button><button className="btn" disabled={run || !!busy} onClick={async () => { const r = await test(); await act("submitTask", { task: task.id, code, passed: r.results.filter(x => x.ok).map(x => x.name) }); }}>Hand it in</button><span className="soft small">You can hand it in once, also when some tests fail.</span></div>}
    {res?.error && <p className="err">{res.error}</p>}
    {res && res.results.length > 0 && <div className="card">{res.results.map(r => <div key={r.name} className="test"><b className={r.ok ? "ok" : "no"}>{r.ok ? "Pass" : "Fail"}</b><span>{r.name}{r.error && <><br /><span className="soft small">{r.error}</span></>}</span></div>)}</div>}
    {done && !res && <p className="card">Handed in with {(done.data.passed as string[]).length} of {String(done.data.total)} tests passing.</p>}</>;
}
type Action = { id: string; name: string; result: string; good: number; seconds: number };
function Incident({ s, act, busy }: Props) {
  const a = s.answers.find(x => x.step === "incident"), d = a?.data as { diagnosis?: string; actions?: Action[]; done?: boolean; lost?: number; cause?: string } | undefined;
  const startKey = `lx-${s.me.id}-incident`;
  const [start, setStart] = useState<number | null>(() => Number(localStorage.getItem(startKey)) || null), [now, setNow] = useState(() => Date.now()), [open, setOpen] = useState(""), [t, setT] = useState("");
  useEffect(() => { if (!start || d?.done) return; const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, [start, d?.done]);
  if (!start && !a) return <div className="stack"><h1>Launch night is live tonight</h1><p>Your team&apos;s fix shipped. The doors open at 20:00. When you press start, the clock runs and orders are lost until you stop the problem.</p><p className="soft">Look around first, say what you think is wrong, then act. Adding things is not always helping.</p><div><button className="btn" onClick={() => { const n = Date.now(); localStorage.setItem(startKey, String(n)); setStart(n); setNow(n); void act("open", { step: "incident" }); }}>Start launch night</button></div></div>;
  const lost = d?.done ? d.lost ?? 0 : start ? Math.max(0, Math.floor((now - start) / 1000)) * INCIDENT.lostPerSecond : 0, p = INCIDENT.panels.find(x => x.id === open);
  return <><div className="row"><div className="grow"><h1>{INCIDENT.title}</h1><p>{INCIDENT.story}</p></div><div><span className="big no">{lost}</span><br /><span className="soft">orders lost</span></div></div>
    <div className="steps3">{INCIDENT.panels.map(x => <button key={x.id} aria-pressed={open === x.id} onClick={() => { setOpen(x.id); if (!d?.done) void act("look", { kind: "panel", step: "incident", what: x.id }); }}>{x.name}</button>)}</div>
    {p ? <div className="code" style={{ padding: 18 }}><div className="out">{p.lines.join("\n")}</div></div> : <p className="card soft">Open a panel to look.</p>}
    {!a && <div className="card stack"><h2>What is going wrong?</h2><textarea className="field" rows={3} aria-label="Your diagnosis" placeholder="Say what you think the cause is, and what you saw that makes you think so" value={t} onChange={e => setT(e.target.value)} /><div><button className="btn" disabled={!t.trim() || !!busy} onClick={() => act("diagnose", { text: t })}>This is my diagnosis</button></div></div>}
    {a && !d?.done && <div className="card stack"><h2>Now act</h2><div className="row">{INCIDENT.actions.map(x => <button key={x.id} className="btn alt" disabled={!!busy || d?.actions?.some(y => y.id === x.id)} onClick={() => act("action", { id: x.id })}>{x.name}</button>)}</div></div>}
    {d?.actions?.length ? <div className="card stack">{d.actions.map((x, i) => <p key={i}><b>{x.name}.</b> {x.result}</p>)}{d.cause && <p className="sec"><b>What happened:</b> {d.cause}</p>}</div> : null}</>;
}
function Tell({ s, act, busy }: Props) {
  const [t, setT] = useState(""), a = s.answers.find(x => x.step === "message");
  return <><h1>The owner is calling</h1><p>They saw angry comments and they are scared. Write them a short message. Remember who you are talking to.</p>{a ? <blockquote>{String(a.data.text)}</blockquote> : <><textarea className="field" rows={6} aria-label="Your message to the owner" value={t} onChange={e => setT(e.target.value)} /><div><button className="btn" disabled={!t.trim() || !!busy} onClick={() => act("message", { text: t })}>Send it</button></div></>}</>;
}
export function ReportBody({ r }: { r: Report }) {
  return <div className="stack" style={{ gap: 22 }}><h1>{r.headline}</h1>
    {([["What you did well", r.strengths], ["What to work on", r.improve]] as const).map(([h, l]) => l.length > 0 && <section key={h} className="stack"><h2>{h}</h2>{l.map((x, i) => <div key={i} className="card"><h3>{x.title}</h3><p style={{ marginTop: 6 }}>{x.evidence}</p></div>)}</section>)}
    {r.missed.length > 0 && <section className="stack"><h2>What you did not see</h2><ul className="card stack">{r.missed.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
    <section className="stack"><h2>Next month</h2><ol className="card stack">{r.next.map((x, i) => <li key={i}>{i + 1}. {x}</li>)}</ol></section>
    <p className="soft small">{r.source === "ai" ? "Written by AI from what you did in these three days. If something is wrong, tell the company." : "A short automatic report from your results."}</p></div>;
}
function ReportView({ s, act, busy }: { s: StudentState } & Omit<Props, "s">) {
  return <>{s.offer && <div className="teal stack"><p className="soft">The company wants to work with you</p><h1>{s.offer.title}</h1><p>{s.offer.what}</p><p>You will work with {s.offer.contact}.</p></div>}
    {s.report ? <ReportBody r={s.report} /> : <div className="stack"><h1>You made it through launch night</h1><p>Your report looks back at all three days: what you did well, what you missed and what to do next.</p><div><button className="btn" disabled={!!busy} onClick={() => act("report")}>{busy === "report" ? "Writing your report" : "Get my report"}</button></div></div>}</>;
}
