"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bug, MessagesSquare, Rocket } from "lucide-react";
import Character from "@/components/workplace/Character";
import { CASES, DAY1_STEPS, LAB, SERVERS, caseById, runLab, type Case } from "@/lib/sprint/content";
import type { Line, Msg, Sketch, StudentState } from "@/lib/sprint/types";
import { Code, changed } from "./bits";
import { Board, sketch } from "./Board";
import { Host } from "./Host";
import { reply, useStory, useVoice } from "./voice";

export type Act = (type: string, input?: object) => Promise<{ result?: { hint?: string; say?: Line }; state: StudentState } | null>;
export type Props = { s: StudentState; act: Act; busy: string };
export const stepDone = (s: StudentState, step: string) => s.answers.some(a => a.step === step && a.data.done);
export const lastReply = (s: StudentState, step: string) => s.messages.filter(m => m.thread === "mentor" && m.role === "mentor" && m.meta.step === step).at(-1);
const data = (s: StudentState, step: string) => s.answers.filter(a => a.step === step).at(-1)?.data as Record<string, never> | undefined;
type Found = { id: string; name: string; lines: [number, number]; shown?: boolean };

const BEATS = [["spot", "Find it"], ["quiz", "Predict"], ["try", "Break it"], ["why", "Compare"], ["deeper", "Go deeper"]] as const;
const CHAPTERS = [{ id: "brief", name: "The night" }, { id: "slow", name: "Slow page" }, { id: "lastpair", name: "Last pair" }, { id: "twice", name: "Paid twice" }, { id: "lab", name: "The gate" }];

// Day 1 is a story in steps. In each step the mentor tells a part over a drawing (before), then it
// is the student's turn (task), then the mentor shows what it meant (after).
export default function Day1({ s, act, busy, onNext }: Props & { onNext: () => void }) {
  const firstOpen = DAY1_STEPS.find(x => !stepDone(s, x)) ?? "wrap", over = stepDone(s, "wrap");
  const [shown, setShown] = useState<string>(firstOpen), [phase, setPhase] = useState<"gate" | "before" | "task" | "after">(over ? "task" : "gate");
  const [i, setI] = useState(0), [run, setRun] = useState(0), [aside, setAside] = useState<Msg | null>(null);
  const done = stepDone(s, shown), voice = useVoice(), story = useStory(shown, done);
  const [id, beat] = shown.split("."), c = caseById(id);
  const told = phase === "before" ? story.before?.[i] : phase === "after" ? story.after?.[i] : undefined, telling = phase === "before" || phase === "after";
  const drawn = aside?.meta.sketch ? sketch(aside.meta.sketch as Sketch) : told?.frame;
  const waiting = telling && !told && !aside, onTask = phase === "task" || Boolean(told && !told.frame);

  const enter = (step: string) => { setShown(step); setPhase("before"); setI(0); setAside(null); document.querySelector(".stage")?.scrollTo(0, 0); };
  const forward = () => { const n = DAY1_STEPS[DAY1_STEPS.indexOf(shown as (typeof DAY1_STEPS)[number]) + 1]; if (n) enter(n); };
  const after = () => { setPhase("after"); setI(0); setAside(null); };
  const next = () => {
    const lines = (phase === "before" ? story.before : story.after) ?? [];
    if (i + 1 < lines.length) setI(i + 1);
    else if (phase === "after") forward();
    else if (shown === "brief") { void act("done", { step: "brief" }).then(v => { if (v) forward(); }); }
    else setPhase("task");
  };
  const nextNow = useRef(next);
  useEffect(() => { nextNow.current = next; });
  const { play: tell, stop } = voice;
  useEffect(() => { if (told && !aside) tell([told], () => nextNow.current()); }, [shown, phase, i, run, Boolean(told)]); // eslint-disable-line react-hooks/exhaustive-deps
  // the clock for a task starts when the student sees it, not while the story is told
  useEffect(() => { if (onTask || shown === "brief") void act("open", { step: shown }); }, [shown, onTask]); // eslint-disable-line react-hooks/exhaustive-deps

  const play: Act = async (type, input) => {
    const v = await act(type, input);
    if (v && !done && stepDone(v.state, shown) && shown !== "wrap") after();
    else if (v?.result?.say) { setPhase("task"); tell([v.result.say]); }
    return v;
  };
  const send = async (kind: "explain" | "mentor", text: string) => {
    stop();
    const v = await act(kind, { step: shown, text }); if (!v) return false;
    const m = lastReply(v.state, shown);
    if (kind === "explain") setPhase("task");
    if (m && (kind === "explain" || !s.me.human)) { setAside(kind === "mentor" ? m : null); tell(reply(m)); }
    return true;
  };
  const chapter = CHAPTERS.findIndex(x => x.id === (shown === "wrap" ? "lab" : id)), startOf = (x: string) => DAY1_STEPS.find(y => y.split(".")[0] === x)!;
  const looks = { s, act: play, busy };

  if (phase === "gate") return <main className="stage" style={{ flex: 1 }}><div className="in"><Brief again={firstOpen !== "brief"} onStart={() => setPhase("before")} /></div></main>;
  return (
    <div className="film">
      <main className="stage"><div className="in">
        <div className="steps3">{CHAPTERS.map((x, n) => <button key={x.id} aria-pressed={n === chapter} disabled={startOf(x.id) !== firstOpen && !stepDone(s, startOf(x.id))} onClick={() => enter(startOf(x.id))}>{x.name}</button>)}</div>
        {drawn ? <Board frame={drawn} label={aside?.text ?? told!.say} /> : waiting ? <div className="board" /> : <>
          {c && <div className="stack"><h1>{c.title}</h1><ol className="beats">{BEATS.map(([b, l]) => <li key={b} className={b === beat ? "n" : stepDone(s, `${id}.${b}`) ? "d" : ""} aria-current={b === beat ? "step" : undefined}>{l}</li>)}</ol></div>}
          {c && beat === "spot" && <Spot key={shown} c={c} {...looks} />}
          {c && beat === "quiz" && <Quiz key={shown} c={c} {...looks} />}
          {c && beat === "try" && (c.id === "slow" ? <TrySlow /> : c.id === "lastpair" ? <TryPair onFound={r => play("look", { kind: "try", step: shown, what: r })} /> : <TryTwice onFound={r => play("look", { kind: "try", step: shown, what: r })} />)}
          {c && beat === "try" && !done && <div><button className="btn" disabled={!!busy} onClick={() => play("done", { step: shown })}>I have seen enough</button></div>}
          {c && (beat === "why" || beat === "deeper") && <div className="split"><Code file={c.file} label="Before" code={c.old} mark={changed(c.fresh, "del")} /><Code file={c.file} label="After" code={c.fresh} mark={changed(c.old, "add")} /></div>}
          {id === "lab" && <Lab {...looks} locked={shown === "lab.defend"} />}
          {shown === "wrap" && <div className="teal stack"><h1>Day 1 is done</h1><p className="soft">Three real bugs, and a gate you designed yourself.</p>{over ? <div><button className="btn" disabled={s.team.day < 2} onClick={onNext}>{s.team.day < 2 ? "Day 2 opens soon" : "Start Day 2"} <ArrowRight aria-hidden /></button></div> : <div><button className="btn" onClick={() => act("done", { step: "wrap" })}>Finish Day 1</button></div>}</div>}
        </>}
      </div></main>
      <Host s={s} voice={voice} busy={busy} send={send} answer={!aside && onTask && !done && /why|deeper|defend/.test(beat ?? "")}
        onBack={telling && !aside && i > 0 ? () => setI(i - 1) : undefined} onNext={telling && !aside ? next : undefined}>
        {aside ? <button className="btn sm" onClick={() => { setAside(null); if (telling) setRun(run + 1); else stop(); }}>{telling ? "Back to the story" : "Back to my task"}</button>
          : phase === "task" && done && shown !== "wrap" && <button className="btn sm" onClick={after}>Continue <ArrowRight aria-hidden /></button>}
      </Host>
    </div>
  );
}

const Brief = ({ onStart, again }: { onStart: () => void; again: boolean }) => (
  <div className="card hello">
    <div className="pose"><Character name="mentor" /></div>
    <div className="txt">
      <p className="eye">{again ? "Day 1" : "Your three days"}</p>
      <h1>{again ? "Your mentor is waiting for you" : "180 pairs of sneakers. 300 sold."}</h1>
      <p className="soft">{again ? "We go on where you stopped." : "A sneaker shop in Amman had a terrible launch night. The next one is coming, and it is yours to fix."}</p>
      {!again && <><ul className="plan">
        <li><Bug aria-hidden /><span><b>Day 1.</b> With your mentor, take apart three real bugs and design a gate against bots.</span></li>
        <li><MessagesSquare aria-hidden /><span><b>Day 2.</b> Interview the shop owner, design the fix alone, then agree on one solution with your team.</span></li>
        <li><Rocket aria-hidden /><span><b>Day 3.</b> Write the code, survive a launch night, and get your report.</span></li>
      </ul>
      <p className="soft small">You should know what a function, a loop and a database table are. Nobody expects more. What counts is how you think.</p></>}
      <button className="btn" onClick={onStart}>{again ? "Continue the story" : "Start the story"} <ArrowRight aria-hidden /></button>
      <p className="soft small">Turn your sound on. Your mentor talks, and you can answer by speaking or typing.</p>
    </div>
  </div>
);

function Spot({ c, s, act, busy }: Props & { c: Case }) {
  const d = data(s, `${c.id}.spot`) as unknown as { found: Found[]; done: boolean; total: number } | undefined;
  const [miss, setMiss] = useState<number[]>([]), [hint, setHint] = useState("");
  const found = d?.found ?? [];
  return <>
    <Code file={c.file} label={`${found.length} of ${c.findCount} found`} code={c.old} mark={n => (found.some(f => n >= f.lines[0] && n <= f.lines[1]) ? "hit" : miss.includes(n) ? "miss" : "")}
      onLine={d?.done || busy ? undefined : async n => { setMiss(m => [...m, n]); await act("spot", { case: c.id, line: n }); }} />
    {found.map(f => <p key={f.id} className="note"><b>{f.name}</b><br /><span className="soft">Lines {f.lines[0]} to {f.lines[1]}{f.shown ? ", shown by your mentor" : ""}</span></p>)}
    {!d?.done && <div className="row"><button className="btn alt" disabled={!!busy} onClick={async () => setHint((await act("spot", { case: c.id, hint: true }))?.result?.hint ?? "")}>{hint ? "Show me one" : "Give me a hint"}</button>{miss.length > 0 && !hint && <span className="soft">Grey lines are not the problem.</span>}</div>}
  </>;
}
function Quiz({ c, s, act, busy }: Props & { c: Case }) {
  const d = data(s, `${c.id}.quiz`) as unknown as { pick: number; correct: number; because: string } | undefined;
  const [pick, setPick] = useState(-1);
  return <div className="stack" style={{ maxWidth: 720 }}>
    <h2>{c.quiz.ask}</h2>
    <div className="opts">{c.quiz.options.map((o, i) => <button key={o} className={`opt ${d ? (i === d.correct ? "right" : i === d.pick ? "wrong" : "") : ""}`} aria-pressed={(d?.pick ?? pick) === i} disabled={!!d} onClick={() => setPick(i)}>{o}</button>)}</div>
    {!d && pick >= 0 && <div className="stack"><p>How sure are you?</p><div className="row">{["Guessing", "Fairly sure", "Certain"].map((l, i) => <button key={l} className="btn alt" disabled={!!busy} onClick={() => act("quiz", { case: c.id, pick, sure: i + 1 })}>{l}</button>)}</div></div>}
    {d && <p className="note">{d.because}</p>}
  </div>;
}
function TrySlow() {
  const [n, setN] = useState(200), oldQ = 1 + 2 * n, oldT = 0.02 + oldQ * 0.0009, f = (x: number) => (x < 1 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(1)} s`);
  return <div className="stack"><label>Orders in the shop: <b>{n.toLocaleString("en")}</b><input type="range" min={10} max={20000} step={10} value={n} onChange={e => setN(+e.target.value)} /></label>
    <div className="pair">{[["Old page", oldQ, oldT, true], ["New page", 2, 0.02, false]].map(([l, a, t, b]) => <div key={String(l)} className="panel stack"><h2>{l}</h2><p><span className="big">{Number(a).toLocaleString("en")}</span><br /><span className="soft">questions to the database</span></p><p><span className="big">{f(Number(t))}</span><br /><span className="soft">until staff see the page</span></p><div className="meter"><i className={b ? "b" : ""} style={{ width: `${Math.min(100, Number(t) * 5.5)}%` }} /></div></div>)}</div>
    {n >= 5000 && <p className="note">Nobody changed the code. The shop simply did well.</p>}</div>;
}
function TryPair({ onFound }: { onFound: (r: string) => void }) {
  const [fresh, setFresh] = useState(false), [stock, setStock] = useState(1), [b, setB] = useState([{ step: 0, read: 0, ok: null as boolean | null }, { step: 0, read: 0, ok: null as boolean | null }]), [log, setLog] = useState<string[]>([]);
  const reset = (f: boolean) => { setFresh(f); setStock(1); setB([{ step: 0, read: 0, ok: null }, { step: 0, read: 0, ok: null }]); setLog([]); };
  const go = (i: number) => {
    const n = b.map(x => ({ ...x })), me = n[i], who = `Buyer ${i ? "B" : "A"}`; let st = stock, line = "";
    if (fresh) { me.step = 3; if (st > 0) { st--; me.ok = true; line = `${who}: checked and took the pair in one step`; } else { me.ok = false; line = `${who}: sold out`; } }
    else if (me.step === 0) { me.read = st; me.step = 1; line = `${who}: reads the stock, sees ${st}`; }
    else if (me.step === 1) { me.step = me.read > 0 ? 2 : 3; if (me.read <= 0) { me.ok = false; line = `${who}: ${me.read} is not above 0, sold out`; } else line = `${who}: ${me.read} is above 0, carry on`; }
    else { st = me.read - 1; me.step = 3; me.ok = true; line = `${who}: writes ${me.read - 1}, order confirmed`; }
    setStock(st); setB(n); setLog([...log, line]);
    if (n[0].ok && n[1].ok && !fresh) onFound("oversold");
  };
  const both = b[0].ok && b[1].ok, over = b.every(x => x.step === 3), names = ["Read the stock", "Check it is above 0", "Write the new number"];
  return <div className="stack"><div className="row"><button className="btn alt" aria-pressed={!fresh} onClick={() => reset(false)}>Old code</button><button className="btn alt" aria-pressed={fresh} onClick={() => reset(true)}>New code</button><span className="grow" /><span>Pairs in the database: <b className="big">{stock}</b></span></div>
    <p className="soft">Running the {fresh ? "new" : "old"} code.</p>
    <div className="pair">{b.map((x, i) => <div key={i} className="panel stack"><h2>Buyer {i ? "B" : "A"}</h2><p className="soft" style={{ minHeight: 48 }}>{x.ok === null ? `Next: ${fresh ? "check and take in one step" : names[x.step].toLowerCase()}` : x.ok ? "Order confirmed" : "Sees sold out"}</p><button className="btn" disabled={x.step === 3} onClick={() => go(i)}>Run the next step</button></div>)}</div>
    {log.length > 0 && <div className="panel out">{log.join("\n")}</div>}
    {over && <p className="note">{both ? <><b>Two confirmed orders, one pair.</b> Now try the same trick on the new code.</> : fresh ? <><b>You cannot break this one.</b> There is no moment between checking and taking.</> : <>One buyer finished before the other started, so it worked. Real buyers do not wait for each other. Try again and mix the steps.</>}</p>}
    {over && <div><button className="btn alt" onClick={() => reset(fresh)}>Start over</button></div>}</div>;
}
function TryTwice({ onFound }: { onFound: (r: string) => void }) {
  const BREAKS = [["before", "The request never reaches the payment company"], ["reply", "The charge works, but the reply gets lost"], ["save", "The charge works, but saving the order fails"], ["declined", "The card is declined"]] as const;
  const OUT: Record<string, [string, number, string, string]> = {
    before: ["One charge. The retry was right this time.", 1, "One charge. The retry was right here too.", "1"],
    reply: ["We hear nothing, so we charge again.", 2, "The second try carries the same key. The payment company returns the first charge.", "1"],
    save: ["Our own database failed, and we charge the card again.", 2, "Same key, so the card is charged once.", "1"],
    declined: ["Asks a declined card three times.", 0, "Stops at once and tells the buyer.", "0"],
  };
  const [k, setK] = useState<string>("");
  return <div className="stack"><div className="opts">{BREAKS.map(([id, l]) => <button key={id} className="opt" aria-pressed={k === id} onClick={() => { setK(id); onFound(id); }}>{l}</button>)}</div>
    {k && <div className="pair"><div className="panel stack"><h2>Old code</h2><p><span className="big">{OUT[k][1] * 95} JOD</span><br /><span className="soft">taken for one 95 JOD pair</span></p><p>{OUT[k][0]}</p></div><div className="panel stack"><h2>New code</h2><p><span className="big">{Number(OUT[k][3]) * 95} JOD</span><br /><span className="soft">taken for one 95 JOD pair</span></p><p>{OUT[k][2]}</p></div></div>}</div>;
}
function Lab({ s, act, busy, locked }: Props & { locked: boolean }) {
  const d = data(s, "lab.tune") as unknown as { perAccount: number; perAddress: number; shared: boolean; tries: number } | undefined;
  const [c, setC] = useState({ perAccount: d?.perAccount ?? 20, perAddress: d?.perAddress ?? 20, shared: d?.shared ?? false }), [ran, setRan] = useState(Boolean(d));
  const r = runLab(d && ran ? d : c), fresh = ran && d && d.perAccount === c.perAccount && d.perAddress === c.perAddress && d.shared === c.shared;
  return <div className="stack"><p className="eye">Your turn</p><h1>{LAB.title}</h1><p className="soft">{LAB.story}</p>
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
export { CASES };
