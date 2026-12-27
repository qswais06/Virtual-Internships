"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, PencilLine, Play, Pause, Plus, X } from "lucide-react";
import type { Note, Trial } from "@/lib/sprint/types";
import { DocEditor, Drawing, Lists } from "./bits";
import { Corner, Dots, Heard, Karaoke, Pic, Speak, useConvo, type Props } from "./mentor";
import { Drawn, sceneOf, strokes, type Inked } from "./pen";
import { usePlayer } from "./player";
import { Room } from "./Room";
import { Run, Try } from "./Trials";

type At = "intro" | "call" | "notes" | "plan" | "room";
const STEPS = [["call", "The owner"], ["notes", "Your notes"], ["plan", "Your solution"], ["room", "Your team"]] as const;
export default function Day2(p: Props & { onNext: () => void }) {
  const { s } = p, talked = s.messages.some(m => m.thread === "client" && m.role === "student");
  const [at, setAt] = useState<At>(s.designDone ? "room" : s.design.parts.length ? "plan" : talked ? "call" : "intro");
  if (at === "intro") return <Intro {...p} go={() => setAt("call")} />;
  const nav = <div className="steps3" role="group" aria-label="Day 2">{STEPS.map(([k, l]) => { const ok = k === "call" || k === "room" ? k === "call" || s.designDone : talked || s.designDone; return <button key={k} aria-pressed={at === k} disabled={!ok} title={ok ? undefined : k === "room" ? "Opens when your own solution is in" : "Opens after your first question"} onClick={() => setAt(k)}>{((k === "call" || k === "notes") && s.design.parts.length > 0 || k === "plan" && s.designDone || k === "room" && s.solution?.sentAt) && <Check aria-hidden />}{l}</button>; })}<button aria-pressed={false} onClick={() => setAt("intro")}>What is today about?</button></div>;
  const q = { ...p, nav, go: setAt };
  return at === "call" ? <Call {...q} /> : at === "notes" ? <Notes {...q} /> : at === "plan" ? <Plan {...q} /> : <Room {...q} />;
}
export type Step = Props & { nav: React.ReactNode; go: (x: At) => void };

function Intro({ extras, s, go }: Props & { go: () => void }) {
  const beats = extras.day2, api = useRef<Inked>(null), scene = sceneOf(beats, 0)!, [list] = useState(() => strokes(scene.list)), [over, setOver] = useState(false), [quiet] = useState(() => localStorage.getItem("lx-quiet") === "1");
  const player = usePlayer(beats, { quiet, ask: () => {}, end: () => setOver(true) }), { subscribe } = player;
  useEffect(() => subscribe((b, t) => api.current?.show(scene.list[b].from + t)), [subscribe, scene]);
  return <main className="stage" style={{ flex: 1 }}><div className="in">
    <h1>Yesterday you learned it. Today you use it.</h1>
    <div className="boardpaper flat"><Drawn list={list} h={600} label="You talk to the owner, take notes, make your own solution and bring it to your team" api={api} /></div>
    <div className="row hostline"><Pic size={72} on={player.playing} level={player.mouth} /><div className="grow"><Karaoke key={player.beat} beat={beats[player.beat]} index={player.beat} player={player} /></div>
      <button className="btn alt" onClick={() => { setOver(false); if (player.playing) player.pause(); else player.play(); }}>{player.playing ? <><Pause aria-hidden /> Pause</> : <><Play aria-hidden /> {over ? "Once more" : player.now().at > 0.2 ? "Go on" : "Tell me about today"}</>}</button>
      <button className="btn" onClick={go}>{s.designDone ? "Back to your work" : "Meet the owner"} <ArrowRight aria-hidden /></button></div>
  </div></main>;
}

// ── The notebook. It fills itself during the call, and every line can be changed.
function Pad({ s, act, big }: Pick<Props, "s" | "act"> & { big?: boolean }) {
  const [edit, setEdit] = useState<{ i: number; t: string } | null>(null), [old] = useState(s.pad.length), end = useRef<HTMLDivElement>(null), topics = [...new Set(s.pad.map(n => n.topic))], lock = s.designDone;
  const save = (pad: Note[]) => act("pad", { pad });
  const keep = () => { if (!edit) return; const t = edit.t.trim(); void save(edit.i < 0 ? (t ? [...s.pad, { topic: "My own", text: t, q: 0 }] : s.pad) : t ? s.pad.map((n, i) => (i === edit.i ? { ...n, text: t } : n)) : s.pad.filter((_, i) => i !== edit.i)); setEdit(null); };
  const line = <input autoFocus className="ink-in" aria-label="Your note" value={edit?.t ?? ""} maxLength={240} onChange={e => setEdit({ ...edit!, t: e.target.value })} onBlur={keep} onKeyDown={e => { if (e.key === "Enter") keep(); if (e.key === "Escape") setEdit(null); }} />;
  useEffect(() => { if (!big && s.pad.length > old) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [s.pad.length, old, big]);
  return <div className={`pad ${big ? "big2" : ""}`}><h2>Your notebook</h2>
    <div className="pages">{topics.map(t => <section key={t}><h3>{t}</h3><ul>{s.pad.map((n, i) => n.topic === t && <li key={`${i}${n.q}`} className={i >= old ? "new" : ""} style={{ "--n": n.text.length } as React.CSSProperties}>{edit?.i === i ? line : <button disabled={lock} title={lock ? undefined : "Change this note"} onClick={() => setEdit({ i, t: n.text })}><span>{n.text}</span></button>}{!lock && edit?.i !== i && <button className="drop" aria-label={`Remove: ${n.text}`} onClick={() => save(s.pad.filter((_, j) => j !== i))}><X aria-hidden /></button>}</li>)}</ul></section>)}</div>
    {edit?.i === -1 ? line : !lock && <button className="link small" onClick={() => setEdit({ i: -1, t: "" })}><Plus aria-hidden style={{ width: 14, height: 14, display: "inline", verticalAlign: "-2px" }} /> Write something yourself</button>}
    <div ref={end} /></div>;
}

function Call({ s, act, busy, extras, nav, go }: Step) {
  const convo = useConvo(s, act, [], "client"), { voice, now, think, send } = convo, [turn, setTurn] = useState(0), msgs = s.messages.filter(m => m.thread === "client"), asked = msgs.filter(m => m.role === "student").length, over = s.designDone || s.questionsLeft === 0;
  const { play } = voice, talking = voice.mode === "playing";
  useEffect(() => { void act("startClient"); if (!asked) play(extras.owner, () => setTurn(1)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const last = msgs.filter(m => m.role === "client").at(-1);
  return <><main className="stage" style={{ flex: 1 }}><div className="in wide">{nav}
    <div className="callgrid">
      <section className="stack">
        <div className="tile"><Shelf /><div className="them"><Pic who="manager" voice={voice} thinking={think} size={330} /></div><span className="nametag">The owner of Rasif</span>
          <div className="sub" aria-live="polite">{think ? <Dots /> : now?.reply ? <Heard text={now.reply.text} voice={voice} /> : talking && voice.line ? <p className="cap">{voice.line.say}</p> : <p className="cap">{asked && last ? last.text : "I'm not a computer person. So please, ask me anything, but in normal words, okay?"}</p>}</div>
          {voice.mode === "blocked" && <button className="btn sm hearbtn" onClick={voice.resume}><Play aria-hidden /> Turn on the sound</button>}</div>
        {over ? <p className="card">The call is over. The owner is back in the shop, and everything they said is in your notebook.</p> : <div className="card stack">
          {now && <p className="you">{now.you}</p>}
          <Speak label="Talk to the owner" direct busy={!!busy} auto={turn} onListen={voice.stop} hint="Ask anything, in simple words" onSend={t => send("ask", t, { text: t }, () => setTurn(n => n + 1))} />
          <div className="row"><p className="soft small grow">They have time for {s.questionsLeft} more questions. They will not tell you what matters, because they do not know what matters.</p>{!asked && !talking && <button className="link small" onClick={() => play(extras.owner, () => setTurn(n => n + 1))}>Hear them again</button>}</div></div>}
        {asked > 0 && <details><summary>Everything you both said</summary><div className="stack" style={{ paddingTop: 10 }}>{msgs.map(m => <div key={m.id} className={`turnmsg ${m.role === "student" ? "me" : ""}`}><b>{m.role === "student" ? "You" : "The owner"}</b><p>{m.text}</p></div>)}</div></details>}
      </section>
      <aside className="stack"><Pad s={s} act={act} />
        {!s.designDone && <><p className="forming">{s.draftParts ? <><PencilLine aria-hidden /> Your first solution is already taking shape from what you ask.</> : asked ? <><PencilLine aria-hidden /> Keep asking. Your first solution grows out of these notes.</> : null}</p>
          {asked > 0 && <button className="btn" onClick={() => go("notes")}>I have what I need <ArrowRight aria-hidden /></button>}</>}</aside>
    </div></div></main><Corner s={s} act={act} busy={busy} extras={extras} step="call" /></>;
}
// the shop behind the owner
const Shelf = () => <svg className="shelf" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="800" height="450" fill="#d7e6ea" /><rect y="360" width="800" height="90" fill="#c3d5da" />{[90, 200, 310].map((y, r) => <g key={y}><rect x="0" y={y} width="800" height="9" fill="#a8bfc6" />{Array.from({ length: 9 }, (_, i) => { const x = 14 + i * 90 + (r % 2) * 14, c = ["#e9f4f7", "#1a93ac", "#f2d9a6", "#ffffff", "#e6a6a4"][(i * 2 + r) % 5]; return (i + r) % 4 === 3 ? <g key={i}><rect x={x} y={y - 34} width="62" height="34" rx="3" fill={c} /><rect x={x} y={y - 34} width="62" height="9" rx="3" fill="rgba(12,27,42,.12)" /></g> : <path key={i} d={`M${x} ${y - 2}v-20q8 5 18 0q10 9 30 11q16 2 16 9z`} fill={c} stroke="rgba(12,27,42,.16)" />; })}</g>)}</svg>;

function Notes({ s, act, busy, extras, nav, go }: Step) {
  const [t, setT] = useState(s.notes), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return <><main className="stage" style={{ flex: 1 }}><div className="in wide">{nav}
    <div className="stack" style={{ gap: 6 }}><h1>Read your notes once more</h1><p className="lead">Is everything right? Change what is wrong. Then say in your own words what the real problems are.</p></div>
    <div className="notegrid"><Pad s={s} act={act} big />
      <div className="card stack"><h2>What do you think is going on?</h2><p className="soft">Which of these have you seen before, on Day 1? What scares you the most about the next launch?</p>
        <textarea className="field" rows={9} aria-label="Your own thoughts" value={t} disabled={s.designDone} placeholder="I think the real problem is" onChange={e => { const v = e.target.value; setT(v); clearTimeout(timer.current); timer.current = setTimeout(() => act("notes", { text: v }), 700); }} />
        <div className="row"><button className="btn" disabled={!!busy} onClick={async () => { clearTimeout(timer.current); await act("notes", { text: t }); go("plan"); }}>{s.design.parts.length ? "Back to my solution" : "Make my first solution"} <ArrowRight aria-hidden /></button>{!s.designDone && s.questionsLeft > 0 && <button className="btn alt" onClick={() => go("call")}>Ask the owner something else</button>}</div></div></div>
  </div></main><Corner s={s} act={act} busy={busy} extras={extras} step="design" /></>;
}

function Plan({ s, act, busy, extras, nav, go }: Step) {
  const [edit, setEdit] = useState(false), [why, setWhy] = useState(""), [trial, setTrial] = useState<Trial | null>(null), [run, setRun] = useState(0), msgs = s.messages.filter(m => m.thread === "builder"), empty = !s.design.parts.length, asked = useRef(false);
  useEffect(() => { if (empty && !s.designDone && !asked.current) { asked.current = true; void act("draft"); } }, [empty, s.designDone, act]);
  const last = msgs.at(-1), talk = useRef<HTMLDivElement>(null);
  useEffect(() => { const b = talk.current; if (b) b.scrollTop = b.scrollHeight; }, [last?.id, busy]);
  if (empty) return <main className="stage" style={{ flex: 1 }}><div className="in wide">{nav}<div className="card stack" style={{ alignItems: "flex-start" }}><h1>Putting what you know on paper</h1><p className="soft">This comes only from your notes and your questions. The clever part is still yours.</p><Dots /></div></div></main>;
  return <><main className="stage" style={{ flex: 1 }}><div className="in wide">{nav}
    <div className="row"><div className="grow stack" style={{ gap: 6 }}><h1>{s.designDone ? "The solution you handed in" : "Your first solution"}</h1>{!s.designDone && <p className="lead">It grew out of your call. Now change it, and try to break it.</p>}</div>{!s.designDone && !edit && <button className="btn alt sm" onClick={() => { setTrial(null); setEdit(true); }}>Edit by hand</button>}</div>
    {edit ? <DocEditor doc={s.design} busy={!!busy} onClose={() => setEdit(false)} onSave={async d => { if (await act("design", { doc: d })) setEdit(false); }} /> : <div className="plangrid">
      <div className="stack">{trial ? <Run key={run} doc={s.design} trial={trial} onClose={() => setTrial(null)} /> : <Drawing doc={s.design} />}
        <Try tests={s.tests} busy={busy} onTry={async x => { const v = await act("trial", x); if (v?.result?.trial) { setTrial(v.result.trial); setRun(run + 1); } return v; }} />
        <Lists doc={s.design} /></div>
      {!s.designDone && <aside className="stack">
        <div className="card stack change"><h2>What would you change?</h2><p className="soft small">Say it like you would to a friend with a pencil. It draws what you decide, and it will not think of problems for you.</p>
          {(msgs.length > 0 || busy === "build") && <div className="said" ref={talk}>{msgs.slice(-8).map(m => <div key={m.id} className={`turnmsg ${m.role === "student" ? "me" : ""}`}><p>{m.text}</p></div>)}{busy === "build" && <Dots />}</div>}
          <Speak label="What to change" direct rows={3} busy={!!busy} hint="Check and take the stock in one step, so" onSend={async t => { setTrial(null); return act("build", { text: t }); }} /></div>
        <div className="card stack"><h2>Ready for your team?</h2><p className="soft">They see this solution and your notes, and it cannot change after that. Do not polish it. You will build the final one together.</p>
          <textarea className="field" rows={4} aria-label="Why did you build it this way?" placeholder="Why this way? What are you least sure about?" value={why} onChange={e => setWhy(e.target.value)} /><div><button className="btn" disabled={!why.trim() || !!busy} onClick={async () => { if (await act("submitDesign", { why })) go("room"); }}>Bring it to my team</button></div></div>
      </aside>}
    </div>}
  </div></main><Corner s={s} act={act} busy={busy} extras={extras} step="design" /></>;
}
