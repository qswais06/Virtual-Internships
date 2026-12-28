"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, GitBranch, MessageCircleQuestion, Pause, Phone, Play, Star, X } from "lucide-react";
import { TRACKS, trackOf } from "@/lib/sprint/build";
import type { Line, Slip as Paper } from "@/lib/sprint/types";
import type { Step } from "./Day2";
import { Corner, Dots, Pic, TalkBar, type Props } from "./mentor";
import { Pad } from "./Pad";
import { lastTurns, tail, useTalk } from "./talk";
import { useVoice, type Voice } from "./voice";

// Small drawings in the mentor's pen, 64 by 48. In the row of things to find out they are the only hint.
const D: Record<string, string[]> = {
  door: ["M20 44V6q12 -3 25 0V44", "M12 44h42", "M39 26v1", "M26 14h12v8H26z"],
  mail: ["M8 12q24 -3 48 0v27q-24 2 -48 0z", "M9 13L32 29L55 13"],
  finger: ["M29 46V22q0 -5 4 -5t4 5v10q9 0 13 4v10", "M29 34q-7 -6 -10 0l9 12", "M24 12q8 -9 18 0", "M19 7q13 -12 28 0"],
  robot: ["M15 16h34v24H15z", "M32 16V7", "M32 5v1", "M25 25v3M39 25v3", "M25 34h14", "M10 24v8M54 24v8"],
  crowd: ["M20 20a6 6 0 1 0 .1 0", "M44 20a6 6 0 1 0 .1 0", "M32 10a7 7 0 1 0 .1 0", "M9 45q2 -12 12 -12M55 45q-2 -12 -12 -12", "M20 45q0 -17 12 -17t12 17"],
  tea: ["M14 20h30v14q-2 9 -15 9t-15 -9z", "M44 23q10 0 8 8q-2 5 -9 4", "M23 14q-4 -4 0 -9M33 14q-4 -4 0 -9"],
  star: ["M32 5l8 15l17 3l-12 12l3 16l-16 -8l-16 8l3 -16L7 23l17 -3z"],
  clock: ["M32 6a19 19 0 1 0 .1 0", "M32 14v12l9 6"],
  card: ["M8 11h48v28H8z", "M8 19h48", "M15 31h11", "M40 28l8 8M48 28l-8 8"],
  ladder: ["M20 46L26 4M44 46L38 4", "M24 14h16M23 24h18M22 34h20"],
  coin: ["M32 5a19 19 0 1 0 .1 0", "M26 17v14q0 5 -4 5M34 17v18M34 17q10 0 10 9t-10 9"],
  eyes: ["M18 14a11 11 0 1 0 .1 0", "M46 14a11 11 0 1 0 .1 0", "M21 25v2M49 25v2", "M9 9q7 -6 15 -2M40 7q8 -4 15 2"],
};
export const Doodle = ({ name, size = 56, color = "#1d3a5f" }: { name: string; size?: number; color?: string }) => <svg viewBox="0 0 64 50" width={size} height={size * 0.78} className="doodle" aria-hidden fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{(D[name] ?? D.star).map((d, i) => <path key={i} d={d} />)}</svg>;

// ── Before the call: everybody gets one part of the solution to answer for.
export function Part({ s, act, busy, go }: Pick<Props, "s" | "act" | "busy"> & { go: () => void }) {
  const voice = useVoice(), mine = trackOf(s.track), m = s.meeting, locked = Boolean(s.git) || s.messages.some(x => x.thread === "client" && x.role === "student"), { play, stop } = voice;
  const say = m?.line.say; useEffect(() => { if (m && !locked) play([m.line]); return stop; }, [say]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mine || !m) return null;
  return <main className="stage" style={{ flex: 1 }}><div className="in">
    <div className="stack" style={{ gap: 6 }}><h1>You are the one for {mine.name.toLowerCase()}</h1><p className="lead">{mine.job} The others count on you for this.</p></div>
    <div className="lanes">{TRACKS.map(t => { const who = s.lanes.filter(l => l.id === t.id), me = t.id === s.track, free = who.every(l => !l.by); return <section key={t.id} className={`lane ${t.id} ${me ? "me" : ""}`} aria-label={t.name}>
      <Doodle name={{ stock: "door", payments: "card", gate: "robot", pages: "crowd" }[t.id]} color="currentColor" />
      <h2>{t.name}</h2><p className="who2">{me && <Star aria-hidden />}{who.map(l => (l.by === s.me.id ? "You" : l.by ? l.name : "The practice teammate")).join(" and ")}</p>
      <p className="small branch2"><GitBranch aria-hidden /> {t.file}</p>
      {!me && free && !locked && <button className="link small" disabled={!!busy} onClick={() => { voice.stop(); void act("track", { id: t.id }); }}>I would rather take this one</button>}</section>; })}</div>
    <div className="row hostline"><Pic size={72} voice={voice} /><p className="cap grow">{m.line.say}</p></div>
    <div className="partfoot"><div><h2>Listen for these in the meeting</h2><ul className="digs">{m.dig.map(d => <li key={d}>{d}</li>)}</ul></div>
      <button className="btn" onClick={() => { voice.stop(); go(); }}>{locked ? "Back to the meeting" : "Go into the meeting"} <ArrowRight aria-hidden /></button></div>
  </div></main>;
}

// ── The meeting. The owner in front, the mentor next to you with a pile of paper.
type Left = { left: boolean; say: Line; asks?: { topic: string; name: string; doodle: string; ask: string }[]; page?: string[]; missing?: number };
export function Meeting({ s, act, nav, go, wonder }: Step) {
  const talk = useTalk(s, act, "owner"), voice = useVoice(), msgs = s.messages.filter(m => m.thread === "client"), asked = msgs.filter(m => m.role === "student").length, on = talk.state !== "off", over = s.designDone || (s.live ? s.callLeft < 10 : s.questionsLeft === 0), about = { step: "call" };
  const last = lastTurns(talk.turns, 2), them = last.findLast(t => t.who === "them"), you = last.at(-1)?.who === "you" ? last.at(-1) : null, mins = Math.ceil(s.callLeft / 60), was = msgs.filter(m => m.role === "client").at(-1), m = s.meeting!;
  const [stop, setStop] = useState<Left | null>(null), [fill, setFill] = useState<{ n: number; text: string } | undefined>(wonder ? { n: 1, text: wonder } : undefined), [away, setAway] = useState(m.slips.at(-1)?.id ?? ""), quiet = useRef(0);
  const slip = m.slips.at(-1), shown = slip && slip.id !== away && !s.designDone && !(slip.topic && m.topics.some(t => t.id === slip.topic && t.from)) ? slip : null;
  const ask = (text: string) => { setFill(f => ({ n: (f?.n ?? 1) + 1, text })); if (talk.live && !on) void talk.start(about); };
  // nobody says anything for a while: the mentor slides a note over
  const { talking, think, live } = talk, heard = talk.turns.at(-1)?.text, open = !stop && !over && (live ? talk.state === "on" : asked > 0 || msgs.length > 0);
  useEffect(() => { quiet.current = performance.now(); }, [heard, talking, think, open, slip?.id]);
  const nudge = useCallback((why: "idle" | "more", topic?: string) => { quiet.current = performance.now(); return act("slip", { why, topic }); }, [act]);
  useEffect(() => { if (!open) return; const t = setInterval(() => { if (document.hidden || talking || think) { quiet.current = performance.now(); return; } if (performance.now() - quiet.current > (live ? 24_000 : 40_000)) void nudge("idle"); }, 1000); return () => clearInterval(t); }, [open, talking, think, live, nudge]);
  const leave = async () => { talk.close(); const v = await act("leave"), r = v?.result as Left | undefined; if (!r) return; if (r.left && s.designDone) { go("board"); return; } setStop(r); voice.play([r.say]); };
  const known = m.topics.filter(t => t.from).length;
  return <><main className="stage" style={{ flex: 1 }}><div className="in wide">{nav}
    <div className="callgrid">
      <section className="stack">
        {stop ? <StepIn stop={stop} voice={voice} live={talk.live} onAsk={q => { voice.stop(); setStop(null); ask(q); }} onBack={() => { voice.stop(); setStop(null); if (talk.live) void talk.start(about); }} onGo={() => { voice.stop(); go("board"); }} />
          : <div className={`tile ${on || !talk.live ? "" : "still"}`}><Shelf /><div className="them"><Pic who="manager" on={talk.talking} level={talk.mouth} thinking={talk.think} size={330} /></div><span className="nametag">The owner of Rasif{on && talk.state === "on" ? ", on the line" : ""}</span>
            {!on && !over && talk.live ? <div className="callup stack"><h2>{asked ? "The call is paused" : "The owner is waiting for your call"}</h2><p>{asked ? "They will wait. Look at your notes, think about what you still need, and pick it up again." : "Talk with them the way you would on the phone. You can pause whenever you need to think."}</p><button className="btn" onClick={() => void talk.start(about)}>{asked ? <><Play aria-hidden /> Go on with the call</> : <><Phone aria-hidden /> Call the owner</>}</button></div>
              : <div className="sub" aria-live="polite">{talk.state === "joining" ? <p className="cap">Ringing</p> : talk.think && !them ? <Dots /> : <p className="cap">{them ? tail(them.text) : (talk.live ? "" : was?.text ?? "Ask me anything, but in normal words, please.")}</p>}</div>}
            {shown && (on || !talk.live) && <SlipCard key={shown.id} slip={shown} onAsk={shown.ask ? () => { ask(shown.ask!); setAway(shown.id); } : undefined} onMore={shown.level < 3 && shown.topic ? () => void nudge("more", shown.topic) : undefined} onAway={() => setAway(shown.id)} />}</div>}
        {over ? <p className="card">The owner has to get back to the shop. What you know is in your notebook.</p> : !stop && (on || !talk.live) && <div className="card stack">
          {you && <p className="you">{you.text}</p>}
          <TalkBar talk={talk} about={about} name="the owner" fill={fill} hint={talk.live ? "Or type a question" : "Ask anything, in simple words"}><button className="link small" onClick={() => void nudge("idle")}>Slide me a note</button>{on && <button className="btn alt sm" onClick={talk.close}><Pause aria-hidden /> Pause the call</button>}</TalkBar></div>}
        {!over && !stop && <p className="soft small">{s.live ? `They have about ${mins} ${mins === 1 ? "minute" : "minutes"} of talking left. A pause does not count.` : `They have time for ${s.questionsLeft} more questions.`} They will not tell you what matters, because they do not know what matters.</p>}
        {asked > 0 && !on && <details><summary>Read back what you both said</summary><div className="stack" style={{ paddingTop: 10 }}>{msgs.map(x => <div key={x.id} className={`turnmsg ${x.role === "student" ? "me" : ""}`}><b>{x.role === "student" ? "You" : "The owner"}</b><p>{x.text}</p></div>)}</div></details>}
      </section>
      <aside className="stack">
        <section className="finds6" aria-label="What we need to know"><p className="small"><b>{known === 6 ? "All six. Now you can draw." : `Six things we need before we can draw`}</b>{known > 0 && known < 6 && <span className="soft"> {known} so far</span>}</p>
          <ul>{m.topics.map(t => <li key={t.id} className={`${t.from ? "got" : ""} ${t.from === "mentor" ? "given" : ""}`} title={t.name ?? (t.mine ? "Not found yet. This one is about your part." : "Not found yet")}><Doodle name={t.doodle} size={38} /><span>{t.name ?? "?"}</span>{t.mine && <Star aria-label="About your part" />}</li>)}</ul>
          {m.more.length > 0 && <p className="small more2"><Check aria-hidden /> And you dug up: {m.more.join(", ").toLowerCase()}</p>}</section>
        <Pad s={s} act={act} />
        {!s.designDone && !stop && <button className={`btn ${asked && known > 2 ? "" : "alt"}`} onClick={leave}>I have what I need <ArrowRight aria-hidden /></button>}
        {s.designDone && <button className="btn" onClick={() => go("board")}>Back to the whiteboard <ArrowRight aria-hidden /></button>}</aside>
    </div></div></main><Corner s={s} act={act} step="call" /></>;
}
// A piece of paper with something on it, pushed over the table.
function SlipCard({ slip, onAsk, onMore, onAway }: { slip: Paper; onAsk?: () => void; onMore?: () => void; onAway: () => void }) {
  return <div className={`slip ${slip.kind}`} role="status"><button className="ico slim" aria-label="Put the note away" onClick={onAway}><X aria-hidden /></button><Doodle name={slip.doodle} size={62} /><p>{slip.text}</p>
    {(onAsk || onMore) && <div className="row">{onAsk && <button className="btn sm" onClick={onAsk}><MessageCircleQuestion aria-hidden /> Ask that</button>}{onMore && <button className="link small" onClick={onMore}>I don&apos;t get it</button>}</div>}<span className="from2">your mentor</span></div>;
}
// They wanted to hang up. The mentor leans over, or shares their own page at the end.
function StepIn({ stop, voice, live, onAsk, onBack, onGo }: { stop: Left; voice: Voice; live: boolean; onAsk: (q: string) => void; onBack: () => void; onGo: () => void }) {
  return <div className="stepin stack"><div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 18 }}><Pic size={104} voice={voice} /><p className="cap grow" style={{ paddingTop: 10 }}>{stop.say.say}</p></div>
    {stop.asks && <><div className="askcards">{stop.asks.map((a, i) => <button key={a.topic} style={{ rotate: `${[-1.2, 0.8, -0.5][i]}deg` }} onClick={() => onAsk(a.ask)}><Doodle name={a.doodle} size={50} /><span>{a.ask}</span></button>)}</div><p className="soft small">Pick one. You can still change the words before you {live ? "say or send" : "send"} it.</p><div><button className="btn alt" onClick={onBack}>I have my own question</button></div></>}
    {stop.page && stop.page.length > 0 && <div className="mpage"><h2>The mentor&apos;s page</h2><ul>{stop.page.map(l => <li key={l}>{l}</li>)}</ul></div>}
    {stop.left && <div><button className="btn" onClick={onGo}>Go to the whiteboard <ArrowRight aria-hidden /></button></div>}</div>;
}
// the shop behind the owner
const Shelf = (): ReactNode => <svg className="shelf" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="800" height="450" fill="#d7e6ea" /><rect y="360" width="800" height="90" fill="#c3d5da" />{[90, 200, 310].map((y, r) => <g key={y}><rect x="0" y={y} width="800" height="9" fill="#a8bfc6" />{Array.from({ length: 9 }, (_, i) => { const x = 14 + i * 90 + (r % 2) * 14, c = ["#e9f4f7", "#1a93ac", "#f2d9a6", "#ffffff", "#e6a6a4"][(i * 2 + r) % 5]; return (i + r) % 4 === 3 ? <g key={i}><rect x={x} y={y - 34} width="62" height="34" rx="3" fill={c} /><rect x={x} y={y - 34} width="62" height="9" rx="3" fill="rgba(12,27,42,.12)" /></g> : <path key={i} d={`M${x} ${y - 2}v-20q8 5 18 0q10 9 30 11q16 2 16 9z`} fill={c} stroke="rgba(12,27,42,.16)" />; })}</g>)}</svg>;
