"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, Building2, Check, CloudOff, Loader2, LogOut, Megaphone, RotateCcw, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { RpcError, errorText, isNotEnabled, rpc } from "@/lib/db/rpc";
import { StoreContext, readState, type CompanyTask, type State } from "../../tech/store";
import { internFromState } from "../live";
import AuthCard from "../AuthCard";
import { Button, Drawer, Modal } from "../ui";
import { ago } from "../metrics";
import { KindTag } from "../views/bits";
import TaskCard from "../views/TaskCard";
import { cleanSpec } from "../taskSpec";
import type { WorkKind } from "../types";

// The intern's side of the company console, inside the engineering internship.
//
//   * Join: an invite link (?join=<token>) asks the intern to sign in, then links their
//     account to the cohort. The server checks that the email matches the invite.
//   * Sync: while enrolled, a summary of the intern's work goes to the server two seconds
//     after each change, and the full workspace with it at most once a minute, and whenever
//     the day changes or a standup is sent. A browser that has less work than the server never overwrites it;
//     the intern can load their saved work instead.
//   * Inbox: the company's tasks and messages, in a panel from the top bar.

const ENROLL_KEY = "balesh:vi-enrollment:tech:v1";
const noopSubscribe = () => () => {};
const SNAPSHOT_EVERY = 60_000;
const MAX_SNAPSHOT = 3_500_000;

type Enrollment = { internId: string; cohortId: string; userId: string; company: string };
type InboxTask = { id: string; title: string; kind: WorkKind; day: number; brief: string; acceptance: string[]; done_day: number | null; spec: unknown; from: string };
type InboxMessage = { id: string; announcement: boolean; from_intern: boolean; from: string; text: string; at: number };
type Inbox = {
  cohort: { id: string; company: string; program: string; name: string; days?: number };
  tasks: InboxTask[];
  messages: InboxMessage[];
  read_at: number | null;
  synced: { day: number; done: number; at: number | null; has_workspace: boolean };
};
type Join = { stage: "signin" } | { stage: "working" } | { stage: "error"; text: string; email: string } | { stage: "done"; company: string };

type Company = {
  enrollment: Enrollment | null;
  inbox: Inbox | null;
  unread: number;
  savedAt: number;
  problem: string;
  behind: { serverDay: number; localDay: number; canRestore: boolean } | null;
  send: (text: string) => Promise<string | null>;
  markRead: () => void;
  restore: () => Promise<string | null>;
  panel: { tab: "messages" | "tasks"; task: string | null } | null;
  openPanel: (tab: "messages" | "tasks", task?: string | null) => void;
  closePanel: () => void;
};

const CompanyContext = createContext<Company | null>(null);
export const useCompany = () => useContext(CompanyContext);

function readEnrollment(userId: string): Enrollment | null {
  try {
    const e = JSON.parse(localStorage.getItem(ENROLL_KEY) ?? "null") as Enrollment | null;
    return e && e.userId === userId ? e : null;
  } catch { return null; }
}
const saveEnrollment = (e: Enrollment) => { try { localStorage.setItem(ENROLL_KEY, JSON.stringify(e)); } catch { /* storage blocked */ } };

// What the console reads: the intern's work without who they are (the server knows that).
function summaryOf(state: State) {
  const i = internFromState(state);
  return { day: i.day, status: i.status, items: i.items, help: i.help, standups: i.standups, requests: i.requests, notes: i.notes, threads: i.threads };
}
const doneCount = (s: ReturnType<typeof summaryOf>) => Object.values(s.items).filter(f => f.doneDay).length;

export function CompanyProvider({ children }: { children: ReactNode }) {
  const store = useContext(StoreContext);
  const sb = useMemo(() => createClient(), []);
  const [join, setJoin] = useState<Join | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [savedAt, setSavedAt] = useState(0);
  const [problem, setProblem] = useState("");
  const [behind, setBehind] = useState<Company["behind"]>(null);
  const [panel, setPanel] = useState<Company["panel"]>(null);
  const day = useSyncExternalStore(store?.subscribe ?? noopSubscribe, () => store?.getState().day ?? 1, () => 1);
  const inboxRef = useRef<Inbox | null>(null);
  useEffect(() => { inboxRef.current = inbox; }, [inbox]);
  const inboxReady = inbox !== null;

  // Join from an invite link, or find this account's enrollment.
  const start = useCallback(async () => {
    const token = new URLSearchParams(window.location.search).get("join");
    const { data } = await sb.auth.getSession();
    const user = data.session?.user;
    if (token) {
      if (!user) { setJoin({ stage: "signin" }); return; }
      setJoin({ stage: "working" });
      try {
        const r = await rpc<{ intern_id: string; cohort_id: string; company: string }>(sb, "vi_accept_intern_invite", { p_token: token });
        const e = { internId: r.intern_id, cohortId: r.cohort_id, userId: user.id, company: r.company };
        saveEnrollment(e);
        setEnrollment(e);
        setJoin({ stage: "done", company: r.company });
        const u = new URL(window.location.href);
        u.searchParams.delete("join");
        window.history.replaceState(null, "", u);
      } catch (err) {
        setJoin({ stage: "error", text: errorText(err), email: user.email ?? "" });
      }
      return;
    }
    if (!user) return;
    const saved = readEnrollment(user.id);
    if (saved) { setEnrollment(saved); return; }
    try {
      const mine = await rpc<{ intern: { id: string; cohort_id: string; company: string; track: string; status: string }[] }>(sb, "vi_my_cohorts");
      const it = mine.intern.find(x => x.track === "engineering");
      if (it) { const e = { internId: it.id, cohortId: it.cohort_id, userId: user.id, company: it.company }; saveEnrollment(e); setEnrollment(e); }
    } catch (err) { if (!isNotEnabled(err)) setProblem(errorText(err)); }
  }, [sb]);
  // start only sets state after awaiting the session, never synchronously.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void start(); }, [start]);

  const loadInbox = useCallback(async () => {
    if (!enrollment) return null;
    try {
      const next = await rpc<Inbox>(sb, "vi_intern_inbox", { p_intern: enrollment.internId });
      setInbox(next);
      if (store) {
        // Hand the company's tasks and the cohort's length to the workspace: it delivers each task
        // on its day (message, Board ticket, stop on the route) and opens extra days.
        const tasks: CompanyTask[] = next.tasks.map((t, i) => ({ id: t.id, code: `CO-${i + 1}`, title: t.title, kind: t.kind, day: t.day, summary: cleanSpec(t.spec)?.summary ?? "", doneDay: t.done_day }));
        const cur = store.getState().company;
        const days = Math.max(10, next.cohort.days ?? 10);
        if (JSON.stringify(cur?.tasks ?? []) !== JSON.stringify(tasks) || cur?.days !== days || cur?.name !== next.cohort.company) {
          store.dispatch({ type: "companySync", name: next.cohort.company, days, tasks, now: Date.now() });
        }
      }
      return next;
    } catch (err) {
      // The cohort or this intern's place in it is gone: forget the link instead of asking again.
      if (err instanceof RpcError && err.code === "42501") {
        try { localStorage.removeItem(ENROLL_KEY); } catch { /* storage blocked */ }
        setEnrollment(null); setInbox(null);
        return null;
      }
      setProblem(errorText(err)); return null;
    }
  }, [sb, enrollment, store]);

  useEffect(() => {
    if (!enrollment) return;
    const first = setTimeout(() => { void loadInbox(); }, 0);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void loadInbox(); }, 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") void loadInbox(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(first); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [enrollment, loadInbox]);

  // Send the intern's work after each change. Waits for the inbox so it knows how far the
  // server copy has got.
  useEffect(() => {
    if (!enrollment || !store || !inboxReady) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastSent = "";
    let lastSnapshot = 0;
    let lastEods = -1;
    let lastDay = -1;
    let stopped = false;
    const push = async () => {
      if (stopped) return;
      const state = store.getState();
      const summary = summaryOf(state);
      const synced = inboxRef.current?.synced;
      // This browser has less than the server: never overwrite it.
      if (synced && (synced.day > summary.day || synced.done > doneCount(summary))) {
        setBehind({ serverDay: synced.day, localDay: summary.day, canRestore: synced.has_workspace });
        return;
      }
      setBehind(null);
      const text = JSON.stringify(summary);
      const eods = Object.keys(state.eod).length;
      if (text === lastSent && eods === lastEods && state.day === lastDay) return;
      let snapshot: State | null = null;
      if (eods !== lastEods || state.day !== lastDay || Date.now() - lastSnapshot > SNAPSHOT_EVERY) {
        const raw = JSON.stringify(state);
        if (raw.length < MAX_SNAPSHOT) snapshot = state;
      }
      try {
        await rpc(sb, "vi_sync_progress", { p_intern: enrollment.internId, p_summary: summary, p_state: snapshot });
        lastSent = text;
        if (snapshot) { lastSnapshot = Date.now(); lastEods = eods; lastDay = state.day; }
        if (inboxRef.current) inboxRef.current = { ...inboxRef.current, synced: { ...inboxRef.current.synced, day: summary.day, done: doneCount(summary), has_workspace: inboxRef.current.synced.has_workspace || Boolean(snapshot) } };
        setSavedAt(Date.now());
        setProblem("");
      } catch (err) { setProblem(errorText(err)); }
    };
    const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { void push(); }, 2000); };
    schedule();
    const unsubscribe = store.subscribe(schedule);
    return () => { stopped = true; unsubscribe(); if (timer) clearTimeout(timer); };
  }, [enrollment, store, sb, inboxReady]);

  const value = useMemo<Company>(() => ({
    enrollment, savedAt, problem, behind, panel,
    // the intern sees a task only once its day has come, like every other piece of work.
    inbox: inbox && { ...inbox, tasks: inbox.tasks.filter(t => t.day <= day) },
    openPanel: (tab, task = null) => { setPanel({ tab, task }); void loadInbox(); },
    closePanel: () => setPanel(null),
    unread: inbox ? inbox.messages.filter(m => !m.from_intern && m.at > (inbox.read_at ?? 0)).length : 0,
    async send(text) {
      if (!enrollment) return "Join a cohort first.";
      try {
        await rpc(sb, "vi_send_message", { p_cohort: enrollment.cohortId, p_intern: enrollment.internId, p_body: text });
        await loadInbox();
        return null;
      } catch (err) { return errorText(err); }
    },
    markRead() {
      if (!enrollment || !inbox) return;
      const latest = Math.max(0, ...inbox.messages.map(m => m.at));
      if ((inbox.read_at ?? 0) >= latest) return;
      setInbox({ ...inbox, read_at: Date.now() });
      void rpc(sb, "vi_mark_read", { p_cohort: enrollment.cohortId, p_thread: enrollment.internId }).catch(() => { /* shown again on the next load */ });
    },
    async restore() {
      if (!enrollment || !store) return "Join a cohort first.";
      try {
        const r = await rpc<{ state: unknown }>(sb, "vi_my_workspace", { p_intern: enrollment.internId });
        if (!r.state) return "There is no saved workspace yet.";
        const restored = readState(JSON.stringify(r.state));
        // The loaded copy becomes the starting point: syncing carries on from it.
        const s = summaryOf(restored);
        if (inboxRef.current) inboxRef.current = { ...inboxRef.current, synced: { ...inboxRef.current.synced, day: s.day, done: doneCount(s) } };
        store.dispatch({ type: "replace", state: restored });
        setBehind(null);
        return null;
      } catch (err) { return errorText(err); }
    },
  }), [enrollment, inbox, day, savedAt, problem, behind, panel, sb, loadInbox, store]);

  return (
    <CompanyContext.Provider value={value}>
      {children}
      {join && join.stage !== "working" && <JoinModal join={join} onClose={() => setJoin(null)} onSignedIn={() => { void start(); }} onSignOut={async () => { await sb.auth.signOut(); setJoin({ stage: "signin" }); }} />}
      {join?.stage === "working" && <Modal title="Joining your company's internship" onClose={() => {}} footer={null}><p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> One moment</p></Modal>}
    </CompanyContext.Provider>
  );
}

function JoinModal({ join, onClose, onSignedIn, onSignOut }: { join: Join; onClose: () => void; onSignedIn: () => void; onSignOut: () => void }) {
  if (join.stage === "done") return (
    <Modal title={`You joined ${join.company}`} onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Start working</Button>}>
      <p>{join.company}&apos;s team now sees your work in this internship: your tickets, reviews, documents, daily updates and how you use the mentor.</p>
      <p className="text-muted-foreground">Their tasks and messages are under <strong className="text-foreground">Company</strong> in the top bar.</p>
    </Modal>
  );
  if (join.stage === "error") return (
    <Modal title="This invite did not work" onClose={onClose} footer={<><Button onClick={onClose}>Close</Button><Button icon={LogOut} onClick={onSignOut}>Use another account</Button></>}>
      <p className="text-brand-danger-ink" role="alert">{join.text}</p>
      <p className="text-muted-foreground">Signed in as {join.email}.</p>
    </Modal>
  );
  return (
    <Modal title="Join your company's internship" onClose={onClose} footer={<Button onClick={onClose}>Not now</Button>}>
      <AuthCard account="student" note="Sign in or create an account with the email your invite was sent to. Your work here will be shared with the company's team." onDone={onSignedIn} />
    </Modal>
  );
}

// ── The top bar button and its panel

export function CompanyButton() {
  const company = useContext(CompanyContext);
  if (!company?.enrollment) return null;
  const warn = Boolean(company.behind || company.problem);
  const openTasks = company.inbox?.tasks.filter(t => !t.done_day).length ?? 0;
  return (
    <>
      <button type="button" onClick={() => company.openPanel(company.unread || !openTasks ? "messages" : "tasks")} aria-label={`Company${company.unread ? `, ${company.unread} new messages` : ""}${openTasks ? `, ${openTasks} open tasks` : ""}`}
        className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-sm font-medium text-foreground hover:bg-muted">
        <Building2 className="h-4 w-4" aria-hidden /> Company
        {company.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white">{company.unread}</span>}
        {openTasks > 0 && <span className="text-[12px] text-muted-foreground">{openTasks} {openTasks === 1 ? "task" : "tasks"}</span>}
        {warn && !company.unread && <span className="h-2 w-2 rounded-full bg-brand-warn" aria-hidden />}
      </button>
      {company.panel && <CompanyPanel key={`${company.panel.tab}-${company.panel.task}`} company={company} initialTab={company.panel.tab} initialTask={company.panel.task} onClose={company.closePanel} />}
    </>
  );
}

function CompanyPanel({ company, onClose, initialTab, initialTask }: { company: Company; onClose: () => void; initialTab: "messages" | "tasks"; initialTask: string | null }) {
  const { inbox, enrollment } = company;
  const [tab, setTab] = useState<"messages" | "tasks">(initialTab);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [openTask, setOpenTask] = useState<string | null>(initialTask);
  const store = useContext(StoreContext);
  const [appliedTasks, setAppliedTasks] = useState<string[]>(() => store?.getState().company?.applied ?? []);
  const end = useRef<HTMLDivElement>(null);
  const open = inbox?.tasks.filter(t => !t.done_day).length ?? 0;
  const { markRead } = company;

  useEffect(() => { if (tab === "messages") markRead(); }, [tab, markRead, inbox?.messages.length]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [tab, inbox?.messages.length]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    const err = await company.send(body);
    setSending(false);
    if (err) setError(err); else setText("");
  };

  return (
    <Drawer onClose={onClose}
      title={<div><p className="text-xl font-semibold">{inbox?.cohort.company ?? enrollment?.company}</p><p className="text-muted-foreground">{inbox ? `${inbox.cohort.program} · ${inbox.cohort.name}` : "Loading"}</p></div>}>
      <div className="space-y-6">
        {company.behind ? (
          <div className="space-y-3 rounded-lg bg-brand-warn/10 px-4 py-3">
            <p className="flex items-center gap-2 font-medium text-brand-warn-ink"><CloudOff className="h-4 w-4" /> Saving is paused in this browser</p>
            <p>Your company has your work up to day {company.behind.serverDay}, but this browser is on day {company.behind.localDay}. Saving here would overwrite it.</p>
            {company.behind.canRestore
              ? <Button variant="primary" icon={RotateCcw} disabled={restoring} onClick={async () => {
                  if (!window.confirm("Load your saved work into this browser? What is in this browser now will be replaced.")) return;
                  setRestoring(true); const err = await company.restore(); setRestoring(false); if (err) setError(err);
                }}>Load my saved work</Button>
              : <p className="text-muted-foreground">Open the internship in the browser where you worked.</p>}
          </div>
        ) : company.problem ? (
          <p className="flex items-center gap-2 text-brand-danger-ink"><CloudOff className="h-4 w-4" /> {company.problem}</p>
        ) : (
          <p className="flex items-center gap-2 text-muted-foreground"><Check className="h-4 w-4 text-brand-success-ink" /> Your work is shared with this team{company.savedAt ? `, saved ${ago(company.savedAt).toLowerCase()}` : ""}.</p>
        )}

        <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Company">
          {([["messages", "Messages", company.unread], ["tasks", "Tasks", open]] as const).map(([id, label, n]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={cn("-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-3 font-medium", tab === id ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {label}{n > 0 && <span className="text-sm text-muted-foreground">{n}</span>}
            </button>
          ))}
        </div>

        {!inbox && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading</p>}

        {inbox && tab === "messages" && (
          <div className="space-y-4">
            <div className="space-y-3">
              {inbox.messages.length === 0 && <p className="text-muted-foreground">No messages yet. You can write to the team here.</p>}
              {inbox.messages.map(m => (
                <div key={m.id} className={cn("flex", m.from_intern ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[80%] rounded-xl px-4 py-3", m.from_intern ? "bg-brand text-white" : "bg-muted")}>
                    <p className={cn("mb-1 flex items-center gap-1.5 text-xs font-medium", m.from_intern ? "text-white/80" : "text-muted-foreground")}>
                      {m.announcement && <Megaphone className="h-3 w-3" aria-label="To everyone" />}{m.from} · {ago(m.at)}
                    </p>
                    <p className="whitespace-pre-wrap leading-6">{m.text}</p>
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
            <div className="flex items-end gap-2">
              <label className="flex-1">
                <span className="sr-only">Message to the team</span>
                <textarea value={text} onChange={e => setText(e.target.value)} rows={2} placeholder="Write to the team"
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                  className="w-full resize-none rounded-lg border border-border bg-surface px-3.5 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
              </label>
              <Button variant="primary" icon={sending ? Loader2 : Send} onClick={() => void send()} disabled={!text.trim() || sending}>Send</Button>
            </div>
            {error && <p className="text-brand-danger-ink" role="alert">{error}</p>}
          </div>
        )}

        {inbox && tab === "tasks" && (
          inbox.tasks.length === 0 ? <p className="text-muted-foreground">No tasks from the company yet.</p> : openTask ? (() => {
            const t = inbox.tasks.find(x => x.id === openTask);
            if (!t) return null;
            const spec = cleanSpec(t.spec);
            const applied = appliedTasks.includes(t.id);
            return (
              <div className="space-y-5">
                <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => setOpenTask(null)}>All tasks</Button>
                {t.done_day && <p className="flex items-center gap-1.5 font-medium text-brand-success-ink"><Check className="h-4 w-4" /> Marked done by the team</p>}
                {spec
                  ? <TaskCard spec={spec} day={t.day} from={t.from} filesApplied={applied} onApplyFiles={() => {
                      if (!store) return;
                      store.dispatch({ type: "companyFiles", task: t.id, title: spec.title, from: t.from, files: spec.files.map(f => ({ path: f.path, content: f.content })), at: Date.now() });
                      setAppliedTasks(a => [...a, t.id]);
                    }} />
                  : <div className="space-y-2">
                      <p className="text-lg font-semibold">{t.title}</p>
                      {t.brief && <p className="whitespace-pre-wrap">{t.brief}</p>}
                      {t.acceptance.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{t.acceptance.map(a => <li key={a}>{a}</li>)}</ul>}
                    </div>}
                {!t.done_day && <Button icon={Send} onClick={() => { setText(`Work for "${t.title}": `); setOpenTask(null); setTab("messages"); }}>Send my work for this</Button>}
              </div>
            );
          })() : (
            <ul className="divide-y divide-border">
              {inbox.tasks.map(t => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpenTask(t.id)} className="flex w-full flex-wrap items-center gap-2.5 py-4 text-left">
                    <KindTag kind={t.kind} />
                    <span className="min-w-0 flex-1 font-medium">{t.title}</span>
                    {t.done_day ? <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-success-ink"><Check className="h-4 w-4" /> Done</span> : <span className="text-sm text-muted-foreground">Due day {t.day}</span>}
                    <span className="text-sm font-medium text-brand-dark">Open</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </Drawer>
  );
}

// On the intern's Today page: the company's open tasks, one line each, so they are found
// where the day's work is planned (not only behind the Company button).
export function CompanyTasksCard() {
  const company = useContext(CompanyContext);
  const tasks = company?.inbox?.tasks ?? [];
  if (!company?.enrollment || !tasks.length) return null;
  const open = tasks.filter(t => !t.done_day);
  return (
    <section aria-label="From your company" className="rounded-2xl border border-border bg-surface px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">From {company.inbox?.cohort.company ?? company.enrollment.company}</h2>
        <span className="text-sm text-muted-foreground">{open.length ? `${open.length} open` : "All done"}{tasks.length > open.length ? ` · ${tasks.length - open.length} done` : ""}</span>
      </div>
      <ul className="mt-2 divide-y divide-border">
        {(open.length ? open : tasks).map(t => (
          <li key={t.id}>
            <button type="button" onClick={() => company.openPanel("tasks", t.id)} className="flex w-full flex-wrap items-center gap-2.5 py-3 text-left">
              <KindTag kind={t.kind} />
              <span className="min-w-0 flex-1 font-medium">{t.title}</span>
              {t.done_day ? <span className="inline-flex items-center gap-1 text-sm text-brand-success-ink"><Check className="h-4 w-4" /> Done</span> : <span className="text-sm text-muted-foreground">Due day {t.day}</span>}
              <span className="text-sm font-medium text-brand-dark">Open</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
