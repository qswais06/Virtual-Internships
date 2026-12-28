"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Circle, Pause, Play } from "lucide-react";
import { signs } from "@/lib/sprint/board";
import { fileOf, trackOf } from "@/lib/sprint/build";
import type { Trial } from "@/lib/sprint/types";
import { Board } from "./Board";
import { Make } from "./Make";
import { Meeting, Part } from "./Meeting";
import { Corner, Dots, Karaoke, Pic, Speak, type Props } from "./mentor";
import { Drawn, sceneOf, strokes, type Inked } from "./pen";
import { usePlayer } from "./player";
import { Room } from "./Room";
import { Try, Walk } from "./Trials";

export type At = "intro" | "part" | "call" | "board" | "make" | "room";
const STEPS = [["call", "The meeting"], ["board", "The whiteboard"], ["make", "Your file"], ["room", "Your team"]] as const;
export default function Day2(p: Props & { onNext: () => void }) {
  const { s } = p, talked = s.messages.some(m => m.thread === "client" && m.role === "student"), drawn = s.design.parts.length > 0, left = Boolean(s.meeting?.left) || drawn || s.designDone;
  const [wonder, setWonder] = useState(""), [want, setAt] = useState<At>(s.designDone ? "room" : s.git ? "make" : left ? "board" : talked ? "call" : "intro");
  const at = want === "make" && !s.git ? "board" : want;
  if (at === "intro") return <Intro {...p} go={() => setAt("part")} />;
  if (at === "part") return <Part s={s} act={p.act} busy={p.busy} go={() => setAt("call")} />;
  const open: Record<string, [boolean, string]> = { call: [true, ""], board: [left, "Opens after the meeting"], make: [Boolean(s.git), "Opens when your whiteboard makes the files"], room: [s.designDone, "Opens when your branch is with your team"] }, done: Record<string, boolean> = { call: left, board: Boolean(s.git), make: s.designDone, room: Boolean(s.solution?.sentAt) };
  const nav = <div className="steps3" role="group" aria-label="Day 2">{STEPS.map(([k, l]) => <button key={k} aria-pressed={at === k} disabled={!open[k][0]} title={open[k][0] ? undefined : open[k][1]} onClick={() => setAt(k)}>{done[k] && <Check aria-hidden />}{l}</button>)}<button aria-pressed={false} onClick={() => setAt("part")}>{trackOf(s.track)?.name ?? "Your part"} is yours</button></div>;
  const q = { ...p, nav, go: (x: At) => { setWonder(""); setAt(x); }, wonder, ask: (x: string) => { setWonder(x); setAt("call"); } };
  return at === "call" ? <Meeting {...q} /> : at === "board" ? <Draw {...q} /> : at === "make" ? <Make {...q} /> : <Room {...q} />;
}
export type Step = Props & { nav: React.ReactNode; go: (x: At) => void; wonder: string; ask: (q: string) => void };

function Intro({ extras, s, go }: Props & { go: () => void }) {
  const beats = extras.day2, api = useRef<Inked>(null), scene = sceneOf(beats, 0)!, [list] = useState(() => strokes(scene.list)), [over, setOver] = useState(false), [quiet] = useState(() => localStorage.getItem("lx-quiet") === "1");
  const player = usePlayer(beats, { quiet, ask: () => {}, end: () => setOver(true) }), { subscribe } = player;
  // the finished drawing waits here until they press play
  const begun = useRef(false);
  useEffect(() => { api.current?.show(1e6); return subscribe((b, t) => { if (begun.current) api.current?.show(scene.list[b].from + t); }); }, [subscribe, scene]);
  return <main className="stage" style={{ flex: 1 }}><div className="in">
    <h1>Yesterday you learned it. Today you use it.</h1>
    <div className="boardpaper flat"><Drawn list={list} h={600} label="You talk to the owner, take notes, make your own solution and bring it to your team" api={api} /></div>
    <div className="row hostline"><Pic size={72} on={player.playing} level={player.mouth} /><div className="grow"><Karaoke key={player.beat} beat={beats[player.beat]} index={player.beat} player={player} /></div>
      <button className="btn alt" onClick={() => { begun.current = true; setOver(false); if (player.playing) player.pause(); else player.play(); }}>{player.playing ? <><Pause aria-hidden /> Pause</> : <><Play aria-hidden /> {over ? "Once more" : player.now().at > 0.2 ? "Go on" : "Tell me about today"}</>}</button>
      <button className="btn" onClick={go}>{s.designDone ? "Back to your work" : "What is my part?"} <ArrowRight aria-hidden /></button></div>
  </div></main>;
}

// ── The whiteboard: read the notes once more, put them on the board and draw a first solution
function Draw({ s, act, busy, nav, go, ask }: Step) {
  const [thought, setThought] = useState(s.notes), timer = useRef<ReturnType<typeof setTimeout>>(undefined), [trial, setTrial] = useState<{ t: Trial; n: number } | null>(null), [ring, setRing] = useState<{ part?: string; tone: string }>({ tone: "" }), t = trackOf(s.track)!, lock = s.designDone, page = s.meeting?.page ?? [];
  const msgs = s.messages.filter(m => m.thread === "builder").slice(-2), list = signs(s.design, t.file, fileOf), ok = list.filter(x => x.ok).length, mine = s.design.parts.some(p => fileOf(p) === t.file), empty = !s.design.parts.length, on = new Set(s.design.stickies?.map(x => x.text)), lines = s.pad.filter(n => n.text.trim() && !n.head);
  const make = async () => { clearTimeout(timer.current); await act("notes", { text: thought }); if (await act("make")) go("make"); };
  return <><main className="stage" style={{ flex: 1 }}><div className="in full">{nav}
    <div className="stack" style={{ gap: 6 }}><h1>{lock ? "Your first solution" : empty ? "An empty board, and it is yours" : "Your first solution"}</h1>{!lock && <p className="lead">Read your notes once more, then draw the simplest thing that could work. Your part is {t.name.toLowerCase()}, and the rest can stay rough.</p>}
      <label className="real"><span>The real problem is</span><textarea rows={1} value={thought} disabled={lock} placeholder="finish this sentence in your own words" onChange={e => { const v = e.target.value; setThought(v); clearTimeout(timer.current); timer.current = setTimeout(() => act("notes", { text: v }), 700); }} /></label></div>
    <Board side doc={s.design} own={t.part.name} ring={trial ? ring.part : undefined} tone={ring.tone} onAsk={lock ? undefined : ask} onEdit={lock ? undefined : doc => { if (trial) setTrial(null); return act("design", { doc }); }}
      under={<div className="stack">{trial && <Walk key={trial.n} doc={s.design} trial={trial.t} onAt={setRing} onClose={() => setTrial(null)} />}
        {s.design.parts.length > 1 && <div className={lock ? "" : "pair wide2"}><Try tests={s.tests} busy={busy} onTry={async x => { const v = await act("trial", x); if (v?.result?.trial) setTrial({ t: v.result.trial, n: (trial?.n ?? 0) + 1 }); return v; }} />
          {!lock && <section className="try stack"><h3>Or say it, and the pencil draws it</h3>{busy === "build" ? <Dots /> : msgs.at(-1)?.role !== "student" && msgs.at(-1) && <p className="small soft">{msgs.at(-1)!.text}</p>}<Speak label="What to draw or change" rows={2} busy={!!busy} hint="Put a waiting line between the website and the payments" onSend={async x => { setTrial(null); return act("build", { text: x }); }} /></section>}</div>}</div>}
      aside={<aside className="baside stack">
        <section className="strips"><h2>From your notebook</h2>{!lock && lines.length > 0 && <p className="small soft">Drag a line onto the board, or press it.</p>}
          <ul>{lines.map((n, i) => <li key={i}><button type="button" className={on.has(n.text) ? "used" : ""} disabled={lock} data-note={n.text}>{n.text}</button></li>)}</ul>{!lines.length && <p className="small">You wrote nothing down in the meeting. {!lock && <button className="link" onClick={() => go("call")}>Go back and write some notes</button>}</p>}
          {page.length > 0 && <><h3>From the mentor&apos;s page</h3><ul className="theirs">{page.map(x => <li key={x}><button type="button" className={on.has(x) ? "used" : ""} disabled={lock} data-note={x}>{x}</button></li>)}</ul></>}
          {!lock && lines.length > 0 && <button className="link small" onClick={() => go("call")}>Change my notes, or ask something else</button>}</section>
        {!lock && <section className="card stack"><b>{ok === list.length ? "This is a good first version" : "A good first version has"}</b><ul className="signs">{list.map(x => <li key={x.id} className={x.ok ? "ok" : ""}>{x.ok ? <Check aria-hidden /> : <Circle aria-hidden />}<span>{x.name}</span></li>)}</ul>
          <button className={`btn ${ok > 2 && mine ? "" : "alt"}`} disabled={!mine || !!busy} onClick={make}>{s.git ? "Back to my file" : "Make my files"} <ArrowRight aria-hidden /></button><p className="small soft">{mine ? "Every part of ours becomes a file. You can still change the board later." : `Drag ${t.part.name} onto the board first. That one becomes your file.`}</p></section>}
        {lock && <button className="btn" onClick={() => go("room")}>Go to your team <ArrowRight aria-hidden /></button>}
      </aside>} />
  </div></main><Corner s={s} act={act} step="design" /></>;
}
