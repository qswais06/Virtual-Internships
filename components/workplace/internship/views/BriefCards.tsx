"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, ArrowRight, BarChart3, Check, FileText, GraduationCap, Handshake, Headphones, Pause, PenLine, PlayCircle, Store, Users, Wrench, X } from "lucide-react";
import Character, { mouthAt, VoiceLevel } from "../../Character";
import { BRIEF_CARDS, HOST_CHECKS, LEAD_MOMENTS, LEAD_RULES, SQUAD_RULES, WELCOME_VIDEO, type CardVisual } from "../content/brief-cards";
import { programBrief } from "../content/brief";
import { DAYS } from "../content/program";
import { FAMILIES, ROLES } from "../content/people";
import { useStore } from "../store";
import { useNav } from "../nav";
import a from "../app.module.css";
import p from "../panel.module.css";
import c from "./cards.module.css";

const AUDIO = "/workplace/internship/audio";

// Day one onboarding as a deck of cards instead of a document: one idea per card, details on
// tap, and the manager's voice for anyone who would rather listen. "Play all" turns the deck into a
// short narrated presentation that turns its own pages.
export default function BriefCards() {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const cards = BRIEF_CARDS;
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<"next" | "back">("next");
  const [listening, setListening] = useState(false);
  const [autoplay, setAutoplay] = useState(false);
  const [voiceOk, setVoiceOk] = useState(true);
  const [video, setVideo] = useState(Boolean(WELCOME_VIDEO));
  const audio = useRef<HTMLAudioElement>(null);
  const swipe = useRef<number | null>(null);
  const advance = useRef<number | undefined>(undefined);
  const card = cards[index];
  // The face's mouth follows the card's clip (envelopes come with the narration manifest).
  const envelopes = useRef<Record<string, { mouth?: string }>>({});
  useEffect(() => {
    fetch(`${AUDIO}/manifest.json`).then(r => (r.ok ? r.json() : {})).then(m => { envelopes.current = m; }).catch(() => {});
  }, []);
  const voiceLevel = useCallback(() => {
    const el = audio.current;
    if (!el || el.paused || el.ended) return false;
    return mouthAt(envelopes.current[`card-${card.id}`]?.mouth, el.currentTime);
  }, [card.id]);
  const last = index === cards.length - 1;
  const read = state.reading.brief?.done;

  useEffect(() => {
    if (last && !read && !nav.demo) dispatch({ type: "readDone", doc: "brief", done: true });
  }, [last, read, dispatch, nav.demo]);

  // Changing card stops the voice unless the deck is presenting itself.
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    el.src = `${AUDIO}/card-${card.id}.mp3`;
    if (autoplay && !video) el.play().catch(() => setAutoplay(false));
    return () => { el.pause(); window.clearTimeout(advance.current); };
  }, [card.id, autoplay, video]);

  function go(to: number) {
    if (to < 0 || to >= cards.length) return;
    setDir(to > index ? "next" : "back");
    setIndex(to);
  }
  function toggleVoice() {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setVoiceOk(false)); else { el.pause(); setAutoplay(false); }
  }
  function playAll() {
    if (autoplay) { setAutoplay(false); audio.current?.pause(); return; }
    setVideo(false);
    setAutoplay(true);
    if (index === cards.length - 1) go(0);
  }
  function onPointerDown(e: ReactPointerEvent) {
    if ((e.target as HTMLElement).closest("button, a, video")) return;
    swipe.current = e.clientX;
  }
  function onPointerUp(e: ReactPointerEvent) {
    if (swipe.current === null) return;
    const dx = e.clientX - swipe.current;
    swipe.current = null;
    if (dx < -50) go(index + 1);
    else if (dx > 50) go(index - 1);
  }

  return (
    <div className={a.page}>
      <div className={c.head}>
        <div>
          <p className={a.eyebrow}>Program brief · {cards.length} cards · about 4 minutes</p>
          <h1 className={a.h1}>SWAT Cohort 1: Full House</h1>
        </div>
        <div className={c.headActions}>
          {voiceOk && (
            <button className={autoplay ? p.primary : p.secondary} onClick={playAll} aria-pressed={autoplay}>
              {autoplay ? <><Pause size={15} />Pause presentation</> : <><Headphones size={15} />Play with your manager&apos;s voice</>}
            </button>
          )}
          <button className={p.secondary} onClick={() => nav.go({ name: "doc", doc: "brief" })}><FileText size={15} />Full brief as a document</button>
        </div>
      </div>

      {video && WELCOME_VIDEO ? (
        <section className={c.videoCard} aria-label="A word from your manager">
          <video src={WELCOME_VIDEO} controls playsInline className={c.video} />
          <div className={c.videoText}>
            <p className={c.kicker}>Before the cards</p>
            <h2 className={c.title}>A word from your manager</h2>
            <button className={p.primary} onClick={() => setVideo(false)}>Go to the cards<ArrowRight size={15} /></button>
          </div>
        </section>
      ) : (
        <section className={c.deck} role="region" aria-roledescription="carousel" aria-label="Program brief cards" tabIndex={0}
          onKeyDown={e => { if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); } }}
          onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; }}>
          <article key={card.id} className={c.card} data-dir={dir} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${cards.length}: ${card.title}`}>
            <div className={c.visual}><Visual kind={card.visual} /></div>
            <div className={c.text}>
              <p className={c.kicker}><b>{index + 1}</b> / {cards.length} · {card.kicker}</p>
              <h2 className={c.title}>{card.title}</h2>
              <p className={c.body}>{card.body}</p>
              {voiceOk && (
                <button className={c.listen} onClick={toggleVoice} aria-label={listening ? "Pause your manager" : "Hear your manager explain this card"}>
                  <VoiceLevel.Provider value={voiceLevel}><span className={c.listenFace}><Character name="manager" speaking={listening} /></span></VoiceLevel.Provider>
                  <span>{listening ? <><Pause size={14} />Pause</> : <><PlayCircle size={14} />Hear your manager explain</>}</span>
                </button>
              )}
              {last && (
                <div className={c.next}>
                  <button className={p.primary} onClick={() => nav.play("worked")}><PlayCircle size={15} />Watch your mentor work through the bakery</button>
                  <button className={p.secondary} onClick={() => nav.go({ name: "today" })}>Back to today</button>
                </div>
              )}
            </div>
          </article>
        </section>
      )}

      <nav className={c.controls} aria-label="Cards">
        <button className={c.arrow} onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous card"><ArrowLeft size={18} /></button>
        <div className={c.dots}>
          {cards.map((k, i) => <button key={k.id} aria-label={`Card ${i + 1}: ${k.kicker}`} aria-current={i === index ? "step" : undefined} data-seen={i < index || read ? "true" : undefined} onClick={() => go(i)} />)}
        </div>
        <button className={c.arrow} onClick={() => go(index + 1)} disabled={last} aria-label="Next card"><ArrowRight size={18} /></button>
      </nav>
      <p className={c.hint}>Use the arrow keys or swipe. {read ? "You have been through the whole brief; it stays here and in the case library." : "The brief counts as read when you reach the last card."}</p>

      <audio ref={audio} preload="none" onPlay={() => setListening(true)} onPause={() => setListening(false)} onError={() => { setVoiceOk(false); setAutoplay(false); }}
        onEnded={() => { setListening(false); if (autoplay && index < cards.length - 1) advance.current = window.setTimeout(() => go(index + 1), 900); else setAutoplay(false); }} />
    </div>
  );
}

function Visual({ kind }: { kind: CardVisual }) {
  switch (kind) {
    case "formula": return <Formula />;
    case "need": return <Need />;
    case "one": return <RuleOfOne />;
    case "cohort": return <Cohort />;
    case "hosts": return <HostChecks />;
    case "kpis": return <Kpis />;
    case "mix": return <Mix />;
    case "roles": return <Roles />;
    case "leads": return <Leads />;
    case "weeks": return <Weeks />;
  }
}

function Formula() {
  const tiles = [["1", "squad"], ["1", "business"], ["1", "bottleneck"], ["1", "target"], ["4", "weeks"]];
  return <div className={c.formula}>{tiles.map(([n, w], i) => <div key={w} className={c.tile} style={{ animationDelay: `${i * 90}ms` }}><strong>{n}</strong><span>{w}</span></div>)}</div>;
}

function Need() {
  return (
    <div className={c.need}>
      <div className={c.side} style={{ animationDelay: "0ms" }}><Store size={22} /><strong>Small businesses</strong><span>Real bottlenecks</span><span className={c.lack}>No budget for consultants</span></div>
      <div className={c.meet} style={{ animationDelay: "250ms" }}><span>SWAT</span></div>
      <div className={c.side} style={{ animationDelay: "120ms" }}><GraduationCap size={22} /><strong>Students</strong><span>Energy and fresh skills</span><span className={c.lack}>No experience yet</span></div>
      <div className={c.gain} style={{ animationDelay: "420ms" }}><span>Four weeks of focused help</span><span>Work every student can prove</span></div>
    </div>
  );
}

function RuleOfOne() {
  const problems = ["Bread left on Fridays", "Saturday sell outs", "Old menu board", "No WhatsApp list", "Cash counted by hand"];
  return (
    <div className={c.one}>
      <div className={c.problems}>{problems.map((t, i) => <span key={t} className={i === 0 ? c.picked : c.parked} style={{ animationDelay: `${i * 80}ms` }}>{t}</span>)}</div>
      <div className={c.oneSplit}>
        <div className={c.targetBox}><small>The target</small><strong>{problems[0]}</strong><span>Measured, fixed, handed over</span></div>
        <div className={c.listBox}><small>Handover list for the owner</small>{problems.slice(1).map(t => <span key={t}>{t}</span>)}</div>
      </div>
    </div>
  );
}

function Cohort() {
  const steps = [{ when: "6 and 7 Nov", what: "Bootcamp" }, { when: "8 Nov to 5 Dec", what: "Four week sprint" }, { when: "8 Dec", what: "Demo Day" }];
  const stats = [["4", "squads"], ["4", "hosts"], ["4", "leads"], ["1", "backup host"]];
  return (
    <div className={c.cohort}>
      <ol className={c.timeline}>{steps.map((s, i) => <li key={s.what} style={{ animationDelay: `${i * 120}ms` }}><small>{s.when}</small><strong>{s.what}</strong></li>)}</ol>
      <div className={c.stats}>{stats.map(([n, w], i) => <div key={w} data-backup={w.startsWith("backup") ? "true" : undefined} style={{ animationDelay: `${300 + i * 80}ms` }}><strong>{n}</strong><span>{w}</span></div>)}</div>
    </div>
  );
}

function HostChecks() {
  const [open, setOpen] = useState<string>(HOST_CHECKS[0].id);
  const [seen, setSeen] = useState<string[]>([HOST_CHECKS[0].id]);
  const current = HOST_CHECKS.find(h => h.id === open)!;
  return (
    <div className={c.checks}>
      <div className={c.checkGrid} role="tablist" aria-label="Host checks">
        {HOST_CHECKS.map((h, i) => (
          <button key={h.id} role="tab" aria-selected={open === h.id} data-seen={seen.includes(h.id) ? "true" : undefined} style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => { setOpen(h.id); setSeen(s => (s.includes(h.id) ? s : [...s, h.id])); }}>
            <i>{seen.includes(h.id) ? <Check size={12} strokeWidth={3} /> : i + 1}</i>{h.label}
          </button>
        ))}
      </div>
      <div className={c.checkDetail} role="tabpanel" aria-live="polite"><strong>{current.label}</strong>{current.detail}</div>
    </div>
  );
}

function Kpis() {
  const table = programBrief.exhibits[0];
  const rows = table.kind === "table" ? table.rows : [];
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className={c.kpis}>
      {rows.map((r, i) => (
        <button key={String(r[0])} className={c.kpi} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} style={{ animationDelay: `${i * 40}ms` }}>
          <span>{r[0]}</span>
          <em data-level={String(r[2]).toLowerCase()}>{r[2]}</em>
          {open === i && <small>How: {r[1]}</small>}
        </button>
      ))}
      <p className={c.kpiNote}>Tap a target to see how a squad would measure it. High means it usually moves within four weeks.</p>
    </div>
  );
}

function Mix() {
  const seats = [FAMILIES.numbers, FAMILIES.content, FAMILIES.tech];
  return (
    <div className={c.mix}>
      <div className={c.seats}>
        {seats.map((f, i) => <div key={f.short} className={c.seat} style={{ ["--fam" as string]: f.color, animationDelay: `${i * 90}ms` }}><Users size={18} /><strong>{f.short}</strong><span>{f.about}</span></div>)}
        <div className={`${c.seat} ${c.seatOpen}`} style={{ animationDelay: "270ms" }}><Users size={18} /><strong>What the business needs</strong><span>Operations, or customers and communication</span></div>
      </div>
      <ul className={c.rules}>{SQUAD_RULES.map(r => <li key={r}><Check size={14} strokeWidth={3} />{r}</li>)}</ul>
    </div>
  );
}

const ROLE_ICON = { coordinator: Users, data: BarChart3, liaison: Handshake, build: Wrench, story: PenLine } as const;
function Roles() {
  return (
    <div className={c.roles}>
      {(Object.keys(ROLES) as (keyof typeof ROLES)[]).map((k, i) => {
        const Icon = ROLE_ICON[k];
        return <div key={k} className={c.role} style={{ animationDelay: `${i * 80}ms` }}><Icon size={20} /><strong>{ROLES[k].label}</strong><span>{ROLES[k].about}</span></div>;
      })}
    </div>
  );
}

function Leads() {
  return (
    <div className={c.leads}>
      <ol className={c.moments}>{LEAD_MOMENTS.map((m, i) => <li key={m.what} style={{ animationDelay: `${i * 100}ms` }}><i>{i + 1}</i><strong>{m.what}</strong><small>{m.when}</small></li>)}</ol>
      <ul className={c.doDont}>{LEAD_RULES.map(r => <li key={r.text} data-ok={r.ok}>{r.ok ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}{r.text}</li>)}</ul>
    </div>
  );
}

function Weeks() {
  return (
    <div className={c.weeks}>
      {[{ name: "Week 1", goal: "Find the hosts", days: DAYS.slice(0, 5) }, { name: "Week 2", goal: "Build the squads", days: DAYS.slice(5) }].map((w, i) => (
        <div key={w.name} className={c.week} style={{ animationDelay: `${i * 150}ms` }}>
          <small>{w.name}</small><strong>{w.goal}</strong>
          <ol>{w.days.map(d => <li key={d.day}><b>{d.weekday.slice(0, 3)}</b>{d.title}</li>)}</ol>
        </div>
      ))}
    </div>
  );
}
