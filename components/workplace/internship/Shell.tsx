"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Check, ClipboardCheck, Download, FolderKanban, Home, Inbox, ListChecks, Menu, MoreHorizontal, PlayCircle, RotateCcw, Rocket, Sparkles, Upload, UserRoundSearch, Users } from "lucide-react";
import BaleshLogo from "@/components/BaleshLogo";
import Avatar from "./ui/Avatar";
import { DAYS, type View } from "./content/program";
import { STORAGE_KEY, initialState, readState, useStore } from "./store";
import { sampleState } from "./demo";
import DemoDays from "../DemoDays";
import { dayProgress } from "./selectors";
import { useNav } from "./nav";
import a from "./app.module.css";
import p from "./panel.module.css";

type Item = { view: View["name"]; label: string; icon: typeof Home; from: number; badge?: number };

export default function Shell({ children }: { children: ReactNode }) {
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
  const [sideOpen, setSideOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const plan = DAYS[state.day - 1];
  const unread = state.unread.length;

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [menu]);

  const items: Item[] = [
    { view: "today", label: "Today", icon: Home, from: 1 },
    { view: "library", label: "Case library", icon: BookOpen, from: 1 },
    { view: "messages", label: "Messages", icon: Inbox, from: 1, badge: unread },
  ];
  const deliverables: Item[] = [
    { view: "shortlist", label: "Host shortlist", icon: ListChecks, from: 5 },
    { view: "squads", label: "Squad builder", icon: Users, from: 6 },
    { view: "leads", label: "Squad leads", icon: UserRoundSearch, from: 8 },
    { view: "kickoff", label: "Kickoff briefs", icon: Rocket, from: 9 },
    { view: "final", label: "Cohort 1 plan", icon: ClipboardCheck, from: 10 },
  ];
  const current = nav.view.name;
  const go = (v: View["name"]) => { setSideOpen(false); nav.go({ name: v } as View); };

  function exportWork() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `swat-internship-day${state.day}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function importWork(file: File) {
    file.text().then(text => {
      const next = readState(text);
      dispatch({ type: "replace", state: next });
      nav.toast("Workspace restored from file.");
    }).catch(() => nav.toast("That file could not be read."));
  }

  const navButton = (item: Item) => {
    const locked = state.day < item.from;
    return (
      <button key={item.view} className={a.navItem} aria-current={current === item.view || (item.view === "library" && (current === "doc" || current === "brief")) ? "page" : undefined} disabled={locked} onClick={() => go(item.view)} data-tour={`nav-${item.view}`}>
        <item.icon size={17} />{item.label}
        {locked ? <em>Day {item.from}</em> : item.badge ? <b>{item.badge}</b> : null}
      </button>
    );
  };

  return (
    <div className={a.app}>
      <a className={a.skip} href="#workspace-main">Skip to the workspace</a>
      <aside className={a.sidebar} data-open={sideOpen} aria-label="Workspace">
        <Link href="/" className={a.brand} aria-label="Balesh home"><BaleshLogo size={34} /><span><strong>SWAT Operations</strong><small>Internship workspace</small></span></Link>
        <nav className={a.nav} aria-label="Work areas">
          {items.map(navButton)}
          <div className={a.navGroup}>Your deliverables</div>
          <div data-tour="nav-deliverables" style={{ display: "grid", gap: 2 }}>{deliverables.map(navButton)}</div>
          <div className={a.navGroup}>Record</div>
          {navButton({ view: "mywork", label: "My work", icon: FolderKanban, from: 1 })}
        </nav>
        <div className={a.sideFoot}>
          <button className={a.mentorCard} onClick={() => go("library")} data-tour="side-mentor">
            <Avatar person="mentor" size={40} />
            <span><strong>Your mentor</strong><small>Open any case to think it through with him.</small></span>
          </button>
          <p className={a.simTag}>Simulation. Businesses, people and figures are fictional; your work stays in this browser.</p>
        </div>
      </aside>

      <header className={a.topbar}>
        <button className={p.iconButton} data-mobile-menu onClick={() => setSideOpen(v => !v)} aria-label="Open navigation"><Menu size={18} /></button>
        <div className={a.dayLabel} data-tour="day-label">
          <small>Week {plan.week} · {plan.weekday}</small>
          <strong>Day {state.day} of 10: {plan.title}</strong>
        </div>
        <DemoDays day={state.day} days={DAYS.map(d => ({ day: d.day, title: d.title }))} onPick={showDay} />
        <div className={a.dayDots} aria-label={`Day ${state.day} of 10`}>
          {DAYS.map(d => <span key={d.day} data-state={d.day < state.day ? "done" : d.day === state.day ? "now" : "todo"} title={`Day ${d.day}: ${d.title}`} />).flatMap((el, i) => i === 4 ? [el, <i key="gap" />] : [el])}
        </div>
        <div className={a.topActions}>
          <span className={a.saved}><Check size={13} />{store.notice() || "Saved in this browser"}</span>
          <button className={p.ghost} onClick={() => dispatch({ type: "ai", on: !state.ai })} title="AI replies for your mentor, your manager and the team" aria-pressed={Boolean(state.ai)}><Sparkles size={15} />{state.ai ? "AI on" : "AI off"}</button>
          {!state.eod[state.day] && <button className={p.secondary} onClick={() => nav.openEod()} data-tour="end-day">End my day ({dayProgress(state, state.day).done}/{dayProgress(state, state.day).total})</button>}
          <div ref={menuRef} style={{ position: "relative" }}>
            <button className={p.iconButton} onClick={() => setMenu(v => !v)} aria-label="More options" aria-expanded={menu}><MoreHorizontal size={18} /></button>
            {menu && (
              <div className={a.menu} role="menu">
                <button role="menuitem" onClick={() => { setMenu(false); nav.play("kickoff"); }}><PlayCircle size={16} />Replay the kickoff</button>
                <button role="menuitem" onClick={() => { setMenu(false); nav.play("worked"); }}><PlayCircle size={16} />Replay your mentor&apos;s worked case</button>
                <hr />
                <small>Pace</small>
                <div className={a.menuRow}>
                  <button aria-pressed={state.pacing === "self"} style={state.pacing === "self" ? { background: "#0C1B2A", color: "#fff" } : undefined} onClick={() => dispatch({ type: "pacing", pacing: "self" })}>Next day after I clock out</button>
                  <button aria-pressed={state.pacing === "calendar"} style={state.pacing === "calendar" ? { background: "#0C1B2A", color: "#fff" } : undefined} onClick={() => dispatch({ type: "pacing", pacing: "calendar" })}>One workday per real day</button>
                </div>
                <hr />
                <button role="menuitem" onClick={exportWork}><Download size={16} />Download my work (JSON)</button>
                <label role="menuitem"><Upload size={16} />Restore from a file<input type="file" accept="application/json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importWork(f); setMenu(false); }} /></label>
                <hr />
                {hasBackup() && <button role="menuitem" onClick={() => { setMenu(false); restoreOwn(); }}><RotateCcw size={16} />Restore my own work (leave the demo)</button>}
                <small>Preview controls (founders only)</small>
                <div className={a.menuRow}>{DAYS.map(d => <button key={d.day} onClick={() => { dispatch({ type: "jump", day: d.day, now: Date.now() }); setMenu(false); nav.go({ name: "today" }); }}>Day {d.day}</button>)}</div>
                <button role="menuitem" onClick={() => { if (window.confirm("Start the internship again from Day 1? This clears all work in this browser.")) { dispatch({ type: "replace", state: { ...initialState(Date.now()), welcomed: false } }); setMenu(false); nav.go({ name: "today" }); } }}><RotateCcw size={16} />Start over</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className={a.main} id="workspace-main" tabIndex={-1}>{children}</main>
    </div>
  );
}
