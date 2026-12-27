"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { CHAPTERS, DRILLS, LAB, MORE_ASK, ROAD_QUIZ_ASK, SERVERS, caseById, runLab, type Task } from "@/lib/sprint/content";
import type { StudentState } from "@/lib/sprint/types";
import { Code, changed } from "./bits";
import { Speak, answerOf, stepDone, type Act, type Convo } from "./mentor";
import { runTests, type Result } from "./runner";

type Mini = { s: StudentState; act: Act; busy: string };
export const TASK_NAME: Record<string, string> = { spot: "Find it", quiz: "Predict", try: "Break it", why: "Explain it", code: "Write it", deeper: "Go deeper", tune: "Set the gate", defend: "Defend it" };
export const taskName = (step: string) => (step === "line.try" ? "Try it" : TASK_NAME[step.split(".")[1]]);

// The student's own work for one chapter. Every part is open, in any order, as often as they like.
export function Tasks({ s, act, busy, chapter, at, setAt, convo }: Mini & { chapter: (typeof CHAPTERS)[number]; at: string; setAt: (x: string) => void; convo: Convo }) {
  const box = useRef<HTMLElement>(null), [id, beat] = at.split("."), c = caseById(id), done = stepDone(s, at);
  // the clock for a task starts when the student really looks at it
  useEffect(() => { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { void act("open", { step: at }); o.disconnect(); } }, { threshold: 0.25 }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, [at, act]);
  const heard: Act = async (type, input) => { const v = await act(type, input); if (v?.result?.say) convo.voice.play([v.result.say]); return v; };
  const finish = () => { if (!stepDone(s, at)) void act("done", { step: at }); }, looks = { s, act: heard, busy };
  return <section className="turn" id="turn" ref={box} aria-label="Your turn">
    <div className="stack" style={{ gap: 6 }}><h2>{c ? c.title : "Your turn"}</h2>{c && <p className="soft">{c.story}</p>}</div>
    <div className="picks" role="group" aria-label="Exercises">{chapter.steps.map(x => <button key={x} aria-pressed={x === at} onClick={() => setAt(x)}>{stepDone(s, x) && <Check aria-label="Done" />}{taskName(x)}</button>)}</div>
    <div className="stack" key={at}>
      {c && beat === "spot" && <Spot c={c} {...looks} />}
      {beat === "quiz" && <Quiz id={id} q={c?.quiz ?? ROAD_QUIZ_ASK} {...looks} />}
      {beat === "try" && (id === "slow" ? <TrySlow onDone={finish} /> : id === "lastpair" ? <TryPair onDone={finish} onFound={() => void heard("look", { kind: "try", step: at, what: "oversold" })} /> : id === "twice" ? <TryTwice onDone={finish} /> : <TryLine onDone={finish} />)}
      {id === "lab" && <Lab {...looks} locked={beat === "defend"} />}
      {(beat === "why" || beat === "deeper" || beat === "defend") && <Open s={s} busy={busy} step={at} done={done} convo={convo} q={c ? c[beat as "why" | "deeper"] : beat === "defend" ? LAB.defend : MORE_ASK[at]}>{c && <div className="split"><Code file={c.file} label="Before" code={c.old} mark={changed(c.fresh, "del")} /><Code file={c.file} label="After" code={c.fresh} mark={changed(c.old, "add")} /></div>}</Open>}
      {beat === "code" && <Drill task={DRILLS.find(d => d.id === at)!} {...looks} />}
    </div>
  </section>;
}

// An open question is a conversation: they answer, the mentor pushes on the weak spot.
function Open({ s, busy, step, done, q, convo, children }: { s: StudentState; busy: string; step: string; done: boolean; q: string; convo: Convo; children?: React.ReactNode }) {
  const said = s.messages.filter(m => m.thread === "mentor" && m.meta.step === step), locked = step === "lab.defend" && !answerOf(s, "lab.tune");
  return <>{children}<p className="lead2">{q}</p>
    {said.map(m => <div key={m.id} className={`turnmsg ${m.role === "student" ? "me" : ""}`}><b>{m.role === "student" ? "You" : m.author}</b><p>{m.text}</p></div>)}
    {locked ? <p className="soft">Run launch night with your own settings first, so there is something to defend.</p>
      : <Speak label="Your answer" rows={4} busy={!!busy} onListen={convo.voice.stop} hint={said.length ? done ? "Want to add something? Your mentor is still here." : "Answer that" : "Think out loud. Talk or type, and check it before you send."} onSend={async t => convo.send(done ? "mentor" : "explain", t, { step, text: t })} />}</>;
}
type Found = { id: string; name: string; lines: [number, number]; shown?: boolean };
function Spot({ c, s, act, busy }: Mini & { c: NonNullable<ReturnType<typeof caseById>> }) {
  const d = answerOf<{ found: Found[]; done: boolean }>(s, `${c.id}.spot`), [miss, setMiss] = useState<number[]>([]), found = d?.found ?? [];
  return <>
    <p>Read the code. Press the line where you think the trouble starts. There are {c.findCount} problems to find.</p>
    <Code file={c.file} label={`${found.length} of ${c.findCount} found`} code={c.old} mark={n => (found.some(f => n >= f.lines[0] && n <= f.lines[1]) ? "hit" : miss.includes(n) ? "miss" : "")}
      onLine={d?.done || busy ? undefined : async n => { setMiss(m => [...m, n]); await act("spot", { case: c.id, line: n }); }} />
    {found.map(f => <p key={f.id} className="note"><b>{f.name}</b><br /><span className="soft">Lines {f.lines[0]} to {f.lines[1]}{f.shown ? ", shown by your mentor" : ""}</span></p>)}
    {!d?.done && miss.length > 2 && <div className="row"><span className="soft">Grey lines are fine as they are.</span><button className="link" disabled={!!busy} onClick={() => act("spot", { case: c.id, show: true })}>Show me one I missed</button></div>}
  </>;
}
function Quiz({ id, q, s, act, busy }: Mini & { id: string; q: { ask: string; options: string[] } }) {
  const d = answerOf<{ pick: number; correct: number; because: string }>(s, `${id}.quiz`), [pick, setPick] = useState(-1);
  return <div className="stack" style={{ maxWidth: 720 }}>
    <p className="lead2">{q.ask}</p>
    <div className="opts">{q.options.map((o, i) => <button key={o} className={`opt ${d ? (i === d.correct ? "right" : i === d.pick ? "wrong" : "") : ""}`} aria-pressed={(d?.pick ?? pick) === i} disabled={!!d} onClick={() => setPick(i)}>{o}</button>)}</div>
    {!d && pick >= 0 && <div className="stack"><p>How sure are you?</p><div className="row">{["Guessing", "Fairly sure", "Certain"].map((l, i) => <button key={l} className="btn alt" disabled={!!busy} onClick={() => act("quiz", { case: id, pick, sure: i + 1 })}>{l}</button>)}</div></div>}
    {d && <p className="note">{d.because}</p>}
  </div>;
}
export function Editor({ value, onChange, readOnly, rows }: { value: string; onChange: (v: string) => void; readOnly?: boolean; rows?: number }) {
  return <textarea className="editor" style={rows ? { minHeight: rows * 26 } : undefined} spellCheck={false} aria-label="Your code" value={value} readOnly={readOnly} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const t = e.currentTarget, a = t.selectionStart; onChange(value.slice(0, a) + "  " + value.slice(t.selectionEnd)); requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2)); } }} />;
}
export const Results = ({ res }: { res: { results: Result[]; error?: string } }) => <>{res.error && <p className="err">{res.error}</p>}{res.results.length > 0 && <div className="card">{res.results.map(r => <div key={r.name} className="test"><b className={r.ok ? "ok" : "no"}>{r.ok ? "Pass" : "Fail"}</b><span>{r.name}{r.error && <><br /><span className="soft small">{r.error}</span></>}</span></div>)}</div>}</>;
function Drill({ task, s, act }: Mini & { task: Task }) {
  const key = `lx-${s.me.id}-${task.id}`, saved = answerOf<{ code: string }>(s, task.id), [code, setCode] = useState(() => localStorage.getItem(key) ?? saved?.code ?? task.starter), [res, setRes] = useState<{ results: Result[]; error?: string } | null>(null), [run, setRun] = useState(false);
  return <><p className="lead2">{task.title}</p><p>{task.story}</p><ul className="rules">{task.rules.map(r => <li key={r}>{r}.</li>)}</ul>
    <Editor rows={9} value={code} onChange={v => { setCode(v); localStorage.setItem(key, v); }} />
    <div className="row"><button className="btn" disabled={run} onClick={async () => { setRun(true); const r = await runTests(task, code); setRes(r); setRun(false); await act("drill", { task: task.id, code, passed: r.results.filter(x => x.ok).map(x => x.name) }); }}>{run ? "Running" : "Run it"}</button><span className="soft small">Run it as often as you like. Stuck? Ask your mentor.</span></div>
    {res && <Results res={res} />}</>;
}
function TryLine({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState(false), [rate, setRate] = useState(60), ALL = 300, MOST = 20, sent = q ? rate : ALL, lost = q ? Math.round(ALL * Math.max(0, 1 - MOST / rate)) : ALL - MOST, wait = q ? Math.ceil(ALL / rate) : 1;
  const good = q && rate <= MOST;
  useEffect(() => { if (good) onDone(); }, [good]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="stack"><p>300 orders finish in the same second, and every buyer gets a text message. The company that sends the messages takes {MOST} a second and throws the rest away.</p>
    <div className="row"><button className="btn alt" aria-pressed={!q} onClick={() => setQ(false)}>Send them right away</button><button className="btn alt" aria-pressed={q} onClick={() => setQ(true)}>Put them in a queue</button></div>
    {q && <label>Messages that leave the queue each second: <b>{rate}</b><input type="range" min={2} max={100} step={2} value={rate} onChange={e => setRate(+e.target.value)} /></label>}
    <div className="linebox" aria-hidden>{Array.from({ length: 60 }, (_, i) => <i key={i} className={i < Math.round((sent / ALL) * 60) ? (i < Math.round((Math.min(sent, MOST) / ALL) * 60) ? "in" : "out") : ""} />)}</div>
    <div className="pair"><div className="panel"><span className="big">{lost}</span><br /><span className="soft">buyers never hear from us</span></div><div className="panel"><span className="big">{wait} s</span><br /><span className="soft">until the last message is sent</span></div></div>
    <p className="soft">The boxes are the first second. Each one stands for five messages.</p>
    {good && <p className="note"><b>Nobody is forgotten.</b> The last buyer waits {wait} seconds. What would you show them meanwhile?</p>}</div>;
}
function TrySlow({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(200), oldQ = 1 + 2 * n, oldT = 0.02 + oldQ * 0.0009, f = (x: number) => (x < 1 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(1)} s`);
  return <div className="stack"><label>Orders in the shop: <b>{n.toLocaleString("en")}</b><input type="range" min={10} max={20000} step={10} value={n} onChange={e => { setN(+e.target.value); if (+e.target.value >= 5000) onDone(); }} /></label>
    <div className="pair">{[["Old page", oldQ, oldT, true], ["New page", 2, 0.02, false]].map(([l, a, t, b]) => <div key={String(l)} className="panel stack"><h2>{l}</h2><p><span className="big">{Number(a).toLocaleString("en")}</span><br /><span className="soft">questions to the database</span></p><p><span className="big">{f(Number(t))}</span><br /><span className="soft">until staff see the page</span></p><div className="meter"><i className={b ? "b" : ""} style={{ width: `${Math.min(100, Number(t) * 5.5)}%` }} /></div></div>)}</div>
    {n >= 5000 && <p className="note">Nobody changed the code. The shop simply did well.</p>}</div>;
}
function TryPair({ onFound, onDone }: { onFound: () => void; onDone: () => void }) {
  const [fresh, setFresh] = useState(false), [stock, setStock] = useState(1), [b, setB] = useState([{ step: 0, read: 0, ok: null as boolean | null }, { step: 0, read: 0, ok: null as boolean | null }]), [log, setLog] = useState<string[]>([]);
  const reset = (f: boolean) => { setFresh(f); setStock(1); setB([{ step: 0, read: 0, ok: null }, { step: 0, read: 0, ok: null }]); setLog([]); };
  const go = (i: number) => {
    const n = b.map(x => ({ ...x })), me = n[i], who = `Buyer ${i ? "B" : "A"}`; let st = stock, line = "";
    if (fresh) { me.step = 3; if (st > 0) { st--; me.ok = true; line = `${who}: checked and took the pair in one step`; } else { me.ok = false; line = `${who}: sold out`; } }
    else if (me.step === 0) { me.read = st; me.step = 1; line = `${who}: reads the stock, sees ${st}`; }
    else if (me.step === 1) { me.step = me.read > 0 ? 2 : 3; if (me.read <= 0) { me.ok = false; line = `${who}: ${me.read} is not above 0, sold out`; } else line = `${who}: ${me.read} is above 0, carry on`; }
    else { st = me.read - 1; me.step = 3; me.ok = true; line = `${who}: writes ${me.read - 1}, order confirmed`; }
    setStock(st); setB(n); setLog([...log, line]);
    if (n[0].ok && n[1].ok && !fresh) onFound();
    if (fresh && n.every(x => x.step === 3)) onDone();
  };
  const both = b[0].ok && b[1].ok, over = b.every(x => x.step === 3), names = ["Read the stock", "Check it is above 0", "Write the new number"];
  return <div className="stack"><div className="row"><button className="btn alt" aria-pressed={!fresh} onClick={() => reset(false)}>Old code</button><button className="btn alt" aria-pressed={fresh} onClick={() => reset(true)}>New code</button><span className="grow" /><span>Pairs in the database: <b className="big">{stock}</b></span></div>
    <p className="soft">Running the {fresh ? "new" : "old"} code.</p>
    <div className="pair">{b.map((x, i) => <div key={i} className="panel stack"><h2>Buyer {i ? "B" : "A"}</h2><p className="soft" style={{ minHeight: 48 }}>{x.ok === null ? `Next: ${fresh ? "check and take in one step" : names[x.step].toLowerCase()}` : x.ok ? "Order confirmed" : "Sees sold out"}</p><button className="btn" disabled={x.step === 3} onClick={() => go(i)}>Run the next step</button></div>)}</div>
    {log.length > 0 && <div className="panel out">{log.join("\n")}</div>}
    {over && <p className="note">{both ? <><b>Two confirmed orders, one pair.</b> Now try the same trick on the new code.</> : fresh ? <><b>You cannot break this one.</b> There is no moment between checking and taking.</> : <>One buyer finished before the other started, so it worked. Real buyers do not wait for each other. Try again and mix the steps.</>}</p>}
    {over && <div><button className="btn alt" onClick={() => reset(fresh)}>Start over</button></div>}</div>;
}
function TryTwice({ onDone }: { onDone: () => void }) {
  const BREAKS = [["before", "The request never reaches the payment company"], ["reply", "The charge works, but the reply gets lost"], ["save", "The charge works, but saving the order fails"], ["declined", "The card is declined"]] as const;
  const OUT: Record<string, [string, number, string, string]> = {
    before: ["One charge. The retry was right this time.", 1, "One charge. The retry was right here too.", "1"],
    reply: ["We hear nothing, so we charge again.", 2, "The second try carries the same key. The payment company returns the first charge.", "1"],
    save: ["Our own database failed, and we charge the card again.", 2, "Same key, so the card is charged once.", "1"],
    declined: ["Asks a declined card three times.", 0, "Stops at once and tells the buyer.", "0"],
  };
  const [k, setK] = useState<string>(""), [seen, setSeen] = useState<string[]>([]);
  return <div className="stack"><div className="opts">{BREAKS.map(([id, l]) => <button key={id} className="opt" aria-pressed={k === id} onClick={() => { const n = [...new Set([...seen, id])]; setK(id); setSeen(n); if (n.length > 1) onDone(); }}>{l}</button>)}</div>
    {k && <div className="pair"><div className="panel stack"><h2>Old code</h2><p><span className="big">{OUT[k][1] * 95} JOD</span><br /><span className="soft">taken for one 95 JOD pair</span></p><p>{OUT[k][0]}</p></div><div className="panel stack"><h2>New code</h2><p><span className="big">{Number(OUT[k][3]) * 95} JOD</span><br /><span className="soft">taken for one 95 JOD pair</span></p><p>{OUT[k][2]}</p></div></div>}</div>;
}
function Lab({ s, act, busy, locked }: Mini & { locked: boolean }) {
  const d = answerOf<{ perAccount: number; perAddress: number; shared: boolean; tries: number }>(s, "lab.tune");
  const [c, setC] = useState({ perAccount: d?.perAccount ?? 20, perAddress: d?.perAddress ?? 20, shared: d?.shared ?? false }), [ran, setRan] = useState(Boolean(d));
  const r = runLab(d && ran ? d : c), fresh = ran && d && d.perAccount === c.perAccount && d.perAddress === c.perAddress && d.shared === c.shared;
  return <div className="stack"><p>{LAB.story}</p>
    {!locked && <div className="panel stack">
      <label>Most requests a minute for one account: <b>{c.perAccount || "no limit"}</b><input type="range" min={0} max={40} value={c.perAccount} onChange={e => setC({ ...c, perAccount: +e.target.value })} /></label>
      <label>Most requests a minute for one internet address: <b>{c.perAddress || "no limit"}</b><input type="range" min={0} max={1500} step={10} value={c.perAddress} onChange={e => setC({ ...c, perAddress: +e.target.value })} /></label>
      <div className="stack" style={{ gap: 8 }}><p>The shop runs {SERVERS} servers. Where do you keep the count?</p><div className="row"><button className="btn alt" aria-pressed={!c.shared} onClick={() => setC({ ...c, shared: false })}>Each server counts alone</button><button className="btn alt" aria-pressed={c.shared} onClick={() => setC({ ...c, shared: true })}>One shared count</button></div></div>
      <div><button className="btn" disabled={!!busy || Boolean(fresh)} onClick={async () => { if (await act("lab", c)) setRan(true); }}>Run launch night</button></div>
    </div>}
    {ran && <>
      <div className="pair"><div className="panel"><span className="big">{r.buyersBlocked}%</span><br /><span className="soft">of requests from real buyers blocked</span></div><div className="panel"><span className="big">{r.botsThrough}%</span><br /><span className="soft">of bot requests got through</span></div></div>
      <div className="panel stack">{r.groups.map(g => <div key={g.id}><div className="row"><span className="grow">{g.name}</span><span className="soft">{g.through.toLocaleString("en")} of {g.sent.toLocaleString("en")} got in</span></div><div className="meter"><i className={g.real ? "" : "b"} style={{ width: `${(100 * g.through) / g.sent}%` }} /></div></div>)}</div>
      {!locked && <div className="row"><button className="btn" disabled={!!busy || !fresh} onClick={() => act("lab", { ...c, keep: true })}>Keep these settings</button></div>}
    </>}</div>;
}
