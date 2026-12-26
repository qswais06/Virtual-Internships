"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Inbox, MessageCircle, PlayCircle, Users } from "lucide-react";
import Character from "../Character";
import type { View } from "./content/program";
import { createStore, StoreContext, useStore, type Store } from "./store";
import { NavContext, type Film, type Nav } from "./nav";
import Workspace from "./Workspace";
import Director from "./director/Director";
import Assistant from "../assistant/Assistant";
import { useSwatAssistant } from "./assistant";
import a from "./app.module.css";
import p from "./panel.module.css";

// Root of the local SWAT operations internship preview (/dev/workplace).

function Deliveries() {
  const { state, dispatch } = useStore();
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const due = state.pending.filter(pn => pn.dueAt !== undefined && pn.dueAt <= now).map(pn => pn.id);
      if (due.length) dispatch({ type: "deliver", ids: due, now });
    };
    const timer = window.setInterval(tick, 1500);
    return () => window.clearInterval(timer);
  }, [state.pending, dispatch]);
  return null;
}

function Welcome({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  return (
    <div className={a.welcome} role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className={a.welcomeCard}>
        <div className={a.welcomeFace}><Character name="manager" /></div>
        <div className={a.welcomeBody}>
          <p className={a.eyebrow}>Balesh · SWAT operations · Internship</p>
          <h1 id="welcome-title">Welcome to the team. Your first day starts now.</h1>
          <p>For the next ten workdays you are an operations intern on SWAT, Balesh&apos;s student squad program. You will help choose the businesses, build the squads and plan the first cohort, with real files, real decisions and people to ask.</p>
          <ul className={a.welcomeList}>
            <li><BookOpen size={16} />Six case studies of Amman food businesses, with the numbers behind them.</li>
            <li><MessageCircle size={16} />Your mentor, a senior analyst, to think things through with you.</li>
            <li><Inbox size={16} />Suhail and the business owners, who answer your requests.</li>
            <li><Users size={16} />Eighteen student applicants and seven possible squad leads in week two.</li>
          </ul>
          <div className={a.welcomeActions}>
            <button className={p.primary} onClick={onStart}><PlayCircle size={16} />Start with the kickoff (4 min)</button>
            <button className={p.secondary} onClick={onSkip}><CheckCircle2 size={16} />Skip, show me my desk</button>
          </div>
          <p className={a.fineprint}>A workplace simulation. The businesses, people and figures are fictional, written for training. Your work saves in this browser.</p>
        </div>
      </div>
    </div>
  );
}

function Live({ store, onPlay, initialView }: { store: Store; onPlay: (f: Film) => void; initialView: View }) {
  const { state, dispatch } = useStore();
  const [view, setView] = useState<View>(initialView);
  const [toast, setToast] = useState<string | null>(null);
  const [eodSignal, setEodSignal] = useState(0);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const go = useCallback((v: View) => {
    setView(v);
    requestAnimationFrame(() => { window.scrollTo({ top: 0 }); document.getElementById("workspace-main")?.focus({ preventScroll: true }); });
  }, []);
  const nav = useMemo<Nav>(() => ({
    view, go, play: onPlay, toast: setToast, demo: false,
    openEod: () => { setView({ name: "today" }); setEodSignal(n => n + 1); },
  }), [view, go, onPlay]);
  const helper = useSwatAssistant(state, nav, dispatch);

  return (
    <NavContext.Provider value={nav}>
      <Deliveries />
      <Workspace view={view} eodSignal={eodSignal} />
      {toast && <div className={a.toast} role="status">{toast}</div>}
      {state.welcomed && <Assistant adapter={helper} />}
      {!state.welcomed && store.persistent && (
        <Welcome onStart={() => { dispatch({ type: "welcome" }); onPlay("kickoff"); }} onSkip={() => dispatch({ type: "welcome" })} />
      )}
    </NavContext.Provider>
  );
}

export default function InternshipApp() {
  const [store] = useState(() => createStore({ persist: true }));
  const [film, setFilm] = useState<Film | null>(null);
  const [after, setAfter] = useState<View>({ name: "today" });
  const play = useCallback((f: Film) => setFilm(f), []);
  return (
    <StoreContext.Provider value={store}>
      {film
        ? <Director film={film} onDone={(watched, next) => { if (watched) store.dispatch({ type: "film", film }); setAfter(next ?? { name: "today" }); setFilm(null); }} />
        : <Live store={store} onPlay={play} initialView={after} />}
    </StoreContext.Provider>
  );
}
