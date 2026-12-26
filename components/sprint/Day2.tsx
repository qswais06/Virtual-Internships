"use client";
import { useEffect, useRef, useState } from "react";
import type { Msg } from "@/lib/sprint/types";
import { Doc, DocEditor, Talk, Who } from "./bits";
import type { Props } from "./Day1";

export default function Day2({ s, act, busy, onNext }: Props & { onNext: () => void }) {
  const [tab, setTab] = useState<"call" | "design" | "room">(s.designDone ? "room" : s.design.parts.length ? "design" : "call");
  const tabs = <div className="steps3" role="group" aria-label="Day 2 steps">{([["call", "1. Talk to the owner", true], ["design", "2. Your own design", s.questionsLeft < 18 || s.designDone], ["room", "3. Team room", s.designDone]] as const).map(([k, l, ok]) => <button key={k} aria-pressed={tab === k} disabled={!ok} onClick={() => setTab(k)}>{l}</button>)}</div>;
  return tab === "call" ? <Call s={s} act={act} busy={busy} tabs={tabs} go={() => setTab("design")} /> : tab === "design" ? <Build s={s} act={act} busy={busy} tabs={tabs} go={() => setTab("room")} /> : <Room s={s} act={act} busy={busy} tabs={tabs} onNext={onNext} />;
}
type P = Props & { tabs: React.ReactNode };
const Input = ({ label, button, busy, onSend, rows = 2 }: { label: string; button: string; busy: boolean; rows?: number; onSend: (t: string) => Promise<unknown> }) => {
  const [t, setT] = useState("");
  return <form className="send" onSubmit={async e => { e.preventDefault(); const v = t.trim(); if (!v || busy) return; setT(""); if (!(await onSend(v))) setT(v); }}><textarea className="field" rows={rows} aria-label={label} placeholder={label} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} /><div><button className="btn" disabled={!t.trim() || busy}>{button}</button></div></form>;
};

function Notes({ s, act, rows = 9 }: Pick<Props, "s" | "act"> & { rows?: number }) {
  const [t, setT] = useState(s.notes), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return <label className="stack" style={{ gap: 6 }}><h2>Your notebook</h2><textarea className="field" rows={rows} value={t} placeholder="What did you learn? What does it mean for the design?" onChange={e => { setT(e.target.value); clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => act("notes", { text: v }), 900); }} /></label>;
}
function Call({ s, act, busy, tabs, go }: P & { go: () => void }) {
  useEffect(() => { void act("startClient"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const msgs = s.messages.filter(m => m.thread === "client"), over = s.designDone || s.questionsLeft === 0;
  return <div className="duo">
    <main className="stage"><div className="in">{tabs}
      <p className="eye">On a call</p><h1>The owner wants it fixed. They cannot tell you what it is.</h1>
      <p>You are on a call with the owner of Rasif. They know shoes, not computers. They will answer what you ask, and they will not think of the important things on their own.</p>
      <p><b>{s.questionsLeft} questions left.</b> <span className="soft">Use simple words. Ask about people, money and that night, not only about the website.</span></p>
      <Notes s={s} act={act} />
      <div><button className="btn" disabled={s.questionsLeft > 15 && !s.designDone} onClick={go}>I know enough to design</button></div>
      {s.questionsLeft > 15 && !s.designDone && <p className="soft small">Ask at least three questions first. You can come back to the call while you design.</p>}
    </div></main>
    <aside className="side"><Who who="manager" title="The owner of Rasif" sub="On a call with you" speaking={msgs.at(-1)?.id} thinking={busy === "ask"} />
      <Talk msgs={msgs} me={s.me.id} busy={busy === "ask"} />
      {over ? <p className="send soft">The call is over. The owner is back in the shop.</p> : <Input label="Ask the owner" button="Ask" busy={!!busy} onSend={t => act("ask", { text: t })} />}</aside>
  </div>;
}
function Build({ s, act, busy, tabs, go }: P & { go: () => void }) {
  const [edit, setEdit] = useState(false), [why, setWhy] = useState(""), msgs = s.messages.filter(m => m.thread === "builder");
  return <div className="duo"><main className="stage"><div className="in">{tabs}
    <div className="row"><h1 className="grow">Your design for the next launch</h1>{!s.designDone && !edit && <button className="btn alt sm" onClick={() => setEdit(true)}>Edit by hand</button>}</div>
    {edit ? <DocEditor doc={s.design} busy={!!busy} onClose={() => setEdit(false)} onSave={async d => { if (await act("design", { doc: d })) setEdit(false); }} /> : <Doc doc={s.design} />}
    {!edit && !s.designDone && s.design.parts.length > 0 && <div className="card stack"><h2>Hand it in</h2><p>Your team sees it and your notebook after this, and you cannot change it. You will build the final one together.</p><textarea className="field" rows={4} aria-label="Why did you build it this way?" placeholder="Why did you build it this way? What are you least sure about?" value={why} onChange={e => setWhy(e.target.value)} /><div><button className="btn" disabled={!why.trim() || !!busy} onClick={async () => { if (await act("submitDesign", { why })) go(); }}>Hand in my design</button></div></div>}
    <details><summary>Your notebook</summary><Notes s={s} act={act} rows={8} /></details>
  </div></main>
  <aside className="side"><div className="who" style={{ paddingTop: 18 }}><div><h3>Builder</h3><p className="soft small">You decide, it draws. It will not think of problems for you.</p></div></div>
    <Talk msgs={msgs} me={s.me.id} busy={busy === "build"} lead={["Tell me what to build and why. What do you want to protect first on launch night?"]} />
    {s.designDone ? <p className="send soft">Your design is in.</p> : <Input label="Tell the builder what you decided" button="Send" rows={4} busy={!!busy} onSend={t => act("build", { text: t })} />}</aside></div>;
}
function Room({ s, act, busy, tabs, onNext }: P & { onNext: () => void }) {
  const [view, setView] = useState("ours"), [reply, setReply] = useState<Msg | null>(null), [edit, setEdit] = useState<number | null>(null);
  const msgs = s.messages.filter(m => m.thread === "team"), sol = s.solution, mate = s.mateDesigns.find(m => m.id === view), agreed = sol?.approvals.includes(s.me.id);
  const names = sol?.approvals.map(id => s.mates.find(m => m.id === id)?.name).filter(Boolean) ?? [];
  return <div className="duo"><main className="stage"><div className="in">{tabs}
    <h1>One team, one solution</h1>
    <div className="steps3"><button aria-pressed={view === "ours"} onClick={() => setView("ours")}>Our solution</button><button aria-pressed={view === "me"} onClick={() => setView("me")}>My design</button>{s.mateDesigns.map(m => <button key={m.id} aria-pressed={view === m.id} onClick={() => setView(m.id)}>{m.name}</button>)}</div>
    {s.mates.some(m => !m.designDone) && <p className="soft">Still designing: {s.mates.filter(m => !m.designDone).map(m => m.name).join(", ")}</p>}
    {view === "me" && <><blockquote>{s.designWhy}</blockquote><Doc doc={s.design} /></>}
    {mate && <><blockquote>{mate.why}</blockquote><Doc doc={mate.doc} />{mate.notes && <details><summary>What {mate.name} learned from the owner</summary><blockquote>{mate.notes}</blockquote></details>}</>}
    {view === "ours" && (edit !== null && sol ? <DocEditor doc={sol.doc} busy={!!busy} onClose={() => setEdit(null)} onSave={async d => { if (await act("room", { doc: d, version: edit })) setEdit(null); }} /> : <>
      {sol && sol.doc.parts.length ? <Doc doc={sol.doc} /> : <p className="card">Nothing here yet. Read each other&apos;s designs, then talk about where they differ. The scribe writes down what you agree on.</p>}
      {!sol?.sentAt && <div className="card stack">
        <div className="row"><button className="btn alt" disabled={!!busy || !msgs.some(m => m.role === "student")} onClick={() => act("scribe")}>{busy === "scribe" ? "Writing it down" : "Write down what we agreed"}</button><button className="btn alt" disabled={!!busy || !sol} onClick={() => setEdit(sol!.version)}>Edit by hand</button></div>
        {sol && sol.doc.parts.length > 0 && <><p>{names.length ? `Agreed so far: ${names.join(", ")}` : "Nobody has agreed to this version yet."} <span className="soft">Any change starts the count again.</span></p><div className="row"><button className="btn" disabled={agreed || !!busy} onClick={() => act("approve")}>{agreed ? "You agreed" : "I agree with this version"}</button><button className="btn alt" disabled={!names.length || !!busy} onClick={() => act("send")}>Send it to the owner</button></div></>}
      </div>}
      {sol?.sentAt && <div className="card stack"><h2>Sent to the owner</h2>{sol.clientReply ? <blockquote>{sol.clientReply}</blockquote> : <p className="soft">The owner is reading it.</p>}<div><button className="btn" disabled={s.team.day < 3} onClick={onNext}>{s.team.day < 3 ? "Day 3 opens soon" : "Start Day 3"}</button></div></div>}
    </>)}
  </div></main>
  <aside className="side"><div className="who" style={{ paddingTop: 18 }}><div><h3>{s.team.name}</h3><p className="soft small">Reply to a message to build on it or question it</p></div></div>
    <Talk msgs={msgs} me={s.me.id} onReply={setReply} empty="Start with the thing you were least sure about." />
    {reply && <div className="row small" style={{ padding: "8px 18px" }}><span className="grow">Replying to {reply.author}: {reply.text.slice(0, 60)}</span><button className="link" onClick={() => setReply(null)}>Cancel</button></div>}
    <Input label="Write to your team" button="Send" busy={busy === "say"} onSend={async t => { const ok = await act("say", { text: t, replyTo: reply?.id }); if (ok) setReply(null); return ok; }} /></aside></div>;
}
