"use client";
import { useEffect, useRef, useState } from "react";
import { clock } from "../store";
import { ArrowRight, Check, Clock, Coffee, MessageSquareText, Moon, PlayCircle } from "lucide-react";
import Character from "../../Character";
import Avatar from "../ui/Avatar";
import VoiceNote from "../ui/VoiceNote";
import { DAYS, type Task } from "../content/program";
import { useStore } from "../store";
import { canStartNext, dayProgress, taskDone } from "../selectors";
import { eodReply } from "../ai";
import { useNav } from "../nav";
import { threadInfo } from "../messages/threads";
import a from "../app.module.css";
import p from "../panel.module.css";

export default function Today({ eodSignal }: { eodSignal: number }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const plan = DAYS[state.day - 1];
  const prog = dayProgress(state, state.day);
  const eodRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState({ did: "", found: "", need: "" });
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(clock);
  const yesterday = state.eod[state.day - 1];
  const today = state.eod[state.day];

  useEffect(() => {
    const timer = window.setInterval(() => setNow(clock()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!eodSignal) return;
    eodRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    eodRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [eodSignal]);

  function open(task: Task) {
    const o = task.open;
    if (o.name === "film") nav.play(o.film);
    else if (o.name === "eod") nav.openEod();
    else nav.go(o);
  }

  async function clockOut() {
    if (form.did.trim().length < 10 || sending) return;
    setSending(true);
    const day = state.day;
    dispatch({ type: "eod", day, entry: { ...form, at: Date.now() } });
    nav.toast("Update sent to your manager. Nice work today.");
    const reply = await eodReply({ day, ...form, state, useAi: state.ai === true });
    dispatch({ type: "eodReply", day, reply: { text: reply.text, mode: reply.mode, at: Date.now() } });
    setSending(false);
  }

  const startNext = () => { dispatch({ type: "advance", now: clock() }); setNow(clock()); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const nextReady = canStartNext(state, now);
  const recent = [...state.messages].filter(m => m.from !== "intern").slice(-3).reverse();

  return (
    <div className={a.page}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Week {plan.week} · {plan.weekday} · Day {state.day} of 10</p>
          <h1 className={a.h1}>{plan.title}</h1>
        </div>
      </div>
      <div className={a.todayGrid}>
        <div>
          <section className={a.briefCard} aria-label="Morning brief from your manager" data-tour="brief">
            <div className={a.briefFace}><Character name="manager" /></div>
            <div className={a.briefText}>
              <div className={a.briefFrom}><strong>Your manager</strong> · Virtual program lead · Morning brief</div>
              {state.day > 1 && yesterday && (
                <div className={a.replyNote}>
                  <small>About your update yesterday</small>
                  {yesterday.reply ? yesterday.reply.text : "Your manager is reading your update..."}
                </div>
              )}
              {plan.brief.map(t => <p key={t}>{t}</p>)}
              <VoiceNote day={state.day} onPlay={() => dispatch({ type: "heard", day: state.day })} />
            </div>
          </section>

          <section className={a.tasks} aria-label="Today's work" data-tour="tasks">
            <div className={a.tasksHead}>
              <h2>Today&apos;s work</h2>
              <span><Clock size={12} style={{ verticalAlign: -1 }} /> about {Math.round(prog.minutes / 15) / 4} hours</span>
              <div className={a.meter} aria-label={`${prog.done} of ${prog.total} done`}><i style={{ width: `${(prog.done / prog.total) * 100}%` }} /></div>
            </div>
            {plan.tasks.map(t => {
              const done = taskDone(state, t, state.day);
              return (
                <div key={t.id} className={a.task} data-done={done}>
                  <span className={a.check} data-done={done} aria-label={done ? "Done" : "Not done yet"}>{done && <Check size={15} strokeWidth={3} />}</span>
                  <div><h3>{t.title}</h3><p>{t.detail}</p></div>
                  <div className={a.taskMeta}>
                    <span>{t.minutes} min</span>
                    {t.open.name !== "eod" && <button className={done ? p.secondary : p.primary} onClick={() => open(t)}>{t.open.name === "film" ? <><PlayCircle size={15} />Watch</> : <>Open<ArrowRight size={14} /></>}</button>}
                  </div>
                </div>
              );
            })}
          </section>

          {!today ? (
            <section className={a.eod} ref={eodRef} aria-label="End of day update" data-tour="eod">
              <h2><Moon size={16} style={{ verticalAlign: -2 }} /> End of day update to your manager</h2>
              <p>Every evening, interns send their manager three short answers. Your manager replies first thing tomorrow. {prog.done < prog.total ? `You have ${prog.total - prog.done} task${prog.total - prog.done > 1 ? "s" : ""} open; it's fine to say what is unfinished.` : "Everything on today's list is done."}</p>
              <div className={a.eodGrid}>
                <div className={p.field}><label htmlFor="eod-did">What I did today</label><textarea id="eod-did" dir="auto" value={form.did} onChange={e => setForm({ ...form, did: e.target.value })} /></div>
                <div className={p.field}><label htmlFor="eod-found">What I found or decided</label><textarea id="eod-found" dir="auto" value={form.found} onChange={e => setForm({ ...form, found: e.target.value })} /></div>
                <div className={p.field}><label htmlFor="eod-need">Questions or blockers</label><textarea id="eod-need" dir="auto" value={form.need} onChange={e => setForm({ ...form, need: e.target.value })} placeholder="Optional" /></div>
              </div>
              <div><button className={p.primary} disabled={form.did.trim().length < 10 || sending} onClick={() => void clockOut()}><Moon size={15} />Send and clock out</button></div>
            </section>
          ) : (
            <section className={a.clockedOut} aria-label="Clocked out">
              <Coffee size={28} />
              <div>
                <strong>{state.day === 10 ? "That's the internship. Thank you." : `Clocked out of day ${state.day}.`}</strong>
                <p>{state.day === 10 ? "Your Cohort 1 plan and your manager's review are in My work." : nextReady ? "Tomorrow's brief is ready whenever you are." : "Your next brief arrives tomorrow morning, like a real job. You can still read cases and add notes."}</p>
              </div>
              <div>
                {state.day < 10 && nextReady && <button className={p.primary} onClick={startNext}>Start day {state.day + 1}<ArrowRight size={15} /></button>}
                {state.day < 10 && !nextReady && <button className={p.secondary} onClick={() => { dispatch({ type: "pacing", pacing: "self" }); }}>Preview: start now</button>}
                {state.day === 10 && <button className={p.primary} onClick={() => nav.go({ name: "mywork" })}>See my work</button>}
              </div>
            </section>
          )}
        </div>

        <div className={a.side}>
          <section className={a.sideCard} aria-label="Your two weeks">
            <h3>Your two weeks</h3>
            <ol className={a.fortnight}>
              {DAYS.map(d => {
                const pr = dayProgress(state, d.day);
                return (
                  <li key={d.day} data-now={d.day === state.day} data-done={Boolean(state.eod[d.day])}>
                    <b>D{d.day}</b><span>{d.title}</span>
                    <em>{state.eod[d.day] ? "Done" : d.day === state.day ? `${pr.done}/${pr.total}` : d.day < state.day ? "Open" : d.weekday.slice(0, 3)}</em>
                  </li>
                );
              }).flatMap((el, i) => i === 0 ? [<li key="w1" className={a.weekSplit}>Week 1: find the hosts</li>, el] : i === 5 ? [<li key="w2" className={a.weekSplit}>Week 2: build the squads</li>, el] : [el])}
            </ol>
          </section>
          <section className={a.sideCard} aria-label="Latest messages">
            <h3>Messages</h3>
            <div className={a.inboxPeek}>
              {recent.length === 0 && <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>Nothing yet. When you ask Suhail or an owner for data, their replies land here.</p>}
              {recent.map(m => {
                const t = threadInfo(m.thread);
                return (
                  <button key={m.id} onClick={() => nav.go({ name: "messages", thread: m.thread })}>
                    {t.avatar === "manager" ? <Avatar person="manager" size={34} /> : <Avatar initials={t.initials} tint={t.tint} size={34} />}
                    <span><strong>{t.name}</strong><small>{m.text.startsWith("__withdrawal__") ? "A student has withdrawn" : m.text}</small></span>
                  </button>
                );
              })}
              <button className={p.linkButton} onClick={() => nav.go({ name: "messages" })}><MessageSquareText size={14} />Open messages</button>
            </div>
          </section>
          <section className={a.sideCard} aria-label="How this internship works">
            <h3>How this works</h3>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "#33414E" }}>Each morning your manager sends a brief. Do the work at your own pace, ask your mentor or the team when you are stuck, and send an end of day update. Your work saves in this browser; download a copy from the menu at the top right.</p>
            <button className={p.linkButton} onClick={() => nav.play("kickoff")}><PlayCircle size={14} />Watch the kickoff again</button>
          </section>
        </div>
      </div>
    </div>
  );
}
