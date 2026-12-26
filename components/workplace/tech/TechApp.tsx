"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BookOpen, CheckCircle2, Code2, GitPullRequest, MessageCircle, PlayCircle, Siren } from "lucide-react";
import Character from "../Character";
import type { Film, View } from "./content/program";
import { createStore, StoreContext, useStore, type Store } from "./store";
import { NavContext, type Nav } from "./nav";
import { Sandbox } from "./runtime/sandbox";
import Workspace from "./Workspace";
import Director from "./director/Director";
import Assistant from "../assistant/Assistant";
import { useTechAssistant } from "./assistant";
import { CompanyProvider } from "../console/intern/CompanyLink";
import a from "../internship/app.module.css";
import p from "../internship/panel.module.css";

// Root of the local engineering internship preview (/dev/tech-internship).

function Deliveries() {
  const { state, dispatch } = useStore();
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const due = state.pending.filter(x => x.dueAt !== undefined && x.dueAt <= now).map(x => x.id);
      if (due.length) dispatch({ type: "deliver", ids: due, now });
    };
    const timer = window.setInterval(tick, 1000);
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
          <p className={a.eyebrow}>Balesh · Engineering · Internship</p>
          <h1 id="welcome-title">Welcome to the team. Your first day starts now.</h1>
          <p>For the next ten workdays you&apos;re an engineer on Balesh&apos;s team, working in a copy of the student app that thousands of students in Jordan use. Real bugs, real reviews, one bad morning in production.</p>
          <ul className={a.welcomeList}>
            <li><Code2 size={16} />A real codebase: you fix bugs, write tests and ship features in it.</li>
            <li><GitPullRequest size={16} />Every change goes through a pull request, CI and a review from your mentor.</li>
            <li><MessageCircle size={16} />A team to ask: Salma, Qais and Suhail, each with what you need.</li>
            <li><Siren size={16} />An incident in week two, and a teammate&apos;s half finished work to take over.</li>
          </ul>
          <div className={a.welcomeActions}>
            <button className={p.primary} onClick={onStart}><PlayCircle size={16} />Start with the kickoff (4 min)</button>
            <button className={p.secondary} onClick={onSkip}><CheckCircle2 size={16} />Skip, show me my desk</button>
          </div>
          <p className={a.fineprint}><BookOpen size={12} style={{ verticalAlign: -1 }} /> A workplace simulation. The code is a trimmed copy of the student app, and every teammate is fictional. Your work saves in this browser.</p>
        </div>
      </div>
    </div>
  );
}

function useSandbox() {
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  useEffect(() => {
    const box = new Sandbox();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSandbox(box);
    return () => box.dispose();
  }, []);
  return sandbox;
}

function Live({ store, onPlay, initialView }: { store: Store; onPlay: (f: Film) => void; initialView: View }) {
  const { state, dispatch } = useStore();
  const sandbox = useSandbox();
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
    view, go, play: onPlay, toast: setToast, demo: false, sandbox,
    openEod: () => { setView({ name: "today" }); setEodSignal(n => n + 1); },
  }), [view, go, onPlay, sandbox]);
  const helper = useTechAssistant(state, nav, dispatch);

  return (
    <NavContext.Provider value={nav}>
      <Deliveries />
      <Workspace view={view} eodSignal={eodSignal} />
      {toast && <div className={a.toast} role="status">{toast}</div>}
      {/* The mentor waits bottom right instead of taking room in the top bar. */}
      {state.welcomed && <Assistant adapter={helper} />}
      {!state.welcomed && store.persistent && <Welcome onStart={() => { dispatch({ type: "welcome" }); onPlay("kickoff"); }} onSkip={() => dispatch({ type: "welcome" })} />}
    </NavContext.Provider>
  );
}

const noop = () => () => {};
// ?film=company plays the company tour on load; &capture=1 is for rendering it to a video.
const urlFilm = () => { const q = new URLSearchParams(window.location.search); return q.get("film") === "company" ? (q.get("capture") === "1" ? "capture" : "play") : ""; };

export default function TechApp() {
  const [store] = useState(() => createStore({ persist: true }));
  const fromUrl = useSyncExternalStore(noop, urlFilm, () => "");
  const [urlDone, setUrlDone] = useState(false);
  const [chosen, setFilm] = useState<Film | null>(null);
  const film: Film | null = chosen ?? (fromUrl && !urlDone ? "company" : null);
  const [after, setAfter] = useState<View>({ name: "today" });
  const play = useCallback((f: Film) => setFilm(f), []);
  return (
    <StoreContext.Provider value={store}>
      {/* Links this workspace to a company cohort when the intern joined one (see console/intern). */}
      <CompanyProvider>
        {film
          ? <Director film={film} capture={!chosen && fromUrl === "capture"} onDone={(watched, next) => { if (watched && film !== "company") store.dispatch({ type: "film", film }); setAfter(next ?? { name: "today" }); setFilm(null); setUrlDone(true); }} />
          : <Live store={store} onPlay={play} initialView={after} />}
      </CompanyProvider>
    </StoreContext.Provider>
  );
}
