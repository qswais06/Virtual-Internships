"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Hand, Lightbulb, Pause, Play } from "lucide-react";
import { TRACKS } from "@/lib/sprint/build";
import { CHAPTERS, DRILLS, LAB, MORE_ASK, ROAD_QUIZ_ASK, SERVERS, caseById, plain, runLab, type Task } from "@/lib/sprint/content";
import type { Chapter, CodeLesson, Line, Reading, StudentState } from "@/lib/sprint/types";
import { Code, changed, paint } from "./bits";
import { SketchView, TalkBar, Words, answerOf, stepDone, type Act, type Result as Back } from "./mentor";
import { Editor } from "./Editor";
import { runTests, type Ran, type Result } from "./runner";
import type { Talk } from "./talk";
import type { Voice } from "./voice";
import "./coding.css";

type Mini = { s: StudentState; act: Act; busy: string };
export const TASK_NAME: Record<string, string> = { spot: "Read the code", quiz: "Predict", try: "Break it", why: "Explain it", code: "Write it", cache: "Write the copy", deeper: "Go deeper", tune: "Set the gate", defend: "Defend it" };
export const taskName = (step: string) => (step === "line.try" ? "Try it" : step === "line.code" ? "Write the line" : TASK_NAME[step.split(".")[1]]);

// The student's own work for one chapter. Every part is open, in any order, as often as they like.
export function Tasks({ s, act, busy, chapter, at, setAt, talk, voice, guide, page }: Mini & { page: Chapter; chapter: (typeof CHAPTERS)[number]; at: string; setAt: (x: string) => void; talk: Talk; voice: Voice; guide?: Reading }) {
  const box = useRef<HTMLElement>(null), [id, beat] = at.split("."), c = caseById(id), drill = DRILLS.find(d => d.id === at);
  // the clock for a task starts when the student really looks at it
  useEffect(() => { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { void act("open", { step: at }); o.disconnect(); } }, { threshold: 0.25 }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, [at, act]);
  const heard: Act = async (type, input) => { const v = await act(type, input); if (v?.result?.say) voice.play([v.result.say]); return v; };
  const finish = () => { if (!stepDone(s, at)) void act("done", { step: at }); }, looks = { s, act: heard, busy };
  const move = (x: string) => { voice.stop(); if (talk.about?.step === at) talk.wipe(); setAt(x); };
  const after = chapter.steps.find((x, i) => i > (chapter.steps as readonly string[]).indexOf(at) && !stepDone(s, x)) ?? chapter.steps.find(x => x !== at && !stepDone(s, x));
  return <section className="turn" id="turn" ref={box} aria-label="Your turn">
    <div className="stack" style={{ gap: 6 }}><h2>{c ? c.title : "Your turn"}</h2>{c && !drill && <p className="soft">{c.story}</p>}</div>
    <div className="picks" role="group" aria-label="Exercises">{chapter.steps.map(x => <button key={x} aria-pressed={x === at} onClick={() => move(x)}>{stepDone(s, x) && <Check aria-label="Done" />}{taskName(x)}</button>)}</div>
    <div className="stack" key={at}>
      {c && beat === "spot" && <Spot c={c} {...looks} voice={voice} guide={guide} />}
      {beat === "quiz" && <Quiz id={id} q={c?.quiz ?? ROAD_QUIZ_ASK} {...looks} />}
      {beat === "try" && (id === "slow" ? <TrySlow onDone={finish} /> : id === "lastpair" ? <TryPair onDone={finish} onFound={() => void heard("look", { kind: "try", step: at, what: "oversold" })} /> : id === "twice" ? <TryTwice onDone={finish} /> : <TryLine onDone={finish} />)}
      {id === "lab" && !drill && <Lab {...looks} locked={beat === "defend"} />}
      {(beat === "why" || beat === "deeper" || beat === "defend") && <Open s={s} act={act} step={at} talk={talk} q={c ? c[beat as "why" | "deeper"] : beat === "defend" ? LAB.defend : MORE_ASK[at]}>{c ? <Compare c={c} walk={beat === "why" ? guide?.compare : undefined} voice={voice} /> : at === "road.why" ? page.blocks.filter(b => b.k === "code").map(b => <Code key={b.id} file={b.file!} label="Lines with await are the waits" code={b.t} mark={(_, t) => (/\bawait\b/.test(t) ? "wait" : "")} />) : null}</Open>}
      {drill && <Drill key={at} task={drill} s={s} act={act} talk={talk} voice={voice} next={after} onNext={() => after && move(after)} />}
    </div>
  </section>;
}

// Going through something line by line with the mentor: they say one thing, the lines it is about
// stay bright and the rest steps back. Stop, repeat or go on at your own speed.
function useWalk(lines: Line[], voice: Voice) {
  const [n, setN] = useState(-1), { play, stop } = voice, own = n >= 0 && voice.line?.say === lines[n]?.say, on = own && voice.mode === "playing";
  const go = (k: number) => { if (k < 0 || k >= lines.length) return; setN(k); play([lines[k]], () => next(k)); }, next = (k: number) => { if (k + 1 < lines.length) go(k + 1); };
  return { n, on, go, stop, end: n === lines.length - 1, pause: () => (on ? voice.pause() : own && voice.mode === "paused" ? voice.resume() : go(Math.max(0, n))) };
}
const Walk = ({ w, say, children }: { w: ReturnType<typeof useWalk>; say: string; children?: React.ReactNode }) => <div className="walkbar"><p className="cap" aria-live="polite">{say}</p><div className="row"><button className="ico" aria-label="Back" disabled={w.n <= 0} onClick={() => w.go(w.n - 1)}><ChevronLeft aria-hidden /></button><button className="ico main" aria-label={w.on ? "Pause" : "Hear it"} onClick={w.pause}>{w.on ? <Pause aria-hidden /> : <Play aria-hidden />}</button><button className="ico" aria-label="Next" disabled={w.end} onClick={() => w.go(w.n + 1)}><ChevronRight aria-hidden /></button><span className="grow" />{children}</div></div>;
const within = (n: number, l?: [number, number]) => Boolean(l && n >= l[0] && n <= l[1]);

// Before and after, side by side.
function Compare({ c, walk, voice }: { c: NonNullable<ReturnType<typeof caseById>>; walk?: Reading["compare"]; voice: Voice }) {
  const w = useWalk(walk?.map(x => x.line) ?? [], voice), at = w.n >= 0 ? walk![w.n] : null, before = changed(c.fresh, "del"), after = changed(c.old, "add");
  return <>{walk && (at ? <Walk w={w} say={at.line.say} /> : <div className="row walkbar"><p className="grow">The same function, before and after the fix. We can go through what changed together.</p><button className="btn sm" onClick={() => w.go(0)}><Play aria-hidden /> Go through it with me</button></div>)}
    <div className="split"><Code file={c.file} label="Before" code={c.old} mark={(n, t) => `${before(n, t)} ${at ? (within(n, at.old) ? "cur" : "dim") : ""}`} /><Code file={c.file} label="After" code={c.fresh} mark={(n, t) => `${after(n, t)} ${at ? (within(n, at.fresh) ? "cur" : "dim") : ""}`} /></div></>;
}

// An open question is a conversation, out loud or in writing. The mentor pushes on the weak spot
// and draws when something important is wrong.
function Open({ s, act, step, q, talk, children }: { s: StudentState; act: Act; step: string; q: string; talk: Talk; children?: React.ReactNode }) {
  const here = talk.about?.step === step, said = s.messages.filter(m => m.thread === "mentor" && m.meta.step === step), locked = step === "lab.defend" && !answerOf(s, "lab.tune"), on = here && talk.state !== "off", done = stepDone(s, step);
  useEffect(() => { if (here && !on && talk.turns.length && !done) { const t = setTimeout(() => void act("sync"), 6000); return () => clearTimeout(t); } }, [here, on, done, talk.turns.length, act]);
  return <><p className="lead2">{q}</p>
    {children}
    <div className="answerbar stack">{locked ? <p className="soft">Run launch night with your own settings first, so there is something to defend.</p>
      : <TalkBar talk={talk} about={{ step }} start="Answer out loud" hint={on ? undefined : done ? "Want to add something? Your mentor is still here." : talk.live ? "Say what you think. Half an idea is enough to start." : "Write what you think"}>{on && <button className="btn alt sm" onClick={talk.close}>I am done</button>}</TalkBar>}
    {here && talk.sketch && <SketchView sketch={talk.sketch} label="What your mentor drew" />}
    {here && <Words talk={talk} human={s.me.human} />}</div>
    {!on && said.length > 0 && <details><summary>What you both said</summary><div className="stack" style={{ paddingTop: 10 }}>{said.map(m => <div key={m.id} className={`turnmsg ${m.role === "student" ? "me" : ""}`}><b>{m.role === "student" ? "You" : m.author}</b><p>{m.text}</p></div>)}</div></details>}</>;
}
type Found = { id: string; name: string; lines: [number, number]; shown?: boolean };
type Seen = { say?: Line; sketch?: Back["sketch"]; right?: boolean } | null;
// First they read the code together, then they try it with a small number, and only then the student
// goes looking for what is wrong.
function Spot({ c, s, act, busy, voice, guide }: Mini & { c: NonNullable<ReturnType<typeof caseById>>; voice: Voice; guide?: Reading }) {
  const d = answerOf<{ found: Found[]; done: boolean; clue?: number }>(s, `${c.id}.spot`), read = answerOf<{ done?: boolean; right?: boolean; skipped?: boolean }>(s, `${c.id}.read`), found = d?.found ?? [];
  const [miss, setMiss] = useState<number[]>([]), [hunt, setHunt] = useState(Boolean(read?.done || found.length)), [n, setN] = useState(""), [back, setBack] = useState<Seen>(null), [hint, setHint] = useState("");
  const lines = guide ? [...guide.read.map(x => x.line), guide.look] : [], w = useWalk(lines, voice), at = guide && w.n >= 0 && w.n < guide.read.length ? guide.read[w.n].lines : null;
  if (guide && !hunt) return <>
    {w.n < 0 ? <div className="walkbar"><p>First we read it together, so you know what it is meant to do. After that you look for what goes wrong.</p><div className="row"><button className="btn" onClick={() => w.go(0)}><Play aria-hidden /> Read it with me</button><button className="link" onClick={() => { void act("count", { case: c.id, skip: true }); setHunt(true); }}>I can read it on my own</button></div></div>
      : <Walk w={w} say={lines[w.n].say}><button className="link small" onClick={() => { voice.stop(); void act("count", { case: c.id, skip: true }); setHunt(true); }}>Go straight to the problem</button></Walk>}
    <Code file={c.file} code={c.old} mark={k => (at ? (within(k, at) ? "cur" : "dim") : "")} />
    {w.end && <div className="stack card small4"><p className="lead2">{guide.q}</p>
      <form className="row" onSubmit={async e => { e.preventDefault(); const v = await act("count", { case: c.id, n: Number(n) }); if (v?.result) setBack(v.result); }}><input className="field auto" type="number" min={0} inputMode="numeric" aria-label="Your number" value={n} onChange={e => setN(e.target.value)} /><button className="btn" disabled={!n || !!busy}>That is my count</button></form>
      {back?.say && <p className={back.right ? "note" : ""}>{back.say.say}</p>}{back?.sketch && <SketchView sketch={back.sketch} label={back.say?.say ?? ""} />}
      {(back || read?.done) && <div><button className="btn" onClick={() => { voice.stop(); setHunt(true); }}>Now look for the problem</button></div>}</div>}
  </>;
  return <>
    <p>{d?.done ? "You found what goes wrong here." : `${c.findCount === 1 ? "One thing goes" : `${c.findCount} things go`} wrong in this code. Press the line where you think the trouble starts. A wrong guess costs nothing.`}</p>
    <Code file={c.file} label={`${found.length} of ${c.findCount} found`} code={c.old} mark={k => (found.some(f => within(k, f.lines)) ? "hit" : miss.includes(k) ? "miss" : "")}
      onLine={d?.done || busy ? undefined : async k => { setMiss(m => [...m, k]); await act("spot", { case: c.id, line: k }); }} />
    {found.map(f => <p key={f.id} className="note"><b>{f.name}</b><br /><span className="soft">Lines {f.lines[0]} to {f.lines[1]}{f.shown ? ", shown by your mentor" : ""}</span></p>)}
    {!d?.done && hint && <p className="soft">{hint}</p>}
    <div className="row">{!d?.done && ((d?.clue ?? 0) < 2 ? <button className="btn alt sm" disabled={!!busy} onClick={async () => { const v = await act("spot", { case: c.id, hint: true }); setHint(v?.result?.say?.say ?? ""); }}>{d?.clue ? "One more hint" : "Give me a hint"}</button> : <button className="btn alt sm" disabled={!!busy} onClick={() => act("spot", { case: c.id, show: true })}>Show me one I missed</button>)}{guide && <button className="link small" onClick={() => { setHunt(false); w.go(0); }}>Read it together {read?.skipped ? "after all" : "again"}</button>}</div>
  </>;
}
function Quiz({ id, q, s, act, busy }: Mini & { id: string; q: { ask: string; options: string[] } }) {
  const d = answerOf<{ pick: number; correct: number; because: string }>(s, `${id}.quiz`), [pick, setPick] = useState(-1), [back, setBack] = useState<Seen>(null);
  return <div className="stack" style={{ maxWidth: 720 }}>
    <p className="lead2">{q.ask}</p>
    <div className="opts">{q.options.map((o, i) => <button key={o} className={`opt ${d ? (i === d.correct ? "right" : i === d.pick ? "wrong" : "") : ""}`} aria-pressed={(d?.pick ?? pick) === i} disabled={!!d} onClick={() => setPick(i)}>{o}</button>)}</div>
    {!d && pick >= 0 && <div className="stack"><p>How sure are you?</p><div className="row">{["Guessing", "Fairly sure", "Certain"].map((l, i) => <button key={l} className="btn alt" disabled={!!busy} onClick={async () => { const v = await act("quiz", { case: id, pick, sure: i + 1 }); if (v?.result) setBack(v.result); }}>{l}</button>)}</div></div>}
    {back?.sketch && <><p>{back.say?.say}</p><SketchView sketch={back.sketch} label={back.say?.say ?? ""} /></>}
    {d && <p className="note">{d.because}</p>}
  </div>;
}
export const Results = ({ res }: { res: { results: Result[]; error?: string } }) => <>{res.error && <p className="err">{plain(res.error)}</p>}{res.results.length > 0 && <div className="card">{res.results.map(r => <div key={r.name} className="test"><b className={r.ok ? "ok" : "no"}>{r.ok ? "Pass" : "Fail"}</b><span>{r.name}{r.error && <><br /><span className="soft small">{plain(r.error)}</span></>}</span></div>)}</div>}</>;

// ── Writing code. One small step at a time: the mentor says one thing, shows the same idea somewhere
// else, the student writes one to three lines and checks them. Every step can be opened at any time,
// and they can leave the steps and write it alone. We never write into their code.
type Saved = { code: string; done?: boolean; at?: number; shown?: number; alone?: boolean };
type How = { own: boolean; shown: number[] }; // own: without the steps. shown: the steps whose line they asked to see
const asked = new Map<string, Promise<CodeLesson | null>>();
const lessonOf = (task: string, act: Act) => { let p = asked.get(task); if (!p) { p = act("lesson", { task }).then(v => { const l = (v?.result as { steps?: CodeLesson } | undefined)?.steps ?? null; if (!l) asked.delete(task); return l; }); asked.set(task, p); } return p; };
function Drill({ task, s, act, talk, voice, next, onNext }: { task: Task; s: StudentState; act: Act; talk: Talk; voice: Voice; next?: string; onNext: () => void }) {
  // code from before this exercise was rewritten has another function in it, and is left behind
  const key = `lx-${s.me.id}-${task.id}`, fn = /function (\w+)/.exec(task.starter)![1], raw = answerOf<Saved>(s, task.id), saved = raw?.code?.includes(fn) ? raw : undefined, count = Math.max(...task.tests.map(t => t.step ?? -1)) + 1;
  const [code, setCode] = useState(() => { const here = localStorage.getItem(key); return here?.includes(fn) ? here : saved?.code ?? task.starter; });
  const [how, setHow] = useState<How>(() => { const first = { own: Boolean(saved?.alone), shown: [] as number[] }; try { return { ...first, ...JSON.parse(localStorage.getItem(`${key}-how`) ?? "{}") as Partial<How> }; } catch { return first; } });
  const [at, setAt] = useState(() => (saved?.done ? count : Math.min(saved?.at ?? 0, count))), [look, setLook] = useState(at), [done, setDone] = useState(Boolean(saved?.done));
  const [steps, setSteps] = useState<CodeLesson | null>(null), [lost, setLost] = useState(0), [hint, setHint] = useState(-1), [seen, setSeen] = useState<Record<number, { code: string; why: string }>>({});
  const [busy, setBusy] = useState(false), [good, setGood] = useState(""), [bad, setBad] = useState<{ text: string; was?: string } | null>(null), [res, setRes] = useState<Ran | null>(null), [ask, setAsk] = useState(false), [undo, setUndo] = useState("");
  const top = useRef<HTMLOListElement>(null), head = useRef<HTMLHeadingElement>(null), jump = useRef(false), said = useRef<HTMLDivElement>(null), tell = useRef<"" | "said" | "ask">(""), [aloud, setAloud] = useState(false);
  useEffect(() => { let on = true; void lessonOf(task.id, act).then(l => { if (!on) return; if (l) setSteps(l); else setLost(n => n + 1); }); return () => { on = false; }; }, [task.id, act]);
  // a new step starts at the top of the page, and an answer from the check or a hint is never left below the edge
  useEffect(() => {
    if (!jump.current && !tell.current) return; const next = jump.current; const asked = tell.current === "ask"; jump.current = false; tell.current = ""; if (next) head.current?.focus({ preventScroll: true });
    const el = next ? top.current : said.current, page = el?.closest(".desk"); if (!el || !page) return;
    const box = page.getBoundingClientRect(), up = el.getBoundingClientRect().top - box.top - 18, end = (asked ? el.parentElement!.querySelector(".answerbar") ?? el : res && !next ? el.nextElementSibling ?? el : el).getBoundingClientRect().bottom - box.bottom + 18, by = next ? up : Math.min(asked ? end : up, Math.max(0, end));
    if (by) page.scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const write = (v: string) => { setCode(v); localStorage.setItem(key, v); }, keep = (h: How) => { setHow(h); localStorage.setItem(`${key}-how`, JSON.stringify(h)); };
  const own = how.own || lost > 0 && !steps, step = steps?.[look], here = talk.about?.step === task.id, on = here && talk.state !== "off", hears = Boolean(step && voice.line?.say === step.line.say), plays = hears && voice.mode === "playing";
  const hear = () => { if (!step) return; if (plays) { voice.pause(); setAloud(false); return; } setAloud(true); if (hears && voice.mode === "paused") voice.resume(); else voice.play([step.line]); };
  const go = (k: number) => { voice.stop(); jump.current = true; setLook(k); setBad(null); setRes(null); if (aloud && steps?.[k]) voice.play([steps[k].line]); };
  // a step counts when its test holds, and the tests of all the steps before it
  const run = async (all: boolean) => {
    setBusy(true); setGood(""); setBad(null); const tests = all ? task.tests : task.tests.filter(t => t.step !== undefined), r = await runTests({ tests }, code), ok = r.results.filter(x => x.ok).map(x => x.name);
    let got = 0; while (got < count && !r.error && tests.every(t => t.step !== got || ok.includes(t.name))) got++;
    const far = Math.max(at, got), won = all && ok.length === task.tests.length; setBusy(false); setAt(far); setUndo(""); tell.current = "said"; if (won) setDone(true);
    if (all) setRes(r); else if (got > look) { go(got); setGood(task.tests.find(t => t.step === got - 1)?.yes ?? ""); }
    else { const t = tests.find(x => x.step === look && !ok.includes(x.name)) ?? tests.find(x => !ok.includes(x.name)); setBad({ text: plain(r.error ?? r.results.find(x => x.name === t?.name)?.error ?? "That does not work yet."), was: !r.error && t && t.step! < look ? t.name : undefined }); }
    await act("drill", { task: task.id, code, passed: ok, at: far, shown: Math.max(how.shown.length, saved?.shown ?? 0), alone: own });
  };
  const show = async () => { if (seen[look]) return; const v = await act("showLine", { task: task.id, step: look }), x = v?.result as { code?: string; why?: string } | undefined; if (!x?.code) return; tell.current = "said"; setSeen(m => ({ ...m, [look]: { code: x.code!, why: x.why ?? "" } })); if (!how.shown.includes(look)) keep({ ...how, shown: [...how.shown, look] }); };
  const about = { step: task.id, code: `The exercise: ${task.title}. ${task.story}\n${task.rules.join(". ")}.\n${own ? "They write it without the small steps." : step ? `They are at step ${look + 1} of ${count}: ${step.title}.` : "All the small steps work."} They have to find the line themselves.\n\nTheir code:\n${code}${bad ? `\n\nThe last check said: ${bad.text}` : ""}` };
  const last = !own && look >= count, whole = own || last;
  return <div className="bench" onKeyDownCapture={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && (e.target as HTMLElement).closest(".ed")) { e.preventDefault(); e.stopPropagation(); if (!busy) void run(whole); } }}>
    <div className="stack" style={{ gap: 6 }}><p className="lead2">{task.story}</p><p className="soft">{TRACKS.some(t => t.day1.some(d => d.step === task.id)) ? "Tomorrow your team needs this again, for the real shop." : "You can find a slow place in any program this way."}</p></div>
    {own ? <ul className="rules">{task.rules.map(r => <li key={r}>{r}.</li>)}</ul>
      : steps && <ol className="csteps" aria-label="Steps" ref={top}>{steps.map((x, k) => <li key={x.title}><button aria-current={k === look ? "step" : undefined} onClick={() => { setGood(""); go(k); }}>{k < at ? <Check aria-label="Done" /> : <i aria-hidden />}{x.title}</button></li>)}</ol>}
    {!own && <article className="cstep">
      <div aria-live="polite">{good && <p className="cgood"><Check aria-hidden /> {good}</p>}</div>
      {!steps ? <p className="soft">One moment.</p> : step ? <>
        <div className="chead"><h3 ref={head} tabIndex={-1}>{step.title}</h3><span className="soft small">Step {look + 1} of {count}</span></div>
        <div className="csay"><button className="ico main" aria-label={plays ? "Pause" : "Hear your mentor"} onClick={hear}>{plays ? <Pause aria-hidden /> : <Play aria-hidden />}</button><p>{step.line.say}</p></div>
        {step.example && <figure className="cex"><figcaption>The same idea somewhere else</figcaption><Lines code={step.example.code} /><p>{step.example.note}</p></figure>}
      </> : <><h3 ref={head} tabIndex={-1}>{done ? "Everything works" : "Now the whole function"}</h3><p>{done ? "The function does its job. You can go on playing with it, it stays finished." : "Every step works. The last tests are harder, and they look at everything together. Run them all."}</p></>}
    </article>}
    <Editor rows={task.starter.split("\n").length + 2} value={code} onChange={write} file={`${fn}.js`} note={own ? "Your code" : last ? "Your code" : `Your code, step ${look + 1}`} />
    <div className="row">{done && whole && next && <button className="btn" onClick={onNext}>Next: {taskName(next)} <ArrowRight aria-hidden /></button>}<button className={`btn ${done && whole ? "alt" : ""}`} disabled={busy} aria-keyshortcuts="Control+Enter Meta+Enter" title="Ctrl and Enter does the same" onClick={() => void run(whole)}>{busy ? "Checking" : whole ? "Run everything" : "Check this step"}</button>
      {!own && step && !seen[look] && <button className="btn alt" onClick={() => { if (hint === look) void show(); else { tell.current = "said"; setHint(look); } }}>{hint === look ? "Show me this line" : <><Lightbulb aria-hidden /> Give me a hint</>}</button>}
      <button className="btn alt" aria-expanded={ask || on} onClick={() => { if (ask || on) { talk.close(); setAsk(false); } else { tell.current = "ask"; setAsk(true); } }}><Hand aria-hidden /> Ask your mentor</button><span className="grow" />
      {undo ? <button className="link small" onClick={() => { write(undo); setUndo(""); }}>Bring my code back</button> : code !== task.starter && <button className="link small" onClick={() => { setUndo(code); write(task.starter); }}>Start over</button>}</div>
    <div aria-live="polite" className="cback" ref={said}>{bad && <div className="cbad"><b>{bad.was ? "Something from before stopped working" : "Not yet"}</b><p>{bad.was ? `${bad.was}. ` : ""}{bad.text}</p></div>}
      {!own && step && hint === look && <p className="chint"><Lightbulb aria-hidden /><span>{step.hint}</span></p>}
      {!own && step && seen[look] && <figure className="cex shown"><figcaption>One way to write it. Type it yourself, and you will still know it tomorrow.</figcaption><Lines code={seen[look].code} /><p>{seen[look].why}</p></figure>}
      {whole && done && res && res.results.every(r => r.ok) && !res.error && <p className="cgood"><Check aria-hidden /> All the tests pass.</p>}</div>
    {res && <Results res={res} />}
    {(ask || here && (on || talk.turns.length > 0)) && <div className="answerbar stack"><TalkBar talk={talk} about={about} start="Talk" hint={on ? undefined : "What is not clear? Your mentor sees your code."}>{on && <button className="btn alt sm" onClick={talk.close}>I am done</button>}</TalkBar>{here && talk.sketch && <SketchView sketch={talk.sketch} label="What your mentor drew" />}{here && <Words talk={talk} human={s.me.human} />}</div>}
    <div className="row"><span className="grow" />
      {steps ? <button className="link small" onClick={() => { voice.stop(); setRes(null); setBad(null); setGood(""); keep({ ...how, own: !how.own }); }}>{own ? "Take me through it step by step" : "I will write it on my own"}</button> : lost > 0 && <span className="soft small">The steps did not load. <button className="link" onClick={() => void lessonOf(task.id, act).then(l => { if (l) setSteps(l); })}>Try again</button></span>}</div>
  </div>;
}
const Lines = ({ code }: { code: string }) => <pre tabIndex={0}>{code.split("\n").map((l, i) => <span key={i}>{paint(l)}{"\n"}</span>)}</pre>;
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
