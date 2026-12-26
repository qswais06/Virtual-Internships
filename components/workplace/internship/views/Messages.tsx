"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Send, UserMinus } from "lucide-react";
import type { CaseId } from "../types";
import { CASE_BY_ID } from "../content/program";
import { applicantById } from "../selectors";
import { useStore } from "../store";
import { useNav } from "../nav";
import Avatar from "../ui/Avatar";
import RequestComposer from "../messages/RequestComposer";
import { sendRequest, threadInfo, threadsFor } from "../messages/threads";
import a from "../app.module.css";
import p from "../panel.module.css";

const time = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function Messages({ initial }: { initial?: string }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const threads = threadsFor(state);
  const [active, setActive] = useState<string>(initial ?? threads[0].id);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const info = threadInfo(active);
  const messages = useMemo(() => state.messages.filter(m => m.thread === active), [state.messages, active]);
  const waiting = state.pending.some(pn => pn.thread === active && pn.dueAt !== undefined);

  useEffect(() => { dispatch({ type: "readThread", thread: active }); }, [active, messages.length, dispatch]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages.length, waiting, active]);

  async function askManager() {
    if (!draft.trim() || sending) return;
    setSending(true);
    await sendRequest({ state, dispatch, to: "manager", doc: "", need: draft.trim(), why: "" });
    setDraft("");
    setSending(false);
  }

  const lastOf = (id: string) => [...state.messages].reverse().find(m => m.thread === id);

  return (
    <div className={a.msgShell}>
      <aside className={a.threadList} aria-label="Conversations">
        <header><h1>Messages</h1><p>Ask for what the case files don&apos;t tell you. Say what you need and why.</p></header>
        {threads.map(t => {
          const last = lastOf(t.id);
          return (
            <button key={t.id} className={a.threadItem} aria-current={t.id === active} onClick={() => setActive(t.id)}>
              {t.avatar === "manager" ? <Avatar person="manager" size={40} /> : <Avatar initials={t.initials} tint={t.tint} size={40} />}
              <span><strong>{t.name}</strong><small>{last ? (last.text.startsWith("__withdrawal__") ? "A student has withdrawn" : last.text) : t.role}</small></span>
              {state.unread.includes(t.id) && <i className={a.unreadDot} aria-label="Unread" />}
            </button>
          );
        })}
      </aside>
      <section className={a.convo} aria-label={`Conversation with ${info.name}`}>
        <div className={a.convoHead}>
          {info.avatar === "manager" ? <Avatar person="manager" size={40} /> : <Avatar initials={info.initials} tint={info.tint} size={40} />}
          <div><strong>{info.name}</strong><small>{info.role}</small></div>
        </div>
        <div className={a.convoBody} role="log" aria-live="polite">
          {messages.length === 0 && <p style={{ margin: "auto", textAlign: "center", color: "var(--muted-foreground)", fontSize: 13.5, maxWidth: 380, lineHeight: 1.5 }}>{active === "manager" ? "This is your manager. Ask about the assignment, priorities or anything you are unsure of." : `No messages yet. ${info.name.split(" ")[0]} can send records and answer questions about ${info.doc ? CASE_BY_ID[info.doc].name : "any of the businesses"}.`}</p>}
          {messages.map((m, i) => {
            const divider = i === 0 || messages[i - 1].day !== m.day ? <span key={`d${m.id}`} className={a.dayDivider}>Day {m.day}</span> : null;
            if (m.text.startsWith("__withdrawal__")) {
              const [, sid, host] = m.text.split(":");
              const student = applicantById[sid];
              return [divider, (
                <div key={m.id} className={`${a.msgThem} ${a.withdrawal}`}>
                  <span className={a.reqLabel}><UserMinus size={11} style={{ verticalAlign: -1 }} /> Withdrawal</span>
                  Bad news, sorry. {student?.name ?? "One of your students"} emailed last night: their university changed the exam timetable and they can no longer commit to November. I have taken them out of the {CASE_BY_ID[host as CaseId]?.name ?? ""} squad. Could you pick a replacement today and update the reasons?
                  <button className={a.attachment} onClick={() => nav.go({ name: "squads", host: host as CaseId })}><UserMinus size={18} /><span><strong>Open the squad builder</strong><small>{CASE_BY_ID[host as CaseId]?.name} squad</small></span></button>
                  <span className={a.msgTime}>{time(m.at)}</span>
                </div>
              )];
            }
            const mine = m.from === "intern";
            return [divider, (
              <div key={m.id} className={mine ? a.msgMe : a.msgThem}>
                {m.request && <span className={a.reqLabel}>Request{m.request.doc ? ` · ${CASE_BY_ID[m.request.doc as CaseId]?.name}` : ""}</span>}
                {m.text}
                {m.attachments?.map(id => {
                  const doc = (Object.values(CASE_BY_ID).find(c => c.requestables.some(r => r.id === id)));
                  const r = doc?.requestables.find(x => x.id === id);
                  if (!doc || !r) return null;
                  return (
                    <button key={id} className={a.attachment} onClick={() => nav.go({ name: "doc", doc: doc.id, exhibit: r.exhibit?.id })}>
                      <FileSpreadsheet size={20} color="var(--brand-dark)" />
                      <span><strong>{r.exhibit ? `Exhibit ${r.exhibit.number}: ${r.exhibit.title}` : r.title}</strong><small>Added to the {doc.name} case file. Open it there.</small></span>
                    </button>
                  );
                })}
                <span className={a.msgTime}>{time(m.at)}</span>
              </div>
            )];
          })}
          {waiting && <div className={p.typing} aria-label={`${info.name} is typing`}><i /><i /><i /></div>}
          <div ref={bottom} />
        </div>
        <div className={a.convoCompose}>
          {active === "manager" ? (
            <div className={a.managerCompose}>
              <textarea dir="auto" value={draft} rows={1} placeholder="Message your manager" aria-label="Message your manager" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void askManager(); } }} />
              <button className={p.primary} onClick={() => void askManager()} disabled={!draft.trim() || sending}><Send size={14} />Send</button>
            </div>
          ) : (
            <details open={messages.length === 0}>
              <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 600, padding: "4px 0" }}>New request to {info.name.split(" ")[0]}</summary>
              <div style={{ marginTop: 12 }}><RequestComposer key={active} doc={info.doc} to={info.doc ? "owner" : "qubti"} /></div>
            </details>
          )}
        </div>
      </section>
    </div>
  );
}
