"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Bug, FlaskConical, GitPullRequest, Headphones, MessagesSquare, Pause, PlayCircle, Siren, Users } from "lucide-react";
import Character from "../../Character";
import { HANDBOOK, HOW_WE_WORK, type CardVisual } from "../content/handbook";
import { useStore } from "../store";
import { useNav } from "../nav";
import a from "../../internship/app.module.css";
import p from "../../internship/panel.module.css";
import c from "../../internship/views/cards.module.css";
import s from "../tech.module.css";

const AUDIO = "/workplace/tech/audio";

function Visual({ kind }: { kind: CardVisual }) {
  const box = (icon: React.ReactNode, title: string, sub: string, delay: number) => (
    <div className={c.side} style={{ animationDelay: `${delay}ms` }}>{icon}<strong>{title}</strong><span>{sub}</span></div>
  );
  switch (kind) {
    case "product": return <div className={c.need}>{box(<Users size={22} />, "Students", "search, apply, Premium", 0)}<div className={c.meet}><span>Balesh</span></div>{box(<BookOpen size={22} />, "Employers", "read applications", 120)}<div className={c.gain}><span>A bug here costs a student a chance</span></div></div>;
    case "loop": return <div className={c.formula}>{["Ticket", "Branch", "Test", "Pull request", "Review", "Merge"].map((w, i) => <div key={w} className={c.tile} style={{ animationDelay: `${i * 80}ms`, width: 96, height: 96 }}><strong style={{ fontSize: 26 }}>{i + 1}</strong><span>{w}</span></div>)}</div>;
    case "reproduce": return <div className={c.one}><div className={c.problems}>{["Read the report", "Use their exact steps", "Watch it fail", "Then read the code"].map((t, i) => <span key={t} className={i === 2 ? c.picked : c.parked} style={{ animationDelay: `${i * 90}ms` }}>{t}</span>)}</div><div className={c.oneSplit}><div className={c.targetBox}><small>Before any fix</small><strong>Make it happen on purpose</strong><span>In the preview or in a test</span></div><div className={c.listBox}><small>Not</small><span>Guess the cause</span><span>Change code and hope</span></div></div></div>;
    case "tests": return <div className={c.one}><div className={c.oneSplit}><div className={c.targetBox}><small>First</small><strong style={{ color: "#C2410C" }}>Red</strong><span>The test fails for the reason you expect</span></div><div className={c.targetBox}><small>Then</small><strong style={{ color: "#1E8A55" }}>Green</strong><span>Your fix makes it pass</span></div></div><div className={c.gain}><span><FlaskConical size={14} style={{ verticalAlign: -2 }} /> CI runs every test, plus acceptance checks</span></div></div>;
    case "review": return <div className={c.checks}><div className={c.checkGrid} role="presentation">{[["Blocking", "must change"], ["Suggestion", "your call"], ["Question", "help me understand"], ["Nit", "tiny"]].map(([k, v], i) => <button key={k} tabIndex={-1} style={{ animationDelay: `${i * 60}ms` }}><i><GitPullRequest size={12} /></i>{k}: {v}</button>)}</div><div className={c.checkDetail}><strong>A good comment</strong>&quot;With UJ15 this gives 4241.5; the provider only takes whole fils. Round it here?&quot;</div></div>;
    case "ask": return <div className={c.roles}>{[["Salma", "students' messages, testing"], ["Qais", "data, logs, the API"], ["Suhail", "product decisions"], ["Your mentor", "how the code fits together"]].map(([n, w], i) => <div key={n} className={c.role} style={{ animationDelay: `${i * 70}ms` }}><MessagesSquare size={18} /><strong>{n}</strong><span>{w}</span></div>)}</div>;
    case "incident": return <div className={c.cohort}><ol className={c.timeline}>{[["1", "What changed?"], ["2", "Stop the damage"], ["3", "Fix with a test"]].map(([n, w], i) => <li key={n} style={{ animationDelay: `${i * 120}ms` }}><small>Step {n}</small><strong>{w}</strong></li>)}</ol><div className={c.gain}><span><Siren size={14} style={{ verticalAlign: -2 }} /> Then a postmortem about causes, never blame</span></div></div>;
    case "weeks": return <div className={c.weeks}>{[{ name: "Week 1", goal: "Fix and learn", days: ["Two bugs", "A code review", "A design doc", "First feature"] }, { name: "Week 2", goal: "Own it", days: ["Share links", "An incident", "The slow network bug", "Someone else's work", "Demo"] }].map((w, i) => <div key={w.name} className={c.week} style={{ animationDelay: `${i * 150}ms` }}><small>{w.name}</small><strong>{w.goal}</strong><ol>{w.days.map(d => <li key={d}><b><Bug size={11} /></b>{d}</li>)}</ol></div>)}</div>;
  }
}

function Cards() {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const cards = HOW_WE_WORK;
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(true);
  const audio = useRef<HTMLAudioElement>(null);
  const advance = useRef<number | undefined>(undefined);
  const card = cards[index];
  const last = index === cards.length - 1;

  useEffect(() => { if (last && !state.cards && !nav.demo) dispatch({ type: "cards" }); }, [last, state.cards, dispatch, nav.demo]);
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    el.src = `${AUDIO}/card-${card.id}.mp3`;
    if (autoplay) el.play().catch(() => setAutoplay(false));
    return () => { el.pause(); window.clearTimeout(advance.current); };
  }, [card.id, autoplay]);

  const go = (to: number) => { if (to >= 0 && to < cards.length) setIndex(to); };
  return (
    <div>
      <div className={c.head}>
        <div><p className={a.eyebrow}>How we work · {cards.length} cards · about 4 minutes</p><h1 className={a.h1}>Balesh engineering</h1></div>
        <div className={c.headActions}>
          {voiceOk && <button className={autoplay ? p.primary : p.secondary} onClick={() => { if (autoplay) { setAutoplay(false); audio.current?.pause(); } else { setAutoplay(true); if (last) go(0); } }}>{autoplay ? <><Pause size={15} />Pause</> : <><Headphones size={15} />Play with your mentor&apos;s voice</>}</button>}
        </div>
      </div>
      <section className={c.deck} role="region" aria-roledescription="carousel" aria-label="How we work cards" tabIndex={0} onKeyDown={e => { if (e.key === "ArrowRight") go(index + 1); else if (e.key === "ArrowLeft") go(index - 1); }}>
        <article key={card.id} className={c.card} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${cards.length}: ${card.title}`}>
          <div className={c.visual}><Visual kind={card.visual} /></div>
          <div className={c.text}>
            <p className={c.kicker}><b>{index + 1}</b> / {cards.length} · {card.kicker}</p>
            <h2 className={c.title}>{card.title}</h2>
            <p className={c.body}>{card.body}</p>
            {voiceOk && <button className={c.listen} onClick={() => { const el = audio.current; if (!el) return; if (el.paused) el.play().catch(() => setVoiceOk(false)); else { el.pause(); setAutoplay(false); } }}><span className={c.listenFace} style={{ background: "#F3EEE6" }}><Character name="mentor" speaking={listening} /></span><span>{listening ? <><Pause size={14} />Pause</> : <><PlayCircle size={14} />Hear your mentor explain</>}</span></button>}
            {last && <div className={c.next}><button className={p.primary} onClick={() => nav.play("worked")}><PlayCircle size={15} />Watch your mentor fix a bug</button><button className={p.secondary} onClick={() => nav.go({ name: "today" })}>Back to today</button></div>}
          </div>
        </article>
      </section>
      <nav className={c.controls} aria-label="Cards">
        <button className={c.arrow} onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous card"><ArrowLeft size={18} /></button>
        <div className={c.dots}>{cards.map((k, i) => <button key={k.id} aria-label={`Card ${i + 1}: ${k.kicker}`} aria-current={i === index ? "step" : undefined} data-seen={i < index || state.cards ? "true" : undefined} onClick={() => go(i)} />)}</div>
        <button className={c.arrow} onClick={() => go(index + 1)} disabled={last} aria-label="Next card"><ArrowRight size={18} /></button>
      </nav>
      <audio ref={audio} preload="none" onPlay={() => setListening(true)} onPause={() => setListening(false)} onError={() => { setVoiceOk(false); setAutoplay(false); }}
        onEnded={() => { setListening(false); if (autoplay && !last) advance.current = window.setTimeout(() => go(index + 1), 900); else setAutoplay(false); }} />
    </div>
  );
}

export default function Handbook({ initial }: { initial?: string }) {
  const { dispatch } = useStore();
  const [page, setPage] = useState<string | null>(initial ?? null);
  const doc = HANDBOOK.find(h => h.id === page);
  useEffect(() => { if (page) dispatch({ type: "seen", keys: [`handbook:${page}`] }); }, [page, dispatch]);
  return (
    <div className={a.page}>
      {page === "cards" ? (
        <><button className={p.linkButton} onClick={() => setPage(null)}><ArrowLeft size={14} />Handbook</button><Cards /></>
      ) : doc ? (
        <>
          <button className={p.linkButton} onClick={() => setPage(null)}><ArrowLeft size={14} />Handbook</button>
          <article className={s.handbookPage}><p className={a.eyebrow}>Handbook</p><h1 className={a.h1} style={{ fontSize: 30 }}>{doc.title}</h1>{doc.body.map(t => <p key={t}>{t}</p>)}</article>
        </>
      ) : (
        <>
          <div className={a.pageHead}><div><p className={a.eyebrow}>Balesh engineering</p><h1 className={a.h1}>Handbook</h1><p className={a.lede}>How this team works, written by the team for whoever joins next. Nothing here is required reading; come back when you need it.</p></div></div>
          <button className={a.briefDoc} onClick={() => setPage("cards")} data-tour="how-we-work"><BookOpen size={26} /><span><strong>How we work · eight cards from your mentor</strong><p>The loop, reviews, asking for help, incidents. About 4 minutes, or press play.</p></span><ArrowRight size={18} /></button>
          <div className={s.pages}>{HANDBOOK.map(h => <button key={h.id} className={s.pageCard} onClick={() => setPage(h.id)}><strong>{h.title}</strong><span>{h.summary}</span></button>)}</div>
        </>
      )}
    </div>
  );
}
