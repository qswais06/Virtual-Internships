"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ExternalLink, LogIn, LogOut, PlayCircle, RotateCcw, X } from "lucide-react";
import BaleshLogo from "@/components/BaleshLogo";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { errorText, isNotEnabled } from "@/lib/db/rpc";
import { StoreContext, createServerStore, createStore, useConsole, useLiveIntern, useNow, type Store } from "./store";
import { loadConsole, myCohorts } from "./server";
import { INTERNSHIP_URL } from "./program";
import { allItems, cohortStats, dayLabel, daysOf, roleLabel, viewerOf } from "./metrics";
import type { ConsoleState } from "./types";
import { Button, Modal } from "./ui";
import AuthCard from "./AuthCard";
import { NavContext, type Nav, type Tab } from "./nav";
import Overview from "./views/Overview";
import Interns from "./views/Interns";
import Tasks from "./views/Tasks";
import Messages from "./views/Messages";
import Team from "./views/Team";
import InternPanel from "./views/InternPanel";
import TaskPanel from "./views/TaskPanel";
import Report from "./views/Report";
import Guide from "./guide/Guide";

// Root of the company console for a virtual internship (/dev/vi-console). One top bar, five
// places always in view, and details that open beside the page instead of on a new one.
//
// Two modes. Signed in as a member of a cohort, it shows that cohort from the server (switch
// between cohorts in the top bar). Otherwise it shows the sample preview, saved in this
// browser, with the intern working in this browser read live.

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "interns", label: "Interns" },
  { id: "tasks", label: "Tasks" },
  { id: "messages", label: "Messages" },
  { id: "team", label: "Team" },
];

const noop = () => () => {};

export default function ConsoleApp() {
  // Render only in the browser: the console reads the session, this browser's saved work and the clock.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return mounted ? <Root /> : <Skeleton />;
}

const Skeleton = () => <div className="emp min-h-dvh bg-muted" aria-busy="true" />;

export type Session = { kind: "sample"; email: string | null; note: string } | { kind: "server"; email: string; store: Store };

// Plays the console guide over a console of its own, on the sample cohort kept in memory.
// ?guide=1 opens it on load; ?guide=capture is for rendering it to a video.
const guideAccount: Account = { session: { kind: "sample", email: null, note: "" }, signIn: () => {}, signOut: () => {}, switchTo: () => {}, guide: () => {} };

function Root() {
  const [guide, setGuide] = useState<string | null>(() => new URLSearchParams(window.location.search).get("guide"));
  const closeGuide = useCallback(() => {
    const u = new URL(window.location.href);
    u.searchParams.delete("guide"); u.hash = "";
    window.history.replaceState(null, "", u);
    setGuide(null);
  }, []);
  if (guide) return <Guide capture={guide === "capture"} onDone={closeGuide}>{key => <Console key={key} account={guideAccount} demo />}</Guide>;
  return <Live onGuide={() => setGuide("1")} />;
}

function Live({ onGuide }: { onGuide: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const sampleStore = useMemo(() => createStore(), []);

  const detect = useCallback(async () => {
    const sb = createClient();
    const { data } = await sb.auth.getSession();
    const email = data.session?.user.email ?? null;
    if (!email) { setSession({ kind: "sample", email: null, note: "" }); return; }
    try {
      const mine = await myCohorts(sb);
      if (!mine.member.length) {
        const note = mine.intern.length
          ? `You are signed in as ${email}, an intern. This console is for company teams; your work is in the internship.`
          : `You are signed in as ${email}, but you are not on a cohort's team yet. Open the invite link your company sent you.`;
        setSession({ kind: "sample", email, note });
        return;
      }
      const wanted = new URLSearchParams(window.location.search).get("cohort");
      const pick = mine.member.find(c => c.id === wanted) ?? mine.member[0];
      const first = await loadConsole(sb, pick.id, mine.member);
      setSession({ kind: "server", email, store: createServerStore(pick.id, mine.member, first) });
    } catch (e) {
      // The server part is not switched on for this database: stay on the sample preview.
      setSession({ kind: "sample", email, note: isNotEnabled(e) ? "" : `Your cohort could not be loaded: ${errorText(e)}` });
    }
  }, []);
  // detect only sets state after awaiting the session, never synchronously.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void detect(); }, [detect]);

  if (!session) return <Skeleton />;
  const account: Account = {
    session,
    guide: onGuide,
    signIn: () => setSigningIn(true),
    signOut: async () => { await createClient().auth.signOut(); setSession(null); void detect(); },
    switchTo: (id: string) => { const u = new URL(window.location.href); u.searchParams.set("cohort", id); window.history.replaceState(null, "", u); setSession(null); void detect(); },
  };
  return (
    <StoreContext.Provider value={session.kind === "server" ? session.store : sampleStore}>
      <Console account={account} />
      {signingIn && (
        <Modal title="Sign in to your company's console" onClose={() => setSigningIn(false)} footer={<Button onClick={() => setSigningIn(false)}>Cancel</Button>}>
          <AuthCard account="employer" note="Use the account your company invited. New here? Open the invite link from your email first." onDone={() => { setSigningIn(false); setSession(null); void detect(); }} />
        </Modal>
      )}
    </StoreContext.Provider>
  );
}

type Account = { session: Session; signIn: () => void; signOut: () => void; switchTo: (id: string) => void; guide: () => void };

const companyMark = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";

const unreadIn = (state: ConsoleState) => Object.entries(state.messages).filter(([thread, list]) => list.some(m => m.from === "intern" && m.at > (state.read[thread] ?? 0))).length;

// demo: inside the guide. The sample cohort without the sample controls, and no intern from this browser.
function Console({ account, demo = false }: { account: Account; demo?: boolean }) {
  const { state, dispatch, error, clearError } = useConsole();
  const server = account.session.kind === "server";
  const browserIntern = useLiveIntern();
  const live = server || demo ? null : browserIntern;
  const now = useNow();
  const interns = useMemo(() => (live ? [live, ...state.interns] : state.interns), [live, state.interns]);
  const [tab, setTab] = useState<Tab>(() => {
    if (demo) return "overview";
    const hash = typeof window !== "undefined" ? (window.location.hash.slice(1) as Tab) : "overview";
    return TABS.some(t => t.id === hash) ? hash : "overview";
  });
  const [intern, setIntern] = useState<string | null>(null);
  const [task, setTask] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [thread, setThread] = useState<string>("all");

  const go = (t: Tab) => { setTab(t); if (!demo) window.history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); };
  const nav: Nav = {
    interns, now, go,
    openIntern: id => { setTask(null); setIntern(id); },
    openTask: id => { setIntern(null); setTask(id); },
    openReport: id => setReport(id),
    message: id => { setIntern(null); setTask(null); setThread(id); go("messages"); },
  };

  const viewer = viewerOf(state);
  const stats = cohortStats(state, interns, now);
  const counts: Partial<Record<Tab, number>> = { interns: interns.length, tasks: allItems(state).length, messages: unreadIn(state), team: state.members.length };
  const selectedIntern = interns.find(i => i.id === intern);
  const reportIntern = interns.find(i => i.id === report);

  return (
    <NavContext.Provider value={nav}>
      <div className={cn("emp min-h-dvh bg-muted text-[15px] text-foreground", report && "print:hidden")}>
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-16 w-full items-center gap-4 px-6 lg:px-10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-foreground text-[13px] font-semibold text-white" aria-hidden>{companyMark(state.company)}</span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold leading-tight">{state.company}</p>
              <p className="truncate text-[13px] text-muted-foreground">{state.program} · {state.cohort}</p>
            </div>
            <div className="flex-1" />
            {!demo && <Button size="sm" icon={PlayCircle} onClick={account.guide}>Watch the guide</Button>}
            {server || demo ? <>
              {(state.cohorts?.length ?? 0) > 1 && (
                <label className="hidden items-center gap-2 text-[13px] text-muted-foreground lg:flex">
                  Cohort
                  <select value={state.cohortId} onChange={e => account.switchTo(e.target.value)}
                    className="h-8 max-w-[220px] rounded-lg border border-border bg-surface px-2 text-[13px] font-medium text-foreground outline-none focus:border-brand">
                    {state.cohorts!.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
              )}
              <span className="hidden text-right text-[12.5px] leading-tight text-muted-foreground sm:block">
                <span className="block font-medium text-foreground">{viewer.name || account.session.email}</span>{roleLabel(viewer.role)}
              </span>
              {!demo && <Button size="sm" icon={LogOut} onClick={account.signOut}>Sign out</Button>}
            </> : <>
              <label className="hidden items-center gap-2 text-[13px] text-muted-foreground sm:flex">
                Viewing as
                <select value={state.viewer} onChange={e => dispatch({ type: "viewer", id: e.target.value })}
                  className="h-8 rounded-lg border border-border bg-surface px-2 text-[13px] font-medium text-foreground outline-none focus:border-brand">
                  {state.members.filter(m => m.status === "active").map(m => <option key={m.id} value={m.id}>{m.name} ({roleLabel(m.role)})</option>)}
                </select>
              </label>
              {account.session.email
                ? <Button size="sm" icon={LogOut} onClick={account.signOut}>Sign out</Button>
                : <Button size="sm" variant="primary" icon={LogIn} onClick={account.signIn}>Sign in</Button>}
            </>}
            <span className="hidden items-center gap-1.5 border-l border-border pl-3 text-[12px] text-muted-foreground md:flex"><BaleshLogo size={16} /> Powered by Balesh</span>
          </div>
          <div className="flex w-full items-end gap-4 overflow-x-auto px-6 lg:px-10">
            <nav className="flex gap-1" aria-label="Console">
              {TABS.map(t => (
                <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={tab === t.id ? "page" : undefined}
                  className={cn("inline-flex h-12 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-[15px] font-medium transition-colors",
                    tab === t.id ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  {t.label}
                  {counts[t.id] !== undefined && counts[t.id]! > 0 && (
                    <span className={cn("rounded-full px-1.5 text-[11.5px] tabular-nums", t.id === "messages" ? "bg-brand text-white" : "bg-secondary text-muted-foreground")}>{counts[t.id]}</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="flex-1" />
            <DayStrip state={state} />
          </div>
        </header>

        <main className={cn("w-full px-6 py-8 lg:px-10", demo && "pb-56")}>
          {!server && !demo && (
            <p className="mb-6 rounded-lg bg-brand/5 px-4 py-3 text-sm text-foreground">
              {account.session.kind === "sample" && account.session.note ? account.session.note : "Sample preview with invented interns."}
            </p>
          )}
          {viewer.role === "viewer" && (
            <p className="mb-6 rounded-lg bg-surface px-4 py-3 text-sm text-muted-foreground">You are a Viewer: you can see everything but not change it.</p>
          )}
          {tab === "overview" && <Overview stats={stats} />}
          {tab === "interns" && <Interns stats={stats} />}
          {tab === "tasks" && <Tasks />}
          {tab === "messages" && <Messages thread={thread} setThread={setThread} />}
          {tab === "team" && <Team />}
        </main>

        {!demo && <footer className="flex w-full flex-wrap items-center gap-4 px-6 pb-10 pt-4 text-[13px] text-muted-foreground lg:px-10">
          {server
            ? <p className="min-w-0 flex-1">Saved for your whole team.</p>
            : <p className="min-w-0 flex-1">Local preview. Changes stay in this browser.</p>}
          <Link href={INTERNSHIP_URL} target="_blank" className="inline-flex items-center gap-1 font-medium text-brand-dark hover:underline">Open the internship <ExternalLink className="h-3.5 w-3.5" /></Link>
          {!server && <Button size="sm" icon={RotateCcw} onClick={() => { if (window.confirm("Reset the console to the sample data? Your added interns, tasks, messages and reports here will be cleared.")) dispatch({ type: "reset", now: Date.now() }); }}>Reset sample data</Button>}
        </footer>}
      </div>

      {selectedIntern && <InternPanel intern={selectedIntern} onClose={() => setIntern(null)} />}
      {task && <TaskPanel id={task} onClose={() => setTask(null)} />}
      {reportIntern && <Report intern={reportIntern} onClose={() => setReport(null)} />}
      {error && (
        <div role="alert" className="emp fixed bottom-4 left-1/2 z-[100] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-foreground px-4 py-3 text-sm text-white shadow-xl print:hidden">
          <span>{error}</span>
          <button type="button" onClick={clearError} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-white/80 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" />Dismiss</button>
        </div>
      )}
    </NavContext.Provider>
  );
}

function DayStrip({ state }: { state: ConsoleState }) {
  return (
    <div className="flex shrink-0 items-center gap-3 pb-2.5" aria-label={`Day ${state.today} of ${daysOf(state)}`}>
      <span className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">Day {state.today} of {daysOf(state)}</span> · {dayLabel(state, state.today)}</span>
      <span className="flex gap-[3px]" aria-hidden>
        {Array.from({ length: daysOf(state) }, (_, i) => (
          <span key={i} className={cn("h-2 w-3.5 rounded-full", i + 1 < state.today ? "bg-brand" : i + 1 === state.today ? "bg-brand ring-2 ring-brand/25" : "bg-border")} />
        ))}
      </span>
    </div>
  );
}
