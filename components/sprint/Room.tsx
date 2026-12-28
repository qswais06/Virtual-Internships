"use client";
import { useEffect, useRef, useState } from "react";
import { FlaskConical, HelpCircle, PenLine, Reply, Sparkles, ThumbsUp, Vote, X } from "lucide-react";
import type { Msg, Stroke, StudentState, Trial } from "@/lib/sprint/types";
import { nightGood, TRACKS, type Night } from "@/lib/sprint/build";
import { Board } from "./Board";
import { Face, hue, type Piece } from "./bits";
import { TeamCode } from "./Code";
import type { Step } from "./Day2";
import { Corner, Dots, Speak } from "./mentor";
import { Scribble } from "./pen";
import { useDesk } from "./Term";
import { Try, VERDICT, Walk } from "./Trials";

const FEEL = [["agree", "I agree", ThumbsUp], ["unsure", "Not sure", HelpCircle], ["whatif", "What if", Sparkles]] as const;
type Draft = { reply?: Msg; piece?: Piece; strokes?: Stroke[]; vote?: boolean };

export function Room({ s, act, busy, nav, onNext }: Step & { onNext: () => void }) {
  const desk = useDesk(s, act), [ring, setRing] = useState<{ part?: string; tone: string }>({ tone: "" }), [view, setView] = useState("ours"), [draft, setDraft] = useState<Draft>({}), [trial, setTrial] = useState<{ t: Trial; n: number } | null>(null), [side, setSide] = useState<"chat" | "plan">("chat");
  const sol = s.solution, mate = s.mateDesigns.find(m => m.id === view), sent = Boolean(sol?.sentAt), started = Boolean(sol?.doc.parts.length), alone = s.mates.length === 1;
  const watch = (t: Trial) => { setTrial({ t, n: (trial?.n ?? 0) + 1 }); setView("ours"); setSide("plan"); };
  const bringCode = (p: Omit<Piece, "by">) => { setDraft(d => ({ ...d, piece: { by: "", ...p } })); setSide("chat"); };
  const bring = (by: string) => (p: Omit<Piece, "by">) => { setDraft(d => ({ ...d, piece: { by, ...p } })); setSide("chat"); };
  const start = (name: string, doc: StudentState["design"]) => act("room", { doc, version: sol!.version, from: name });
  const people = [{ id: s.me.id, name: "Mine" }, ...s.mateDesigns];
  return <><main className="roomy">
    <div className="roomtop">{nav}<div className="flip small2" role="group" aria-label="Chat or solution"><button aria-pressed={side === "chat"} onClick={() => setSide("chat")}><span>Chat</span></button><button aria-pressed={side === "plan"} onClick={() => setSide("plan")}><span>Solution</span></button></div></div>
    <div className={`room show-${side}`}>
      <Chat s={s} act={act} busy={busy} draft={draft} setDraft={setDraft} onWatch={watch} alone={alone} />
      <section className="plan2" aria-label="Solutions"><div className="stack">
        <div className="row tabsline"><div className="steps3"><button aria-pressed={view === "ours"} onClick={() => setView("ours")}>Our board</button>{s.git && <button aria-pressed={view === "code"} onClick={() => setView("code")}>Our code</button>}{people.map(m => <button key={m.id} aria-pressed={view === m.id} onClick={() => setView(m.id)}>{m.name}</button>)}<button aria-pressed={view === "found"} onClick={() => setView("found")}>What we know</button></div></div>
        {s.mates.some(m => !m.designDone) && <p className="soft small">Still working on their own solution: {s.mates.filter(m => !m.designDone).map(m => m.name).join(", ")}</p>}
        {view === "found" && <Found s={s} onAsk={t => { setDraft({ piece: { by: "", title: t, body: "" } }); setSide("chat"); }} />}
        {view === s.me.id && <><blockquote>{s.designWhy}</blockquote><Board key="me" doc={s.design} onBring={sent ? undefined : bring(s.me.name)} /></>}
        {mate && <><blockquote>{mate.why}</blockquote><Board key={mate.id} doc={mate.doc} onBring={sent ? undefined : bring(mate.name)} />{(mate.pad.length > 0 || mate.notes) && <details><summary>What {mate.name} wrote down</summary><ul className="small stack" style={{ gap: 6, paddingTop: 10 }}>{mate.pad.map((n, i) => <li key={i}>{n.topic && <b>{n.topic}. </b>}{n.head ? <b>{n.text}</b> : n.text}</li>)}</ul>{mate.notes && <blockquote>{mate.notes}</blockquote>}</details>}</>}
        {view === "code" && s.git && <><TeamCode s={s} act={act} desk={desk} sent={sent} onBring={sent ? undefined : bringCode} />{started && !sent && <Agree s={s} act={act} busy={busy} />}{!started && <p className="soft small">You also need one whiteboard together. Start it under Our board.</p>}</>}
        {view === "ours" && (!started ? <div className="card stack"><h2>One board for all of you</h2><p>Look at each other&apos;s boards and find where you disagree. That is where the good stuff is. Then start from one of them and change it together.</p><div className="row">{sol && [{ id: s.me.id, name: "mine", doc: s.design }, ...s.mateDesigns].map(m => <button key={m.id} className="btn alt" disabled={!!busy} onClick={() => start(m.id === s.me.id ? "their own solution" : m.name.endsWith("(AI)") ? "the practice teammate's solution" : `${m.name}'s solution`, m.doc)}>Start from {m.id === s.me.id ? "mine" : /\(AI\)/.test(m.name) ? "theirs" : `${m.name}'s`}</button>)}</div></div>
          : <><Board key="ours" doc={sol!.doc} ring={trial ? ring.part : undefined} tone={ring.tone} onEdit={sent ? undefined : doc => { if (trial) setTrial(null); return act("room", { doc, version: sol!.version }); }} onBring={sent ? undefined : bring("our board")} />
            {trial && <Walk key={trial.n} doc={sol!.doc} trial={trial.t} onAt={setRing} onClose={() => setTrial(null)}>{!sent && <div><button className="btn sm" onClick={() => { setDraft({ vote: true }); setTrial(null); setSide("chat"); }}>I have an idea for this</button></div>}</Walk>}
            {!sent && <Try title="What if" tests={s.tests} busy={busy} onTry={async x => { const v = await act("trial", { ...x, where: "room" }); if (v?.result?.trial) watch(v.result.trial); return v; }} />}
            {sent ? <div className="card stack"><h2>Your solution is with the owner</h2>{sol!.clientReply ? <blockquote>{sol!.clientReply}</blockquote> : <Dots />}<div><button className="btn" disabled={s.team.day < 3} onClick={onNext}>{s.team.day < 3 ? "Day 3 opens soon" : "Go and build it"}</button></div></div> : <Agree s={s} act={act} busy={busy} />}</>)}
      </div></section>
    </div></main><Corner s={s} act={act} step="room" code={view === "code" ? `Files on their desk, on branch ${s.git?.on}:\n${Object.entries(desk.files).map(([f, c]) => `--- ${f}\n${c}`).join("\n")}`.slice(0, 6900) : undefined} /></>;
}

function Agree({ s, act, busy }: Pick<Step, "s" | "act" | "busy">) {
  const sol = s.solution!, mine = sol.approvals.includes(s.me.id), talkers = new Set(s.messages.filter(m => m.thread === "team" && m.role === "student").map(m => m.personId)), missing = s.mates.filter(m => talkers.has(m.id) && !sol.approvals.includes(m.id));
  const night = s.git?.main.night as Night | null | undefined, out = TRACKS.filter(t => !s.git?.branches.some(b => b.track === t.id && b.merged)), warn = out.length ? `Not in main yet: ${out.map(t => t.file).join(", ")}.` : !night ? "Nobody has played launch night on this version of main." : !nightGood(night) ? "Launch night on main still goes wrong somewhere." : "";
  return <div className="card stack">{warn && <p className="small warn4">{warn} You can still send it, if all of you can explain why.</p>}<div className="row" style={{ flexWrap: "nowrap" }}><div className="row grow" style={{ gap: 6 }}>{s.mates.map((m, i) => <span key={m.id} className={sol.approvals.includes(m.id) ? "yes" : "not"}><Face name={m.name} i={i} /></span>)}<span className="small">{missing.length ? `Waiting for ${missing.map(m => (m.id === s.me.id ? "you" : m.name)).join(" and ")}` : talkers.size ? "Everyone agrees" : "Talk it through first"}</span></div></div>
    <div className="row"><button className={`btn ${mine ? "alt" : ""}`} disabled={mine || !!busy} onClick={() => act("approve")}>{mine ? "You agreed" : "I agree with this version"}</button><button className={`btn ${missing.length || !talkers.size ? "alt" : ""}`} disabled={!!missing.length || !talkers.size || !!busy} onClick={() => act("send")}>{busy === "send" ? "Sending" : "Send it to the owner"}</button></div>
    <div className="row"><button className="link small" disabled={!!busy} onClick={() => act("scribe")}>{busy === "scribe" ? "Writing it down" : "Put what we agreed in the chat on the board"}</button></div><p className="soft small">Any change to the board or to main asks everyone again.</p></div>;
}
function Found({ s, onAsk }: { s: StudentState; onAsk: (t: string) => void }) {
  return <div className="card stack"><h2>What each of you found out</h2><p className="soft">You all talked to the same owner, and you asked different things.</p>{s.finds.length ? <ul className="finds">{s.finds.map(f => { const one = f.by.length === 1 && s.mates.length > 1, who = s.mates.find(m => m.id === f.by[0]); return <li key={f.id} className={one ? "one" : ""}><span className="grow">{f.name}{one && <><br /><span className="small soft">{who?.id === s.me.id ? "Only you know this. Tell them." : `Only ${who?.name} asked about this.`}</span></>}</span>{one && <button className="link small" onClick={() => onAsk(f.name)}>{who?.id === s.me.id ? "Tell them" : "Ask about it"}</button>}<span className="row" style={{ gap: 4 }}>{f.by.map(id => { const i = s.mates.findIndex(m => m.id === id); return i < 0 ? null : <Face key={id} name={s.mates[i].name} i={i} />; })}</span></li>; })}</ul> : <p>Nobody has found a hidden fact yet. The owner only answers what you ask.</p>}</div>;
}

// ── The chat
function Chat({ s, act, busy, draft, setDraft, onWatch, alone }: Pick<Step, "s" | "act" | "busy"> & { draft: Draft; setDraft: (d: Draft | ((d: Draft) => Draft)) => void; onWatch: (t: Trial) => void; alone: boolean }) {
  const msgs = s.messages.filter(m => m.thread === "team"), end = useRef<HTMLDivElement>(null), last = msgs.at(-1)?.id, [drawing, setDrawing] = useState(false), [ink, setInk] = useState<Stroke[]>([]);
  useEffect(() => { const b = end.current?.parentElement; if (b) b.scrollTop = b.scrollHeight; }, [last]);
  const who = (id: string | null) => s.mates.findIndex(m => m.id === id), voters = s.mates.filter(m => m.designDone), name = (id: string) => (id === s.me.id ? "You" : s.mates.find(m => m.id === id)?.name ?? "Someone");
  const send = async (t: string) => { const v = await act("say", { text: t, replyTo: draft.reply?.id, piece: draft.piece, strokes: draft.strokes, propose: draft.vote }); if (v) { setDraft({}); setInk([]); } return v; };
  const waiting = alone && s.mate && msgs.at(-1) && msgs.at(-1)!.role !== "mate" && msgs.at(-1)!.role !== "scribe";
  return <section className="chat" aria-label="Team chat">
    <div className="msgs" role="log" aria-live="polite">
      {!msgs.length && <div className="hello2 stack"><h2>{alone ? "It is quiet in here" : `This is ${s.team.name}`}</h2><p className="soft">{alone ? "You are the only one in this team. You can invite a practice teammate, played by AI, who sees some things differently than you." : "Nobody has the whole picture. You each asked the owner different things. Start with what you are least sure about."}</p>{alone && !s.mate && <div><button className="btn" disabled={!!busy} onClick={() => act("mate")}>Invite a practice teammate</button></div>}</div>}
      {msgs.map((m, n) => {
        if (m.role === "scribe") return <p key={m.id} className="event">{m.text}</p>;
        const mine = m.personId === s.me.id && m.role === "student", i = m.role === "mate" ? 5 : who(m.personId), prev = msgs[n - 1], same = prev && prev.role === m.role && prev.personId === m.personId && m.at - prev.at < 240_000, up = m.replyTo ? msgs.find(x => x.id === m.replyTo) : null;
        const meta = m.meta as { piece?: Piece; strokes?: Stroke[]; trial?: Trial; feel?: Record<string, string>; proposal?: { votes: Record<string, boolean>; status: string } }, feel = Object.entries(meta.feel ?? {}), t = meta.trial, pr = meta.proposal;
        const tint = m.role === "human" ? "#fdf1d8" : hue(i);
        return <article key={m.id} className={`cm2 ${mine ? "me" : ""} ${same ? "same" : ""}`} style={{ "--tint2": tint } as React.CSSProperties}>
          {!mine && (same ? <span className="face ghost" /> : <Face name={m.author} i={i} on={s.mates[i]?.online} />)}
          <div className="col">{!same && !mine && <b className="nm">{m.author}</b>}
            {t ? <div className="tcard"><p className="small"><FlaskConical aria-hidden /> {mine ? "You" : m.author} tested: {t.name}</p><p><span className={`tag ${VERDICT[t.verdict][1]}`}>{VERDICT[t.verdict][0]}</span> {t.headline}</p><button className="link small" onClick={() => onWatch(t)}>Watch what happens</button></div>
              : <div className="bub">{up && <span className="quote">{up.role === "test" ? "Test" : name(up.personId ?? "") === "Someone" ? up.author : name(up.personId!)}: {up.text}</span>}
                {meta.piece?.title && <span className="piece"><b>{meta.piece.title}</b>{meta.piece.body && <span>{meta.piece.body}</span>}{meta.piece.by && <small>From {meta.piece.by}</small>}</span>}
                {meta.strokes && <span className="sk"><Scribble value={meta.strokes} color="#1d2f40" /></span>}
                {pr && <span className="ptag"><Vote aria-hidden /> Idea for our board</span>}<span>{m.text}</span>
                {pr && (pr.status === "in" ? <span className="tag good">On our board</span> : <span className="votes">{voters.map(v => <span key={v.id} className={pr.votes[v.id] ? "y" : pr.votes[v.id] === false ? "n" : ""}>{name(v.id)}{pr.votes[v.id] ? (v.id === s.me.id ? " agree" : " agrees") : pr.votes[v.id] === false ? (v.id === s.me.id ? " want to talk" : " wants to talk") : v.id === s.me.id ? " have not said yet" : " has not said yet"}</span>)}
                  {!mine && pr.votes[s.me.id] === undefined || (!mine && pr.votes[s.me.id] === false) ? <span className="row" style={{ gap: 6 }}><button className="btn sm" disabled={!!busy} onClick={() => act("vote", { message: m.id, yes: true })}>I agree</button>{pr.votes[s.me.id] === undefined && <button className="btn alt sm" disabled={!!busy} onClick={async () => { if (await act("vote", { message: m.id, yes: false })) setDraft({ reply: m }); }}>Let&apos;s talk about it</button>}</span> : busy === "vote" || (mine && voters.length === 1) ? <span className="soft small">Putting it into the plan</span> : null}</span>)}</div>}
            <div className="acts">{FEEL.map(([k, l, I]) => { const by = feel.filter(([, v]) => v === k).map(([id]) => name(id)); return <button key={k} className={`${by.length ? "has" : ""} ${meta.feel?.[s.me.id] === k ? "mine" : ""}`} title={by.length ? `${l}: ${by.join(", ")}` : l} aria-label={`${l}${by.length ? `, ${by.length}` : ""}`} onClick={() => act("react", { message: m.id, kind: k })}><I aria-hidden />{by.length > 0 && <span>{l} {by.length > 1 ? by.length : ""}</span>}</button>; })}<button aria-label={`Reply to ${mine ? "yourself" : m.author}`} title="Reply" onClick={() => setDraft(d => ({ ...d, reply: m }))}><Reply aria-hidden /></button></div>
          </div></article>;
      })}
      {waiting && <article className="cm2"><Face name="Practice" i={5} /><div className="bub"><Dots /></div></article>}
      <div ref={end} />
    </div>
    <div className="compose">
      {draft.reply && <p className="att"><Reply aria-hidden /><span>{draft.reply.author}: {draft.reply.text}</span><button aria-label="Do not reply" onClick={() => setDraft(d => ({ ...d, reply: undefined }))}><X aria-hidden /></button></p>}
      {draft.piece && <p className="att"><span><b>{draft.piece.title}</b> {draft.piece.body}</span><button aria-label="Leave this out" onClick={() => setDraft(d => ({ ...d, piece: undefined }))}><X aria-hidden /></button></p>}
      {(draft.strokes || drawing) && <div className="padbox"><Scribble on={drawing} value={ink} onChange={setInk} color="#1d2f40" /><div className="row"><button className="btn sm" disabled={!ink.length} onClick={() => { if (drawing) { setDraft(d => ({ ...d, strokes: ink })); setDrawing(false); } else setDrawing(true); }}>{drawing ? "Use this drawing" : "Draw some more"}</button><button className="btn alt sm" onClick={() => { setInk([]); setDrawing(false); setDraft(d => ({ ...d, strokes: undefined })); }}>Throw it away</button></div></div>}
      <Speak key={draft.vote ? "v" : "m"} label="Write to your team" busy={busy === "say"} hint={draft.vote ? "Your idea in one sentence. When everyone agrees, it goes on our board." : draft.piece ? "What do you think about it?" : "Say something to your team"} onSend={send}><div className="row extra"><button type="button" aria-pressed={!!draft.vote} onClick={() => setDraft(d => ({ ...d, vote: !d.vote }))}><Vote aria-hidden /> Suggest a change to our board</button><button type="button" aria-pressed={drawing} onClick={() => setDrawing(!drawing)}><PenLine aria-hidden /> Draw it</button></div></Speak>
    </div>
  </section>;
}
