"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Hand, List, Pause, PenLine, Play, Presentation, Trash2, Volume2, VolumeX } from "lucide-react";
import Character from "@/components/workplace/Character";
import { CHAPTERS, DAY1_STEPS } from "@/lib/sprint/content";
import type { Beat, Block, Chapter, Sketch, Stroke } from "@/lib/sprint/types";
import { paint } from "./bits";
import { Dots, FromCompany, Heard, Karaoke, Pic, Speak, stepDone, useChapters, useConvo, type Props } from "./mentor";
import { AutoDrawn, Drawn, Scribble, drawSketch, sceneOf, snapshot, strokes, type Inked } from "./pen";
import { SPEEDS, usePlayer, type Player } from "./player";
import { Tasks, taskName } from "./Tasks";

export default function Day1(p: Props & { onNext: () => void }) {
  const all = useChapters(CHAPTERS.map(c => c.id));
  return all ? <Lesson {...p} all={all} /> : <main className="stage" style={{ flex: 1 }}><div className="in"><p className="soft">Opening your page</p></div></main>;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Lesson({ s, act, busy, extras, all, onNext }: Props & { onNext: () => void; all: Chapter[] }) {
  const beats = useMemo(() => all.flatMap(c => c.beats), [all]);
  const first = useMemo(() => all.map((_, i) => all.slice(0, i).reduce((n, c) => n + c.beats.length, 0)), [all]);
  const stops = useMemo(() => new Set(first.slice(1).map(n => n - 1)), [first]);
  const convo = useConvo(s, act, extras.thinking), { voice, now, think, clear, send } = convo;
  const [fresh, setFresh] = useState(!s.place && !s.answers.length), [turn, setTurn] = useState<number | null>(null), [asking, setAsking] = useState<{ sel?: string; image?: string } | null>(null), [soon, setSoon] = useState(false);
  const [look, setLook] = useState<{ key: string; board: boolean } | null>(null), [open, setOpen] = useState(false), [pen, setPen] = useState(false), [drawn, setDrawn] = useState<{ at: string; ink: Stroke[] }>({ at: "", ink: [] }), [ending, setEnding] = useState(false);
  const desk = useRef<HTMLDivElement>(null), margin = useRef<HTMLElement>(null), boardSvg = useRef<HTMLDivElement>(null), mySvg = useRef<SVGSVGElement>(null);

  const reveal = useCallback((id: string) => requestAnimationFrame(() => desk.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })), []);
  const player = usePlayer(beats, { quiet: voice.quiet, stops, ask: n => setTurn(n), end: () => { setLook({ key: "end", board: false }); reveal("turn"); } });
  const at = player.beat, ch = Math.max(0, first.findLastIndex(n => n <= at)), beat = beats[at], local = at - first[ch], chapter = CHAPTERS[ch], page = all[ch];
  const [task, setTask] = useState<Record<string, string>>({}), step = task[chapter.id] ?? chapter.steps.find(x => !stepDone(s, x)) ?? chapter.steps[0];

  // ── What is in front of the student: the page, or the board
  const sketch = now?.reply?.meta.sketch as Sketch | undefined, drawing = useMemo(() => (sketch ? drawSketch(sketch) : null), [sketch]);
  const key = `${at}`, sceneKey = beat.scene ?? "page", board = drawing ? true : look && (look.key === sceneKey || look.key === "end" && !player.playing) ? look.board : Boolean(beat.scene);
  const show = (b: boolean) => { if (drawing) clear(); setLook({ key: sceneKey, board: b }); };
  const scene = useMemo(() => sceneOf(page.beats, local), [page, local]);
  const list = useMemo(() => (scene ? strokes(scene.list) : []), [scene?.id, page]); // eslint-disable-line react-hooks/exhaustive-deps

  // their own lines belong to the drawing they were made on
  const spot = scene?.id ?? "", mine = drawn.at === spot ? drawn.ink : [], setMine = (ink: Stroke[]) => setDrawn({ at: spot, ink });

  // ── Coming back to the same second, on any day
  const placed = useRef(false), { seek, now: whereNow, playing } = player;
  useEffect(() => { if (placed.current) return; placed.current = true; const p = s.place, i = p ? all.findIndex(c => c.id === p.chapter) : -1; if (p && i >= 0) seek(first[i] + Math.min(p.beat, all[i].beats.length - 1), p.t, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const save = () => { const w = whereNow(), i = first.findLastIndex(n => n <= w.beat); void act("place", { chapter: all[i].id, beat: w.beat - first[i], t: w.t, board: false }); };
    if (!placed.current || fresh) return;
    if (!playing) { const t = setTimeout(save, 800); return () => clearTimeout(t); }
    const t = setInterval(save, 8000); return () => clearInterval(t);
  }, [playing, at, act, all, first, fresh, whereNow]);

  // ── Talking
  const quietDown = () => { clear(); setTurn(null); setAsking(null); setSoon(false); };
  const play = () => { quietDown(); setLook(null); player.play(); };
  const pause = () => player.pause();
  const goto = (n: number, t = 0, go = true) => { quietDown(); setLook(null); setOpen(false); setFresh(false); seek(n, t, go); };
  const raise = (more: { sel?: string; image?: string } = {}) => { player.pause(); clear(); setSoon(false); setAsking(more); };
  const tell = async (text: string) => {
    const q = turn !== null; setSoon(false);
    // after an answer, the lesson goes on by itself unless the mentor asked something back
    const v = await send("mentor", text, { step: `${chapter.id}.talk`, beat: local, text, answer: q, sel: asking?.sel, image: asking?.image }, () => { if (q) setSoon(true); });
    if (v && asking?.image) setPen(false);
    return v;
  };
  const back = now?.reply?.text.trim().endsWith("?"), { play: playOn } = player;
  useEffect(() => { if (!soon || back) return; const t = setTimeout(() => { clear(); setTurn(null); setAsking(null); setSoon(false); setLook(null); playOn(); }, 3500); return () => clearTimeout(t); }, [soon, back, clear, playOn]);

  // ── The mentor sits next to the sentence they are talking about
  const free = turn === null && !asking && !now;
  useLayoutEffect(() => {
    const d = desk.current, m = margin.current; if (!d || !m) return;
    const put = () => { const el = !board && beat.on ? d.querySelector<HTMLElement>(`[data-b="${beat.on}"]`) : null, top = el ? el.getBoundingClientRect().top - d.getBoundingClientRect().top - 6 : 40; m.style.setProperty("--y", `${Math.max(20, Math.min(d.clientHeight - m.offsetHeight - 16, top))}px`); };
    put(); d.addEventListener("scroll", put, { passive: true }); const o = new ResizeObserver(put); o.observe(m); o.observe(d);
    return () => { d.removeEventListener("scroll", put); o.disconnect(); };
  }, [beat, board, free]);
  useEffect(() => {
    const d = desk.current, el = beat.on && !board && playing ? d?.querySelector<HTMLElement>(`[data-b="${beat.on}"]`) : null; if (!d || !el) return;
    const r = el.getBoundingClientRect(), b = d.getBoundingClientRect(); if (r.top < b.top + 40 || r.top > b.top + b.height * 0.55) d.scrollTo({ top: d.scrollTop + r.top - b.top - b.height * 0.2, behavior: "smooth" });
  }, [beat, board, playing]);
  useEffect(() => { desk.current?.scrollTo({ top: 0 }); }, [ch]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => { keys.current = e => { if ((e.target as HTMLElement).closest("input,textarea,button,select,a") || e.metaKey || e.ctrlKey) return; if (e.key === " ") { e.preventDefault(); if (playing) pause(); else play(); } if (e.key === "ArrowRight" && at + 1 < beats.length) goto(at + 1, 0, playing); if (e.key === "ArrowLeft") goto(whereNow().t > 2 || at === 0 ? at : at - 1, 0, playing); }; });
  useEffect(() => { const k = (e: KeyboardEvent) => keys.current(e); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);

  if (fresh) return <Hello onStart={() => { setFresh(false); player.play(); }} />;
  const sections = page.blocks.filter(b => b.k === "h").map(b => { const i = page.blocks.indexOf(b), rest = page.blocks.slice(i), stop = rest.findIndex((x, n) => n > 0 && x.k === "h"), ids = (stop < 0 ? rest : rest.slice(0, stop)).map(x => x.id); return { b, n: page.beats.findIndex(x => x.on && ids.includes(x.on)) }; });
  const left = DAY1_STEPS.filter(x => x !== "wrap" && !stepDone(s, x)).length;
  return <div className="lesson">
    <aside className={`toc ${open ? "open" : ""}`} aria-label="Chapters">
      <ol>{CHAPTERS.map((c, i) => { const n = c.steps.filter(x => stepDone(s, x)).length; return <li key={c.id}>
        <button className="chap" aria-current={i === ch ? "true" : undefined} onClick={() => { if (i !== ch) goto(first[i], 0, playing); else { show(false); desk.current?.scrollTo({ top: 0, behavior: "smooth" }); } }}><Ring v={n / c.steps.length} />{c.name}</button>
        {i === ch && <ul>{sections.map(x => <li key={x.b.id}><button onClick={() => { if (x.n >= 0) goto(first[ch] + x.n, 0, playing); else show(false); reveal(`b-${x.b.id}`); }}>{x.b.t}</button></li>)}
          {c.steps.map(x => <li key={x} className="do"><button onClick={() => { player.pause(); quietDown(); show(false); setLook({ key: sceneKey, board: false }); setTask({ ...task, [c.id]: x }); setOpen(false); reveal("turn"); }}>{stepDone(s, x) ? <Check aria-label="Done" /> : <PenLine aria-hidden />}{taskName(x)}</button></li>)}</ul>}
      </li>; })}</ol>
      <button className="btn alt sm" onClick={() => { player.pause(); setEnding(true); }}>{stepDone(s, "wrap") ? "Day 1 is finished" : "Finish Day 1"}</button>
    </aside>

    <div className={`view ${board ? "onboard" : ""}`}>
      <div className="desk" ref={desk} inert={board}>
        <Sheet page={page} beats={page.beats} title={chapter.name} player={player} base={first[ch]} on={!board ? beat.on : undefined} onPlay={n => goto(first[ch] + n)} onAsk={sel => raise({ sel })} />
        <Tasks s={s} act={act} busy={busy} chapter={chapter} at={step} setAt={x => setTask({ ...task, [chapter.id]: x })} convo={convo} />
        <nav className="between" aria-label="Chapters nearby">{ch > 0 && <button className="btn alt" onClick={() => goto(first[ch - 1], 0, false)}><ChevronLeft aria-hidden /> {CHAPTERS[ch - 1].name}</button>}<span className="grow" />{ch + 1 < all.length ? <button className="btn" onClick={() => goto(first[ch + 1])}>{CHAPTERS[ch + 1].name} <ChevronRight aria-hidden /></button> : <button className="btn" onClick={() => setEnding(true)}>Finish Day 1</button>}</nav>
      </div>
      <div className="boardwrap" ref={boardSvg} inert={!board}>
        <div className="boardpaper">
          {drawing ? <AutoDrawn list={drawing} label={now!.reply!.text} /> : scene ? <Live key={scene.id} list={list} from={scene.from} beat={at} player={player} after={beat.scene !== scene.id} label={beat.say} /> : null}
          <Scribble value={mine} onChange={setMine} on={pen} svgRef={mySvg} />
        </div>
        <div className="row tools">
          <button className="btn alt sm" aria-pressed={pen} onClick={() => { if (!pen) player.pause(); setPen(!pen); }}><PenLine aria-hidden /> {pen ? "Put the pen down" : "Take the pen"}</button>
          {mine.length > 0 && <><button className="btn sm" onClick={async () => { const image = await snapshot([boardSvg.current?.querySelector<SVGSVGElement>("svg.ink"), mySvg.current]); raise({ image: image ?? undefined }); }}>Show it to your mentor</button><button className="ico" aria-label="Wipe my drawing" onClick={() => setMine([])}><Trash2 aria-hidden /></button></>}
        </div>
      </div>
    </div>

    <aside className="near" ref={margin} aria-label="Your mentor" onPointerDown={() => setSoon(false)} onFocus={() => setSoon(false)}>
      <Pic size={76} thinking={think} on={player.playing || voice.mode === "playing"} level={() => (player.playing ? player.mouth() : voice.line?.mouth ? voice.level() : null)} />
      <div className="words" aria-live="polite">
        <FromCompany s={s} />
        {now ? <><p className="you">{now.you}</p>{s.me.human && !think ? <p className="soft small">Sent. A person from the company will answer you here.</p> : now.reply ? <Heard text={now.reply.text} voice={voice} /> : <Dots />}</>
          : turn !== null ? <p className="cap">{beats[turn].ask}</p>
          : asking ? <p className="cap">{asking.image ? "Okay, let me see. What did you draw?" : asking.sel ? "Sure. What about this part?" : "Yeah, go ahead."}</p>
          : <Karaoke key={`say${at}`} beat={beat} index={at} player={player} />}
        {asking?.sel && !now && <p className="picked">{asking.sel}</p>}
        {(turn !== null || asking) && !think && <Speak key={`talk${turn}${asking ? "a" : ""}${now?.reply?.id ?? ""}`} label="Talk to your mentor" direct busy={!!busy} onListen={() => { voice.stop(); setSoon(false); }} auto={!now} hint={now ? "Say more, or go on" : "Talk or type"} onSend={tell} />}
        {!think && (now || turn !== null || asking) && <div className="row">{turn !== null || asking ? <button className={`btn sm ${soon && !back ? "soon" : now ? "" : "alt"}`} onClick={play}>{now ? "Keep going" : turn !== null ? "Skip this one" : "Never mind"}</button> : <button className="btn alt sm" onClick={quietDown}>Okay</button>}</div>}
        {turn !== null && !now && <Nudge key={`nudge${turn}`} />}
      </div>
    </aside>

    <Bar player={player} beats={beats} first={first} ch={ch} board={board} hasBoard={Boolean(scene)} show={show} onPlay={play} onPause={pause} quiet={voice.quiet} onQuiet={voice.mute} onAsk={() => raise()} onList={() => setOpen(!open)} onJump={() => { quietDown(); setLook(null); }} dataKey={key} />

    {ending && <div className="veil" role="dialog" aria-modal="true" aria-label="Finish Day 1" onClick={e => { if (e.target === e.currentTarget) setEnding(false); }}><div className="card stack">
      <h2>{left ? "You can stop here" : "That was a full day"}</h2>
      <p>{left ? `There ${left === 1 ? "is one exercise" : `are ${left} exercises`} you have not finished. This page stays open, so you can come back to any part of it, also on Day 2 and Day 3.` : "Every page and every exercise. Tomorrow you meet the owner of the shop, and everything you need for it was on these pages."}</p>
      <div className="row"><button className="btn" disabled={!!busy || (stepDone(s, "wrap") && s.team.day < 2)} onClick={async () => { if (!stepDone(s, "wrap")) await act("done", { step: "wrap" }); if (s.team.day >= 2) onNext(); }}>{s.team.day >= 2 ? <>Go to Day 2 <ArrowRight aria-hidden /></> : stepDone(s, "wrap") ? "Day 2 opens soon" : "Finish Day 1"}</button><button className="btn alt" onClick={() => setEnding(false)}>Stay on this page</button></div>
    </div></div>}
  </div>;
}

// ── The page
const marksFor = (beats: Beat[], id: string) => beats.flatMap((b, n) => b.marks.filter(m => m.on === id).map(m => ({ ...m, n })));
function Sheet({ page, beats, title, player, base, on, onPlay, onAsk }: { page: Chapter; beats: Beat[]; title: string; player: Player; base: number; on?: string; onPlay: (n: number) => void; onAsk: (sel: string) => void }) {
  const box = useRef<HTMLElement>(null), [pick, setPick] = useState<{ x: number; y: number; text: string } | null>(null);
  // the highlighter: everything said so far stays marked, the sentence being said is marked as you hear it
  useEffect(() => player.subscribe((b, t) => { for (const el of box.current?.querySelectorAll<HTMLElement>("[data-n]") ?? []) { const n = base + Number(el.dataset.n), a = Number(el.dataset.at), p = b > n ? 1 : b < n ? 0 : Math.max(0, Math.min(1, (t - a) / Number(el.dataset.d))); el.style.setProperty("--p", `${p * 100}%`); el.classList.toggle("inked", p > 0); } }), [player, base, page]);
  useEffect(() => { const up = () => setTimeout(() => { const s = getSelection(), text = s?.toString().trim() ?? "", b = box.current; if (!s || !b || text.length < 3 || text.length > 400 || !b.contains(s.anchorNode)) { setPick(null); return; } const r = s.getRangeAt(0).getBoundingClientRect(), o = b.getBoundingClientRect(); setPick({ x: r.left - o.left + r.width / 2, y: r.top - o.top, text }); }, 0); document.addEventListener("pointerup", up); return () => document.removeEventListener("pointerup", up); }, []);
  const inline = (b: Block): ReactNode => { let rest = b.t; const out: ReactNode[] = []; for (const m of marksFor(beats, b.id).filter(m => m.text).sort((x, y) => b.t.indexOf(x.text!) - b.t.indexOf(y.text!))) { const i = rest.indexOf(m.text!); if (i < 0) continue; out.push(rest.slice(0, i), <mark key={`${m.n}${m.text}`} data-n={m.n} data-at={m.at} data-d={Math.max(0.5, m.text!.length * 0.035)}>{m.text}</mark>); rest = rest.slice(i + m.text!.length); } return [...out, rest]; };
  return <article className="sheet" ref={box}>
    <h1>{title}</h1>
    {page.blocks.map(b => { const n = beats.findIndex(x => x.on === b.id), go = n >= 0 && <button className="from" aria-label="Hear your mentor on this part" title="Hear your mentor on this part" onClick={() => onPlay(n)}><Play aria-hidden /></button>;
      return <div key={b.id} id={`b-${b.id}`} data-b={b.id} className={`blk ${b.k} ${on === b.id ? "now" : ""}`}>{go}
        {b.k === "h" ? <h2>{b.t}</h2> : b.k === "code" ? <figure className="snip"><figcaption>{b.file}</figcaption><pre>{b.t.split("\n").map((l, i) => { const m = marksFor(beats, b.id).find(x => x.lines && i + 1 >= x.lines[0] && i + 1 <= x.lines[1]); return <span key={i} className="cl" {...(m ? { "data-n": m.n, "data-at": m.at, "data-d": 0.5 } : {})}>{paint(l)}{"\n"}</span>; })}</pre></figure> : <p>{inline(b)}</p>}</div>; })}
    {pick && <button className="btn sm askthis" style={{ left: pick.x, top: pick.y }} onPointerDown={e => e.preventDefault()} onClick={() => { onAsk(pick.text); setPick(null); getSelection()?.removeAllRanges(); }}><Hand aria-hidden /> Ask about this</button>}
  </article>;
}

// ── The board, drawn by the second
function Live({ list, from, beat, player, after, label }: { list: ReturnType<typeof strokes>; from: number; beat: number; player: Player; after: boolean; label: string }) {
  const api = useRef<Inked>(null);
  useEffect(() => { const still = matchMedia("(prefers-reduced-motion: reduce)").matches; return player.subscribe((b, t) => { if (b === beat) api.current?.show(from + (after ? 0 : still ? 1e3 : t)); }); }, [player, beat, from, after, list]);
  return <Drawn list={list} label={label} api={api} />;
}

function Bar({ player, beats, first, ch, board, hasBoard, show, onPlay, onPause, quiet, onQuiet, onAsk, onList, onJump, dataKey }: { player: Player; beats: Beat[]; first: number[]; ch: number; board: boolean; hasBoard: boolean; show: (b: boolean) => void; onPlay: () => void; onPause: () => void; quiet: boolean; onQuiet: () => void; onAsk: () => void; onList: () => void; onJump: () => void; dataKey: string }) {
  const rail = useRef<HTMLInputElement>(null), time = useRef<HTMLSpanElement>(null), was = useRef(false), { starts, total } = player, begin = starts[first[ch]], end = ch + 1 < first.length ? starts[first[ch + 1]] : total;
  useEffect(() => player.subscribe((b, t) => { const v = (starts[b] ?? 0) + t; if (rail.current) { rail.current.value = String(v); rail.current.parentElement!.style.setProperty("--at", `${(100 * v) / total}%`); } if (time.current) time.current.textContent = clock(Math.max(0, v - begin)); }), [player, starts, total, begin, end]);
  const chapters = first.map((n, i) => ({ a: starts[n], b: i + 1 < first.length ? starts[first[i + 1]] : total }));
  return <footer className="bar2" data-beat={dataKey}>
    <button className="ico only" onClick={onList} aria-label="Chapters"><List aria-hidden /></button>
    <button className="ico main" onClick={player.playing ? onPause : onPlay} aria-label={player.playing ? "Pause" : "Play"}>{player.playing ? <Pause aria-hidden /> : <Play aria-hidden />}</button>
    <div className="rail">
      <div className="segs" aria-hidden>{chapters.map((c, i) => <i key={i} style={{ left: `${(100 * c.a) / total}%`, width: `calc(${(100 * (c.b - c.a)) / total}% - 3px)` }} className={i === ch ? "on" : ""} />)}</div>
      <div className="run" aria-hidden />
      <div aria-hidden>{beats.map((b, i) => b.ask && <b key={i} className="q" style={{ left: `${(100 * (starts[i] + b.secs)) / total}%` }} />)}</div>
      <input ref={rail} type="range" min={0} max={total} step={0.1} defaultValue={0} aria-label={`Where you are in Day 1. ${CHAPTERS[ch].name}`} onPointerDown={() => { was.current = player.playing; player.pause(); onJump(); }} onChange={e => player.goto(+e.target.value, false)} onPointerUp={() => { if (was.current) player.play(); }} />
    </div>
    <span className="time soft small"><span ref={time} /><span className="tot"> of {clock(end - begin)}</span></span>
    <button className="spd" aria-label="Speed" title="Speed" onClick={() => player.setSpeed(SPEEDS[(SPEEDS.indexOf(player.speed) + 1) % SPEEDS.length])}>{player.speed}×</button>
    <button className="ico" onClick={onQuiet} aria-label={quiet ? "Turn sound on" : "Turn sound off"}>{quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>
    <div className="flip" role="group" aria-label="Page or board"><button aria-pressed={!board} onClick={() => show(false)}><BookOpen aria-hidden /><span>Page</span></button><button aria-pressed={board} disabled={!hasBoard} onClick={() => show(true)}><Presentation aria-hidden /><span>Board</span></button></div>
    <button className="btn sm" aria-label="Ask" onClick={onAsk}><Hand aria-hidden /> <span className="lbl">Ask</span></button>
  </footer>;
}
const Ring = ({ v }: { v: number }) => <svg viewBox="0 0 20 20" className="prog" aria-hidden><circle cx="10" cy="10" r="8" /><circle cx="10" cy="10" r="8" pathLength="100" strokeDasharray={`${v * 100} 100`} className="v" /></svg>;
function Nudge() {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 90_000); return () => clearTimeout(t); }, []);
  return on ? <p className="soft small">No rush. If nothing comes, skip it. You can always come back to this second.</p> : null;
}
const Hello = ({ onStart }: { onStart: () => void }) => (
  <main className="stage first" style={{ flex: 1 }}><div className="in"><div className="card hello">
    <div className="pose"><Character name="mentor" /></div>
    <div className="txt">
      <h1>180 pairs of sneakers. About 300 sold.</h1>
      <p className="lead">A sneaker shop in Amman had a terrible launch night. The next one is coming, and it is yours to fix.</p>
      <p><b>Today</b> we read, draw and break things together, until you know how a shop like this works on the inside. <b>Tomorrow</b> you meet the owner, and build a plan alone and then with your team. <b>On the last day</b> you write the code and live through launch night.</p>
      <p>Stop me, skip me, go back, ask me anything. Nothing here is locked.</p>
      <button className="btn" onClick={onStart}>Sit down with your mentor <ArrowRight aria-hidden /></button>
      <p className="soft small">Turn your sound on. You should know what a function, a loop and a database table are. Nobody expects more.</p>
    </div>
  </div></div></main>
);
