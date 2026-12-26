"use client";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import AttachmentView from "../ui/AttachmentView";
import { PEOPLE, TEAM, type PersonId } from "../content/people";
import { REQUESTABLES, type TicketId } from "../content/tickets";
import { useStore } from "../store";
import { useCtx, activeTicket } from "../hooks";
import { ticketsFor } from "../selectors";
import { sendToPerson } from "../actions";
import a from "../../internship/app.module.css";
import p from "../../internship/panel.module.css";
import s from "../tech.module.css";

const time = (at: number) => (at ? new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");

// Direct messages with the team. Asking for something works best with what you need and why:
// people send screenshots, data and logs that are not in the ticket.
export default function Messages({ initial, bare = false }: { initial?: PersonId; bare?: boolean }) {
  const { state, dispatch } = useStore();
  const ctx = useCtx();
  const [active, setActive] = useState<PersonId>(initial ?? (state.unread[0] as PersonId | undefined) ?? "mentor");
  const [mode, setMode] = useState<"chat" | "ask">("chat");
  const [text, setText] = useState("");
  const [need, setNeed] = useState("");
  const [why, setWhy] = useState("");
  const [ticket, setTicket] = useState<TicketId | "">(activeTicket(state) ?? "");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const person = PEOPLE[active];
  const messages = state.messages.filter(m => m.thread === active);
  const waiting = state.pending.some(x => x.message?.thread === active && x.message.from === active && !x.actions?.length);

  useEffect(() => { dispatch({ type: "readThread", thread: active }); }, [active, dispatch, messages.length]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages.length, waiting, active]);

  async function send() {
    if (sending) return;
    if (mode === "ask" ? !need.trim() : !text.trim()) return;
    setSending(true);
    const input = mode === "ask" ? { need, why, message: "", ticket } : { need: "", why: "", message: text, ticket };
    setText(""); setNeed(""); setWhy("");
    await sendToPerson(ctx, active, input);
    setSending(false);
  }

  const lastOf = (id: PersonId) => [...state.messages].reverse().find(m => m.thread === id);
  const canAsk = active !== "manager" && active !== "mentor";

  return (
    <div className={bare ? undefined : a.msgShell} style={bare ? { height: "100%", display: "grid", minHeight: 0 } : undefined}>
      {!bare && <aside className={a.threadList} aria-label="Conversations">
        <header><h1>Messages</h1><p>The team. Ask the person who has what you need, and say what it&apos;s for.</p></header>
        {TEAM.map(id => {
          const last = lastOf(id);
          return (
            <button key={id} className={a.threadItem} aria-current={id === active} onClick={() => { setActive(id); setMode("chat"); }}>
              <Person id={id} size={40} />
              <span><strong>{PEOPLE[id].name}</strong><small>{last ? last.text : PEOPLE[id].role}</small></span>
              {state.unread.includes(id) && <i className={a.unreadDot} aria-label="Unread" />}
            </button>
          );
        })}
      </aside>}
      <section className={a.convo} aria-label={`Conversation with ${person.name}`}>
        <div className={a.convoHead}>
          <Person id={active} size={40} />
          <div><strong>{person.name}</strong><small>{person.role} · {person.owns}</small></div>
        </div>
        <div className={a.convoBody} role="log" aria-live="polite">
          {!messages.length && <p style={{ margin: "auto", textAlign: "center", color: "var(--muted-foreground)", fontSize: 13.5, maxWidth: 400, lineHeight: 1.5 }}>No messages yet. Say hello and ask what {person.name.split(" ")[0]} works on; you&apos;ll need them later.</p>}
          {messages.map((m, i) => {
            const divider = i === 0 || messages[i - 1].day !== m.day ? <span key={`d${m.id}`} className={a.dayDivider}>Day {m.day}</span> : null;
            const mine = m.from === "intern";
            return [divider, (
              <div key={m.id} className={mine ? a.msgMe : a.msgThem}>
                {m.request && <span className={a.reqLabel}>Request{m.request.ticket ? ` · ${m.request.ticket}` : ""}</span>}
                <Rich text={m.text} />
                {m.attachments?.map(id => {
                  const r = REQUESTABLES.find(x => x.id === id);
                  return r ? <div key={id} style={{ marginTop: 8, whiteSpace: "normal" }}><AttachmentView a={r.attachment} /><small className={s.muted} style={{ display: "block", marginTop: 4 }}>Also added to {r.ticket} on the board.</small></div> : null;
                })}
                <span className={a.msgTime}>{time(m.at)}</span>
              </div>
            )];
          })}
          {waiting && <div className={p.typing} aria-label={`${person.name} is typing`}><i /><i /><i /></div>}
          <div ref={bottom} />
        </div>
        <div className={a.convoCompose}>
          {canAsk && (
            <div className={s.kindPick} role="group" aria-label="Kind of message" style={{ marginBottom: 8 }}>
              <button aria-pressed={mode === "chat"} onClick={() => setMode("chat")}>Message</button>
              <button aria-pressed={mode === "ask"} onClick={() => setMode("ask")} data-tour="ask-mode">Ask for something</button>
            </div>
          )}
          {mode === "ask" && canAsk ? (
            <div style={{ display: "grid", gap: 8 }}>
              <div className={p.field}><label htmlFor="need">What do you need?</label><textarea id="need" rows={2} dir="auto" value={need} onChange={e => setNeed(e.target.value)} placeholder="For example: the times those three students applied" /></div>
              <div className={p.field}><label htmlFor="why">What is it for?</label><textarea id="why" rows={2} dir="auto" value={why} onChange={e => setWhy(e.target.value)} placeholder="For example: to check whether the badge is wrong around midnight" /></div>
              <div className={s.row}>
                <select value={ticket} onChange={e => setTicket(e.target.value as TicketId | "")} aria-label="Ticket" style={{ fontSize: 13, padding: "6px 8px", borderRadius: 9, border: "1px solid #CBD5DD" }}>
                  <option value="">No ticket</option>
                  {ticketsFor(state).filter(t => t.kind !== "review").map(t => <option key={t.id} value={t.id}>{t.id}</option>)}
                </select>
                <button className={p.primary} style={{ marginLeft: "auto" }} disabled={!need.trim() || sending} onClick={() => void send()}><Send size={14} />Send request</button>
              </div>
            </div>
          ) : (
            <div className={a.managerCompose}>
              <textarea dir="auto" value={text} rows={1} placeholder={`Message ${person.name.split(" ")[0]}`} aria-label={`Message ${person.name.split(" ")[0]}`} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
              <button className={p.primary} onClick={() => void send()} disabled={!text.trim() || sending}><Send size={14} />Send</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
