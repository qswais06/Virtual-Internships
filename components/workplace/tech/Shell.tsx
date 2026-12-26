"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Bell, BookOpen, ChevronDown, Code2, Download, FolderKanban, Home, PlayCircle, RotateCcw, Sparkles, Ticket, Upload, Users } from "lucide-react";
import BaleshLogo from "@/components/BaleshLogo";
import { DAYS } from "./content/program";
import { STORAGE_KEY, initialState, readState, totalDays, useStore } from "./store";
import { sampleState } from "./demo";
import DemoDays from "../DemoDays";
import { dayProgress, isMine, ticketStatus, ticketsFor } from "./selectors";
import { PLACES, bellItems, placeOf, unreadBell, type Place } from "./places";
import { useNav } from "./nav";
import { CompanyButton } from "../console/intern/CompanyLink";
import a from "../internship/app.module.css";
import sh from "./shell.module.css";
import { allPlans, planFor } from "./days";

const ICON: Record<Place, typeof Home> = { today: Home, board: Ticket, code: Code2, team: Users, mywork: FolderKanban };

export default function Shell({ children, full = false }: { children: ReactNode; full?: boolean }) {
  const { state, dispatch, store } = useStore();
  const nav = useNav();
  // Demo: show any day as a sample intern who did the earlier days would see it. The intern's own
  // work is kept the first time and can be restored from the menu.
  const backupKey = `${STORAGE_KEY}:before-demo`;
  const hasBackup = () => { try { return Boolean(localStorage.getItem(backupKey)); } catch { return false; } };
  const showDay = (d: number) => {
    try { if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey, JSON.stringify(store.getState())); } catch { /* storage blocked: the demo still works */ }
    dispatch({ type: "replace", state: sampleState(d, Date.now(), { ai: state.ai, pacing: state.pacing }) });
    nav.go({ name: "today" });
  };
  const restoreOwn = () => {
    try {
      const raw = localStorage.getItem(backupKey);
      if (raw) { dispatch({ type: "replace", state: readState(raw) }); localStorage.removeItem(backupKey); }
    } catch { /* nothing to restore */ }
    nav.go({ name: "today" });
  };
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const hoveredAt = useRef(0);
  const plan = planFor(state, state.day);
  const here = placeOf(nav.view);

  useEffect(() => {
    if (!menu && !bell) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
      if (!bellRef.current?.contains(e.target as Node)) setBell(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setBell(false); } };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); };
  }, [menu, bell]);

  const urgent = ticketsFor(state).filter(t => t.priority === "Urgent" && ticketStatus(state, t.id) !== "done").length;
  const openTickets = ticketsFor(state).filter(t => ticketStatus(state, t.id) !== "done").length;
  const prAttention = state.prs.filter(pr => pr.status === "open" && ((pr.number === 57 && !pr.reviews.some(r => r.author === "intern")) || (isMine(pr) && pr.reviews.some(r => r.author === "mentor")))).length;
  const badge: Record<Place, string | number | null> = {
    today: null,
    board: urgent ? `${urgent} urgent` : openTickets || null,
    code: prAttention || null,
    team: state.unread.length || null,
    mywork: null,
  };
  const bellList = bellItems(state);
  const fresh = unreadBell(state);
  const prog = dayProgress(state, state.day);

  const goPlace = (id: Place) => { setMenu(false); nav.go(PLACES.find(x => x.id === id)!.view); };

  function exportWork() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `balesh-engineering-internship-day${state.day}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function importWork(file: File) {
    file.text().then(text => { dispatch({ type: "replace", state: readState(text) }); nav.toast("Workspace restored from file."); }).catch(() => nav.toast("That file could not be read."));
  }

  const placeButtons = (cls: string) => PLACES.map(pl => {
    const Icon = ICON[pl.id];
    return (
      <button key={pl.id} className={cls} aria-current={here === pl.id ? "page" : undefined} onClick={() => goPlace(pl.id)} data-tour={`nav-${pl.view.name}`}>
        <Icon size={16} aria-hidden="true" /><span>{cls === sh.bottomPlace ? pl.short : pl.label}</span>{badge[pl.id] ? <b>{cls === sh.bottomPlace && pl.id === "board" ? urgent || openTickets : badge[pl.id]}</b> : null}
      </button>
    );
  });

  return (
    <div className={sh.app}>
      <a className={a.skip} href="#workspace-main">Skip to the workspace</a>
      <header className={sh.top}>
        <div ref={menuRef} className={sh.brandWrap}
          onMouseEnter={() => { if (window.matchMedia("(hover: hover)").matches) { if (hoverTimer.current) window.clearTimeout(hoverTimer.current); if (!menu) hoveredAt.current = Date.now(); setMenu(true); } }}
          onMouseLeave={() => { if (window.matchMedia("(hover: hover)").matches) hoverTimer.current = window.setTimeout(() => setMenu(false), 220); }}>
          <button className={sh.brand} onClick={() => setMenu(v => (v && Date.now() - hoveredAt.current < 600 ? true : !v))} aria-label="Balesh menu" aria-expanded={menu}>
            <BaleshLogo size={30} /><span>Balesh</span><ChevronDown size={14} aria-hidden="true" />
          </button>
          {menu && (
            <div className={sh.menu} role="menu" aria-label="Balesh menu">
              <nav className={sh.menuPlaces} aria-label="Places">{placeButtons(sh.menuPlace)}</nav>
              <hr />
              <button role="menuitem" onClick={() => { setMenu(false); nav.go({ name: "handbook" }); }}><BookOpen size={16} />Handbook</button>
              <button role="menuitem" onClick={() => { setMenu(false); nav.play("kickoff"); }}><PlayCircle size={16} />Replay the kickoff</button>
              <button role="menuitem" onClick={() => { setMenu(false); nav.play("worked"); }}><PlayCircle size={16} />Replay your mentor&apos;s fix</button>
              <button role="menuitemcheckbox" aria-checked={Boolean(state.ai)} onClick={() => dispatch({ type: "ai", on: !state.ai })}><Sparkles size={16} />{state.ai ? "AI replies are on" : "AI replies are off"}</button>
              <hr />
              <small>Pace</small>
              <div className={sh.menuRow}>
                <button aria-pressed={state.pacing === "self"} onClick={() => dispatch({ type: "pacing", pacing: "self" })}>Next day after I clock out</button>
                <button aria-pressed={state.pacing === "calendar"} onClick={() => dispatch({ type: "pacing", pacing: "calendar" })}>One workday per real day</button>
              </div>
              <hr />
              <button role="menuitem" onClick={exportWork}><Download size={16} />Download my work (JSON)</button>
              <label role="menuitem"><Upload size={16} />Restore from a file<input type="file" accept="application/json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importWork(f); setMenu(false); }} /></label>
              {hasBackup() && <button role="menuitem" onClick={() => { setMenu(false); restoreOwn(); }}><RotateCcw size={16} />Restore my own work (leave the demo)</button>}
              <hr />
              <small>Demo: see any day as a sample intern</small>
              <div className={sh.menuDemo}><DemoDays day={state.day} days={DAYS.map(d => ({ day: d.day, title: d.title }))} onPick={d => { setMenu(false); showDay(d); }} /></div>
              <small>Preview controls (founders only)</small>
              <div className={sh.menuRow}>{allPlans(state).map(d => <button key={d.day} onClick={() => { dispatch({ type: "jump", day: d.day, now: Date.now() }); setMenu(false); nav.go({ name: "today" }); }}>Day {d.day}</button>)}</div>
              <button role="menuitem" onClick={() => { if (window.confirm("Start the internship again from day 1? This clears all work in this browser.")) { dispatch({ type: "replace", state: { ...initialState(Date.now()), welcomed: false } }); setMenu(false); nav.go({ name: "today" }); } }}><RotateCcw size={16} />Start over</button>
              <p className={sh.fine}>A workplace simulation. Every teammate is fictional, and your work stays in this browser. <Link href="/">Balesh home</Link></p>
            </div>
          )}
        </div>

        <nav className={sh.places} aria-label="Work areas">{placeButtons(sh.place)}</nav>

        <button className={sh.journey} onClick={() => nav.go({ name: "today" })} aria-label={`Journey, day ${state.day} of ${totalDays(state)}`} data-tour="day-label">
          <span className={sh.mono}>DAY {state.day}/{totalDays(state)}</span>
          <span className={sh.dots} aria-hidden="true">{allPlans(state).map(d => <i key={d.day} data-state={d.day < state.day || state.eod[d.day] ? "done" : d.day === state.day ? "now" : "later"} />)}</span>
          <span className={sh.weekday}>{plan.weekday}</span>
        </button>


        <CompanyButton />
        <div ref={bellRef} className={sh.bellWrap}>
          <button className={sh.icon} onClick={() => setBell(v => !v)} aria-label={`Notifications${fresh ? `, ${fresh} new` : ""}`} aria-expanded={bell}>
            <Bell size={18} />{fresh > 0 && <b>{fresh}</b>}
          </button>
          {bell && (
            <div className={sh.bell} role="dialog" aria-label="Notifications">
              <div className={sh.bellHead}><strong>Notifications</strong><button onClick={() => dispatch({ type: "room", patch: { bellRead: Date.now() } })}>Mark all read</button></div>
              {!bellList.length && <p className={sh.fine}>Nothing new yet.</p>}
              {bellList.map(b => (
                <button key={b.id} className={sh.bellItem} data-new={b.at > (state.room?.bellRead ?? 0)} onClick={() => { setBell(false); nav.go(b.go); }}>
                  <strong>{b.title}</strong><span>{b.body}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {!state.eod[state.day] && <button className={sh.end} onClick={() => nav.openEod()} data-tour="end-day">End my day<span>{prog.done}/{prog.total}</span></button>}
      </header>

      <main className={sh.main} id="workspace-main" tabIndex={-1} data-full={full}>{children}</main>
      <nav className={sh.bottom} aria-label="Places on this screen">{placeButtons(sh.bottomPlace)}</nav>
    </div>
  );
}
