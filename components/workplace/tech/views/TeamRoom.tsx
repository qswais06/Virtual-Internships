"use client";
import { useEffect, useRef, useState } from "react";
import { Hash, Mic, Send } from "lucide-react";
import Person from "../ui/Person";
import Messages from "./Messages";
import { PEOPLE, TEAM, type PersonId } from "../content/people";
import { DECISIONS, HUDDLE, REQUESTS, TELL_REPLY, huddleTime, type Request } from "../content/room";
import { newId, useStore, type ChannelMsg, type State } from "../store";
import { useNav } from "../nav";
import { prFor, taskDone, ticketStatus } from "../selectors";
import p from "../../internship/panel.module.css";
import v from "../places.module.css";
import { planFor } from "../days";

const nameOf = (id: PersonId | "intern") => (id === "intern" ? "You" : id === "manager" ? "Your manager" : id === "mentor" ? "Your mentor" : PEOPLE[id].name);
const short = (id: PersonId) => (id === "manager" ? "Your manager" : id === "mentor" ? "Your mentor" : PEOPLE[id].name.split(" ")[0]);

// A request is open until the intern does what it asks.
export function requestOpen(state: State, r: Request) {
  if (r.day !== state.day) return false;
  if (state.room?.told?.includes(r.id)) return false;
  if (r.id === "r3-review57") return !(state.prs.find(x => x.number === 57)?.reviews.some(v => v.author === "intern"));
  return true;
}
// A "tell" only makes sense once the work is there.
function tellReady(state: State, r: Request) {
  if (!r.ticket) return true;
  const pr = prFor(state, r.ticket);
  return r.id === "r1-tell141" ? ticketStatus(state, r.ticket) === "done" : Boolean(pr);
}

// The #team channel, in order: each day opens with the manager's brief, then the day's team
// decision and teammates' requests, the outcome of yesterday's decision, and what the intern wrote.
function channel(state: State): (ChannelMsg & { kind?: "decision" | "request"; ref?: string })[] {
  const out: (ChannelMsg & { kind?: "decision" | "request"; ref?: string })[] = [];
  for (let d = 1; d <= state.day; d++) {
    const at = state.started[d] ?? d;
    out.push({ id: `brief-${d}`, from: "manager", text: planFor(state, d).brief[0], at, day: d });
    const prev = DECISIONS.find(x => x.day === d - 1);
    const vote = prev && state.room?.votes?.[prev.id];
    if (prev && vote) out.push({ id: `out-${prev.id}`, from: "manager", text: `${prev.options.find(o => o.id === vote.option)?.outcome ?? ""} Thank you for your reason: "${vote.why}"`, at: at + 1, day: d });
    for (const x of DECISIONS.filter(x => x.day === d)) out.push({ id: x.id, from: x.from, text: x.question, at: at + 2, day: d, kind: "decision", ref: x.id });
    for (const r of REQUESTS.filter(x => x.day === d)) out.push({ id: r.id, from: r.from, text: r.text, at: at + 3, day: d, kind: "request", ref: r.id });
  }
  out.push(...(state.room?.channel ?? []));
  return out.sort((x, y) => x.day - y.day || x.at - y.at);
}

export default function TeamRoom({ initial }: { initial?: string }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const [where, setWhere] = useState<"team" | PersonId>(initial && initial in PEOPLE ? (initial as PersonId) : "team");
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const msgs = channel(state);
  useEffect(() => { if (where === "team") bottom.current?.scrollIntoView({ block: "end" }); }, [msgs.length, where]);

  const post = (from: ChannelMsg["from"], body: string, extra: Partial<NonNullable<State["room"]>> = {}) => {
    const now = Date.now();
    const next = [...(state.room?.channel ?? []), { id: newId("c"), from, text: body, at: now, day: state.day }];
    dispatch({ type: "room", patch: { channel: next, ...extra } });
    return next;
  };
  const tell = (r: Request) => {
    const next = post("intern", r.action.tell!, { told: [...(state.room?.told ?? []), r.id] });
    const reply = TELL_REPLY[r.id];
    if (reply) window.setTimeout(() => dispatch({ type: "room", patch: { channel: [...next, { id: newId("c"), from: r.from, text: reply, at: Date.now(), day: state.day }] } }), nav.demo ? 0 : 2500);
  };

  const waitingOnYou = [
    ...REQUESTS.filter(r => requestOpen(state, r)).map(r => ({ who: short(r.from), what: r.text })),
    ...planFor(state, state.day).tasks.filter(t => t.rule.kind === "merged" && !taskDone(state, t, state.day)).map(t => ({ who: t.rule.kind === "merged" && t.rule.ticket === "BAL-188" ? "The employer demo" : "Your manager", what: `${t.title}, today.` })),
  ];
  const youWait = [
    ...(Object.entries(state.room?.blocked ?? {}) as [string, { who: PersonId; why: string }][]).map(([id, b]) => ({ who: short(b.who), what: `${id}: ${b.why}` })),
    ...state.pending.filter(x => x.message && !x.unlessPr && x.message.from !== "intern").map(x => ({ who: short(x.message!.thread), what: "A reply is on its way." })),
  ];

  return (
    <div className={v.room}>
      <aside className={v.roomList} aria-label="Channels and people">
        <small className={v.mono}>CHANNELS</small>
        <button aria-current={where === "team" ? "page" : undefined} onClick={() => setWhere("team")}><Hash size={15} />team</button>
        <small className={v.mono}>ONE TO ONE</small>
        {TEAM.map(id => {
          const last = [...state.messages].reverse().find(m => m.thread === id);
          return (
            <button key={id} aria-current={where === id ? "page" : undefined} onClick={() => setWhere(id)}>
              <Person id={id} size={28} />
              <span><strong>{nameOf(id)}</strong><small>{last ? last.text : PEOPLE[id].role}</small></span>
              {state.unread.includes(id) && <i className={v.dot} aria-label="Unread" />}
            </button>
          );
        })}
      </aside>

      {where === "team" ? (
        <section className={v.channel} aria-label="Team channel">
          <header className={v.channelHead}>
            <h1 className={v.h2}># team</h1>
            <small className={v.muted}>Your manager, your mentor, Salma, Qais, Suhail and you</small>
          </header>
          <Huddle />
          <div className={v.channelBody} role="log" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={m.id}>
                {(i === 0 || msgs[i - 1].day !== m.day) && <span className={v.dayRule}>Day {m.day} · {planFor(state, m.day).weekday}</span>}
                <div className={v.post} data-me={m.from === "intern"}>
                  {m.from !== "intern" && <Person id={m.from} size={30} />}
                  <div>
                    <span className={v.row}><strong>{nameOf(m.from)}</strong>{m.kind === "decision" && <span className={v.pill}>Team decision</span>}{m.kind === "request" && <span className={v.pill}>Asks you</span>}</span>
                    <p dir="auto">{m.text}</p>
                    {m.kind === "decision" && <Vote id={m.ref!} />}
                    {m.kind === "request" && <RequestAction r={REQUESTS.find(x => x.id === m.ref)!} onTell={tell} />}
                  </div>
                </div>
              </div>
            ))}
            <div ref={bottom} />
          </div>
          <form className={v.compose} onSubmit={e => { e.preventDefault(); if (!text.trim()) return; post("intern", text.trim()); setText(""); }}>
            <input value={text} onChange={e => setText(e.target.value)} aria-label="Message the team" placeholder="Message the team" dir="auto" />
            <button className={p.primary} disabled={!text.trim()}><Send size={14} />Send</button>
          </form>
        </section>
      ) : (
        <section className={v.channel} aria-label={`Conversation with ${nameOf(where)}`}><Messages key={where} initial={where} bare /></section>
      )}

      <aside className={v.waits} aria-label="Who waits on whom">
        <h2 className={v.h3}>Who waits on whom</h2>
        {waitingOnYou.map((w, i) => <div key={`y${i}`} className={v.wait}><small className={v.mono}>WAITING ON YOU</small><strong>{w.who}</strong><span>{w.what}</span></div>)}
        {!waitingOnYou.length && <div className={v.wait}><small className={v.mono}>WAITING ON YOU</small><span>Nobody right now.</span></div>}
        {youWait.map((w, i) => <div key={`w${i}`} className={v.wait} data-you="true"><small className={v.mono}>YOU ARE WAITING ON</small><strong>{w.who}</strong><span>{w.what}</span></div>)}
        {!youWait.length && <div className={v.wait} data-you="true"><small className={v.mono}>YOU ARE WAITING ON</small><strong>Nobody right now</strong><span>Mark a ticket blocked and the person shows up here.</span></div>}
      </aside>
    </div>
  );
}

function Huddle() {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const mine = state.room?.huddle?.[state.day];
  const lines = HUDDLE[state.day] ?? [];
  return (
    <div className={v.huddle}>
      <div className={v.row}>
        <Mic size={16} aria-hidden="true" />
        <span><strong>Daily huddle at {huddleTime(state.day)}</strong><br /><small className={v.muted}>Three minutes. Everyone says what they did and what is in their way.</small></span>
        <span className={v.grow} />
        <button className={mine ? p.secondary : p.primary} onClick={() => setOpen(o => !o)} aria-pressed={open}>{open ? "Leave the huddle" : mine ? "See the huddle" : "Join the huddle"}</button>
      </div>
      {open && (
        <div className={v.huddleBody}>
          {lines.map(l => <div key={l.who} className={v.spoke}><Person id={l.who} size={24} /><span><strong>{short(l.who)}</strong> {l.text}</span></div>)}
          {mine ? <div className={v.spoke} data-me="true"><span><strong>You</strong> {mine.text}</span></div> : (
            <form onSubmit={e => { e.preventDefault(); if (text.trim().length < 6) return; dispatch({ type: "room", patch: { huddle: { ...(state.room?.huddle ?? {}), [state.day]: { text: text.trim(), at: Date.now() } } } }); setText(""); }} className={v.compose}>
              <input value={text} onChange={e => setText(e.target.value)} aria-label="Your turn in the huddle" placeholder="Your turn: what did you do today, and what is in your way?" dir="auto" />
              <button className={p.primary} disabled={text.trim().length < 6}>Say it</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function Vote({ id }: { id: string }) {
  const { state, dispatch } = useStore();
  const d = DECISIONS.find(x => x.id === id)!;
  const vote = state.room?.votes?.[id];
  const [pick, setPick] = useState(vote?.option ?? "");
  const [why, setWhy] = useState("");
  if (vote) return <p className={v.voted}>You voted: {d.options.find(o => o.id === vote.option)?.label}. &ldquo;{vote.why}&rdquo; Your manager decides at the huddle, and tomorrow&apos;s brief follows the decision.</p>;
  if (d.day !== state.day) return <p className={v.muted}>The team decided without your vote.</p>;
  return (
    <form className={v.vote} onSubmit={e => { e.preventDefault(); if (!pick || why.trim().length < 6) return; dispatch({ type: "room", patch: { votes: { ...(state.room?.votes ?? {}), [id]: { option: pick, why: why.trim(), at: Date.now(), day: state.day } } } }); }}>
      <div className={v.row}>{d.options.map(o => <button type="button" key={o.id} aria-pressed={pick === o.id} onClick={() => setPick(o.id)}>{o.label}</button>)}</div>
      {pick && <><label htmlFor={`why-${id}`}>Say why in one line</label><input id={`why-${id}`} value={why} onChange={e => setWhy(e.target.value)} placeholder="Your reason goes to the team" dir="auto" /><div><button className={p.primary} disabled={why.trim().length < 6}>Vote</button></div></>}
    </form>
  );
}

function RequestAction({ r, onTell }: { r: Request; onTell: (r: Request) => void }) {
  const { state } = useStore();
  const nav = useNav();
  if (r.day < state.day && !state.room?.told?.includes(r.id) && r.id !== "r3-review57") return <p className={v.muted}>That day is over.</p>;
  if (!requestOpen(state, r)) return <p className={v.voted}>Done.</p>;
  if (r.action.view) return <button className={p.secondary} onClick={() => nav.go(r.action.view!)}>{r.action.label}</button>;
  const ready = tellReady(state, r);
  return <div className={v.row}><button className={p.secondary} disabled={!ready} onClick={() => onTell(r)}>{r.action.label}</button>{!ready && <small className={v.muted}>Once {r.ticket} has a pull request{r.id === "r1-tell141" ? " merged" : ""}.</small>}</div>;
}
