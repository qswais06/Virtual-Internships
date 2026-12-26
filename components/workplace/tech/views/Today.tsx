"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Coffee, CornerDownRight, Moon, PlayCircle, Users } from "lucide-react";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import VoiceNote from "../ui/VoiceNote";
import { DOC_SPECS, type Task } from "../content/program";
import { PEOPLE } from "../content/people";
import { clock, useStore } from "../store";
import { canStartNext, carryOver, dayProgress, stage, taskDone, type CarryItem } from "../selectors";
import { sendStandup, startDay } from "../actions";
import { useCtx } from "../hooks";
import { useNav } from "../nav";
import { DECISIONS, huddleTime } from "../content/room";
import p from "../../internship/panel.module.css";
import v from "../places.module.css";
import { useCompany } from "../../console/intern/CompanyLink";
import { allPlans, isLastDay, planFor } from "../days";
import { totalDays } from "../store";

// Deliverables: what carries over to tomorrow when it isn't done.
const KEY = new Set(["merged", "doc", "reviewed"]);
export function nameOf(task: Task) {
  const r = task.rule;
  if (r.kind === "merged") return r.ticket;
  if (r.kind === "doc") return r.doc === "design" ? "the design doc" : r.doc === "postmortem" ? "the postmortem" : r.doc === "release" ? "the release notes" : "your demo";
  if (r.kind === "reviewed") return `your review of #${r.pr}`;
  return task.title;
}
const listOf = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const hours = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);

const FORMS: Record<"standup" | "oneOnOne" | "final", { key: string; label: string; optional?: boolean }[]> = {
  standup: [{ key: "did", label: "What I did today" }, { key: "found", label: "What I found or decided" }, { key: "blocked", label: "What's blocking me", optional: true }],
  oneOnOne: [{ key: "well", label: "What went well this week" }, { key: "learned", label: "What I learned" }, { key: "priorities", label: "My priorities for next week" }, { key: "blocked", label: "Anything in my way", optional: true }],
  final: [{ key: "shipped", label: "What I shipped and what I'm proudest of" }, { key: "learned", label: "What I learned that I didn't know two weeks ago" }, { key: "next", label: "What I'd work on next, as an engineer" }, { key: "feedback", label: "Feedback for the team", optional: true }],
};

export default function Today({ eodSignal }: { eodSignal: number }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const plan = planFor(state, state.day);
  const last = isLastDay(state, state.day);
  const company = useCompany();
  const prog = dayProgress(state, state.day);
  const kind = last ? "final" : plan.oneOnOne ? "oneOnOne" : "standup";
  const carried = carryOver(state);
  const openToday = plan.tasks.filter(t => KEY.has(t.rule.kind) && !taskDone(state, t, state.day));
  const unfinished = [...carried.filter(c => c.status === "open").map(c => nameOf(c.task)), ...openToday.map(nameOf)];
  const fields = unfinished.length ? [{ key: "unfinished", label: `Where ${listOf(unfinished)} ${unfinished.length > 1 ? "stand" : "stands"}, and what's left` }, ...FORMS[kind]] : FORMS[kind];
  const [form, setForm] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(clock);
  const [briefOpen, setBriefOpen] = useState(false);
  const [pickedRaw, setPicked] = useState<number | null>(null);
  const picked = pickedRaw ?? state.day;
  const eodRef = useRef<HTMLLIElement>(null);
  const yesterday = state.eod[state.day - 1];
  const today = state.eod[state.day];
  const firstOpen = carried.find(c => c.status === "open")?.task.id ?? plan.tasks.find(t => !taskDone(state, t, state.day))?.id ?? null;
  // Which stop is open, for today only: a new morning opens its own first stop.
  const [exp, setExp] = useState<{ day: number; id: string } | null>(null);
  const setExpanded = (id: string) => setExp({ day: state.day, id });
  const openId = exp && exp.day === state.day ? exp.id : firstOpen;

  useEffect(() => { const t = window.setInterval(() => setNow(clock()), 30_000); return () => window.clearInterval(t); }, []);
  // Opening the standup answers one press of End my day, not every later morning.
  const handled = useRef(eodSignal);
  useEffect(() => {
    if (!eodSignal || handled.current === eodSignal) return;
    handled.current = eodSignal;
    setExp({ day: state.day, id: `d${state.day}-eod` });
    requestAnimationFrame(() => {
      eodRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      eodRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
    });
  }, [eodSignal, state.day]);

  function open(task: Task) {
    const o = task.open;
    if (o.name === "film") nav.play(o.film);
    else if (o.name === "eod") setExpanded(task.id);
    else if (o.name === "cards") nav.go({ name: "handbook", page: "cards" });
    else if (o.name === "company") company?.openPanel("tasks", o.id);
    else nav.go(o);
  }

  async function clockOut() {
    const required = fields.filter(f => !f.optional);
    if (required.some(f => (form[f.key] ?? "").trim().length < 8) || sending) return;
    setSending(true);
    await sendStandup(ctx, state.day, form);
    nav.toast(last ? "Sent to your manager. He'll review your two weeks." : "Standup sent to your manager.");
    setSending(false);
  }

  const startNext = () => { startDay(ctx); setNow(clock()); setPicked(state.day + 1); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const pair = (c: CarryItem) => {
    const r = c.task.rule;
    if (r.kind === "merged") { dispatch({ type: "help", ticket: r.ticket, patch: { open: "full" } }); nav.go({ name: "code" }); }
    else open(c.task);
  };
  const carriedNote = (c: CarryItem) => {
    const r = c.task.rule;
    if (c.status === "missed") return "Qais merged it with your mentor's approval before your review.";
    if (c.status === "handed") return `Qais shipped a fix at 11:12 after his call (#${state.incident.fixPr ?? ""}). The postmortem is still yours.`;
    if (r.kind === "merged") return `Planned for day ${c.day}. Where it stands: ${stage(state, r.ticket)}.`;
    if (r.kind === "doc") return `${DOC_SPECS[r.doc].title}, planned for day ${c.day}.`;
    return `Planned for day ${c.day}.`;
  };
  const ready = canStartNext(state, now);
  const required = fields.filter(f => !f.optional);
  const left = plan.tasks.filter(t => !taskDone(state, t, state.day));
  const leftMinutes = left.reduce((n, t) => n + t.minutes, 0);
  const sel = planFor(state, picked);
  const selProg = dayProgress(state, picked);
  const selStatus = picked < state.day || state.eod[picked] ? (carried.some(c => c.day === picked && c.status === "open") ? "Finished, one thing carried over" : "Finished") : picked === state.day ? `Today · ${prog.done} of ${prog.total} done` : `Opens on ${sel.weekday}`;
  const recent = [...state.messages].filter(m => m.from !== "intern").slice(-2).reverse();

  const decided = DECISIONS.find(d => d.day === state.day - 1);
  const vote = decided ? state.room?.votes?.[decided.id] : undefined;
  const doneTo = Math.max(0, state.day - 1 + (today ? 1 : 0));

  const stop = (t: Task) => {
    const done = taskDone(state, t, state.day);
    const isEod = t.open.name === "eod";
    const isOpen = openId === t.id;
    return (
      <li key={t.id} className={v.stop} data-open={isOpen} data-done={done} ref={isEod ? eodRef : undefined}>
        <button className={v.stopHead} onClick={() => setExpanded(isOpen ? "none" : t.id)} aria-expanded={isOpen}>
          <span className={v.tick} data-done={done} aria-label={done ? "Done" : "Not done yet"}>{done && <Check size={13} strokeWidth={3} />}</span>
          <span className={v.stopTitle}>{t.title}</span>
          <span className={v.stopMeta}>{done ? "DONE · " : isOpen ? "NOW · " : ""}{t.minutes} MIN</span>
        </button>
        {isOpen && !isEod && (
          <div className={v.stopBody}>
            <p>{t.detail}</p>
            <div className={v.row}>
              <button className={done ? p.secondary : p.primary} onClick={() => open(t)}>{t.open.name === "film" ? <><PlayCircle size={15} />Watch</> : <>{done ? "Open again" : "Open"}<ArrowRight size={14} /></>}</button>
            </div>
          </div>
        )}
        {isOpen && isEod && !today && (
          <section className={v.stopBody} aria-label={kind === "standup" ? "End of day standup" : "One to one with your manager"} data-tour="eod">
            <p>{kind === "standup" ? "Three short answers, the way the team does it. Your manager replies first thing tomorrow." : kind === "oneOnOne" ? "On Thursdays the standup becomes a one to one. Be honest; it's how your manager can help." : "Your last one to one. Your manager will review the whole two weeks."} {unfinished.length ? `${listOf(unfinished)} ${unfinished.length > 1 ? "aren't" : "isn't"} finished. That's fine: say where ${unfinished.length > 1 ? "they stand" : "it stands"}${last ? "." : `, and ${unfinished.length > 1 ? "they carry" : "it carries"} over to tomorrow morning.`}` : prog.done < prog.total - 1 ? `You have ${prog.total - 1 - prog.done} stop${prog.total - 1 - prog.done > 1 ? "s" : ""} open; say what's unfinished.` : "Everything on today's route is done."}</p>
            <div className={v.eodGrid}>
              {fields.map(f => (
                <div key={f.key} className={p.field}><label htmlFor={`eod-${f.key}`}>{f.label}{f.optional ? " (optional)" : ""}</label><textarea id={`eod-${f.key}`} dir="auto" value={form[f.key] ?? ""} onChange={e => setForm({ ...form, [f.key]: e.target.value })} /></div>
              ))}
            </div>
            <div><button className={p.primary} disabled={required.some(f => (form[f.key] ?? "").trim().length < 8) || sending} onClick={() => void clockOut()}><Moon size={15} />{kind === "final" ? "Send and finish" : "Send and clock out"}</button></div>
          </section>
        )}
      </li>
    );
  };

  return (
    <div className={v.page}>
      <div className={v.head}>
        <p className={v.eyebrow}>WEEK {plan.week} · {plan.weekday.toUpperCase()} {Number(plan.date.slice(8))} OCTOBER</p>
        <h1 className={v.h1}>{plan.title}</h1>
        <p className={v.lede}>{today ? "Clocked out for today." : `${left.length} stop${left.length === 1 ? "" : "s"} left today · about ${hours(leftMinutes)}`}</p>
      </div>

      <section className={v.journeyMap} aria-label="Your two weeks">
        <div className={v.weeks}><span>WEEK 1 · FIX AND LEARN</span><span>WEEK 2 · OWN IT</span></div>
        <ol className={v.track} style={{ ["--done" as string]: `${(doneTo / (totalDays(state) - 1)) * 100}%`, ["--n" as string]: totalDays(state) }}>
          {allPlans(state).map(d => {
            const st = d.day < state.day || state.eod[d.day] ? "done" : d.day === state.day ? "now" : "later";
            return (
              <li key={d.day} data-state={st} data-picked={picked === d.day} data-extra={d.day > 10}>
                <button onClick={() => setPicked(d.day)} aria-label={`Day ${d.day}: ${d.title}, ${st === "done" ? "finished" : st === "now" ? "today" : "later"}`} aria-pressed={picked === d.day}>{st === "done" ? <Check size={14} strokeWidth={3} /> : d.day}</button>
                <span>{d.title}</span>
              </li>
            );
          })}
        </ol>
        <div className={v.picked} aria-live="polite">
          <span className={v.mono}>DAY {picked} · {sel.weekday.toUpperCase()}</span>
          <strong>{sel.title}</strong>
          <span className={v.muted}>{selStatus}{picked < state.day ? ` · ${selProg.done} of ${selProg.total} stops` : ""}</span>
        </div>
      </section>

      <div className={v.todayGrid}>
        <div className={v.stack}>
          {carried.length > 0 && (
            <section className={v.card} aria-label="Carried over" data-tour="carried">
              <div className={v.cardHead}><h2>Carried over</h2><span className={v.muted}>{carried.some(c => c.status === "open") ? "Finish these before anything new" : "Closed without you"}</span></div>
              <ol className={v.route}>
                {carried.map(c => (
                  <li key={c.task.id} className={v.stop} data-open={c.status === "open" && openId === c.task.id} data-done={c.status !== "open"}>
                    <button className={v.stopHead} onClick={() => setExpanded(openId === c.task.id ? "none" : c.task.id)} aria-expanded={openId === c.task.id}>
                      <span className={v.tick} data-done={c.status !== "open"}>{c.status === "open" ? <CornerDownRight size={13} /> : <Check size={13} strokeWidth={3} />}</span>
                      <span className={v.stopTitle}>{c.task.title}</span>
                      <span className={v.stopMeta}>DAY {c.day}</span>
                    </button>
                    {openId === c.task.id && (
                      <div className={v.stopBody}>
                        <p>{carriedNote(c)}</p>
                        {c.status === "open" && <div><button className={p.primary} onClick={() => pair(c)}>{c.task.rule.kind === "merged" ? <><Users size={15} />Pair with your mentor</> : <>Open<ArrowRight size={14} /></>}</button></div>}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className={v.card} aria-label="Today's route" data-tour="tasks">
            <div className={v.cardHead}><h2>Today&apos;s route</h2><span className={v.muted}>{prog.done} of {prog.total} done</span></div>
            <ol className={v.route}>{plan.tasks.map(stop)}</ol>
            {today && (
              <div className={v.clocked} aria-label="Clocked out">
                <Coffee size={24} />
                <div>
                  <strong>{last ? "That's the internship. Thank you." : `Clocked out of day ${state.day}.`}</strong>
                  <p>{last ? (today.reply ? "Your manager's review of your two weeks is in My work." : "Your manager is reading your two weeks...") : `${unfinished.length ? `${listOf(unfinished)} ${unfinished.length > 1 ? "carry" : "carries"} over: tomorrow starts with ${unfinished.length > 1 ? "them" : "it"}, with your mentor. ` : ""}${ready ? "Tomorrow's brief is ready whenever you are." : "Your next brief arrives tomorrow morning, like a real job. You can keep working on open pull requests."}`}</p>
                </div>
                <div>
                  {!last && ready && <button className={p.primary} onClick={startNext}>Start day {state.day + 1}<ArrowRight size={15} /></button>}
                  {!last && !ready && <button className={p.secondary} onClick={() => dispatch({ type: "pacing", pacing: "self" })}>Preview: start now</button>}
                  {last && <button className={p.primary} onClick={() => nav.go({ name: "mywork" })}>See my work</button>}
                </div>
              </div>
            )}
          </section>
        </div>

        <div className={v.stack}>
          <section className={v.card} aria-label="Morning brief from your manager" data-tour="brief">
            <div className={v.cardHead}><span className={v.row}><Person id="manager" size={32} /><span><strong>Your manager</strong><br /><small className={v.muted}>Morning brief</small></span></span></div>
            <p className={v.brief} data-open={briefOpen}>{briefOpen ? null : plan.brief.join(" ")}</p>
            {briefOpen && plan.brief.map(t => <p key={t} className={v.briefFull}>{t}</p>)}
            <div className={v.row}>
              <VoiceNote src={`/workplace/tech/audio/brief-day${state.day}.mp3`} label="Play voice note from your manager" onPlay={() => dispatch({ type: "heard", day: state.day })} />
              <button className={p.linkButton} onClick={() => setBriefOpen(o => !o)} aria-expanded={briefOpen}>{briefOpen ? "Show less" : "Read the whole brief"}</button>
            </div>
            {vote && decided && <div className={v.aside}><small className={v.mono}>THE TEAM DECIDED</small><span>{decided.options.find(o => o.id === vote.option)?.outcome}</span></div>}
            {state.day > 1 && yesterday?.reply && <div className={v.aside}><small className={v.mono}>ABOUT YESTERDAY&apos;S {planFor(state, state.day - 1).oneOnOne ? "ONE TO ONE" : "STANDUP"}</small><Rich text={yesterday.reply.text} /></div>}
          </section>

          <section className={v.card} aria-label="Team today">
            <div className={v.cardHead}><h2>Team today</h2></div>
            {recent.map(m => (
              <button key={m.id} className={v.peek} onClick={() => nav.go({ name: "messages", thread: m.thread })}>
                <Person id={m.thread} size={30} />
                <span><strong>{m.thread === "manager" ? "Your manager" : m.thread === "mentor" ? "Your mentor" : PEOPLE[m.thread].name}</strong><small>{m.text}</small></span>
              </button>
            ))}
            <div className={v.peek} data-static="true"><span className={v.clockDot} aria-hidden="true" /><span><strong>Daily huddle at {huddleTime(state.day)}</strong><small>Three minutes, by voice or text.</small></span></div>
            <button className={p.linkButton} onClick={() => nav.go({ name: "messages" })}>Open the team room<ArrowRight size={14} /></button>
          </section>
        </div>
      </div>
    </div>
  );
}
