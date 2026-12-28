"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GitStep, GitView, StudentState } from "@/lib/sprint/types";
import type { Act } from "./mentor";

// The files on the student's own desk, and the commands that change them. What they type in the
// editor is saved by itself, always before a command runs.
type Said = { t: string; k?: "good" | "bad" | "dim" | "tip" | "cmd" };
const LOG = new Map<string, Said[]>(); // stays while they walk between the pages of the day
export type Desk = ReturnType<typeof useDesk>;
export function useDesk(s: StudentState, act: Act) {
  const git = s.git, [draft, setDraft] = useState<Record<string, string>>({}), timer = useRef<ReturnType<typeof setTimeout>>(undefined), dirty = useRef(new Map<string, string>()), [log, setLog] = useState<Said[]>(() => LOG.get(s.me.id) ?? []), [busy, setBusy] = useState(false);
  const flush = useCallback(async () => { clearTimeout(timer.current); const d = [...dirty.current]; dirty.current.clear(); for (const [file, code] of d) await act("edit", { file, code }); }, [act]);
  useEffect(() => () => { void flush(); }, [flush]);
  const write = useCallback((file: string, code: string) => { setDraft(d => ({ ...d, [file]: code })); dirty.current.set(file, code); clearTimeout(timer.current); timer.current = setTimeout(() => void flush(), 900); }, [flush]);
  const add = useCallback((l: Said[]) => setLog(o => { const n = [...o, ...l].slice(-160); LOG.set(s.me.id, n); return n; }), [s.me.id]);
  // the server may have changed the files, so what it has counts from here on
  const fresh = useCallback(() => setDraft({}), []);
  const run = useCallback(async (line: string) => {
    if (/^\s*clear\s*$/.test(line)) { LOG.delete(s.me.id); setLog([]); return null; }
    setBusy(true); add([{ t: line, k: "cmd" }]); await flush(); const v = await act("git", { line }), r = v?.result as { out: Said[]; did: string | null } | undefined;
    if (r) { add(r.out); setDraft({}); } else add([{ t: "That did not reach the server. Try once more.", k: "bad" }]); setBusy(false); return r?.did ?? null;
  }, [act, add, flush, s.me.id]);
  const files = useMemo(() => ({ ...(git?.files ?? {}), ...draft }), [git?.files, draft]);
  return useMemo(() => ({ files, write, run, flush, fresh, log, busy }), [files, write, run, flush, fresh, log, busy]);
}

export function Term({ git, desk, next, onRan, title = "Terminal" }: { git: GitView; desk: Desk; next: GitStep; onRan?: (did: string | null) => void; title?: string }) {
  const [t, setT] = useState(""), [back, setBack] = useState(-1), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), caret = useRef<number | null>(null), typed = desk.log.filter(l => l.k === "cmd").map(l => l.t).toReversed();
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [desk.log]);
  useEffect(() => { if (caret.current !== null) { input.current?.setSelectionRange(caret.current, caret.current); caret.current = null; } });
  // Tab finishes the word, like in a real terminal: the next step first, then branches and files
  const finish = () => {
    const want = next?.cmd.replace('"..."', '""'); if (want?.startsWith(t) && want !== t) { setT(want); caret.current = want.endsWith('""') ? want.length - 1 : want.length; return; }
    const w = t.split(" "), last = w.at(-1)!, pool = w.length < 2 ? ["git"] : w.length === 2 ? ["status", "switch", "add", "commit", "push", "pull", "fetch", "merge", "log", "diff", "restore", "branch", "help"] : [...git.heads, ...git.branches.map(b => b.name), ...Object.keys(git.files)], hit = [...new Set(pool)].filter(x => x.startsWith(last)); if (!last || !hit.length) return;
    let c = hit[0]; for (const h of hit) while (!h.startsWith(c)) c = c.slice(0, -1); setT([...w.slice(0, -1), hit.length === 1 ? `${c} ` : c].join(" "));
  };
  const go = async () => { const x = t.trim(); if (!x || desk.busy) return; setT(""); setBack(-1); const did = await desk.run(x); onRan?.(did); input.current?.focus(); };
  return <section className="term" aria-label={title}>
    <header><span>{title}</span><span className="where2">on branch <b>{git.on}</b></span></header>
    {next && <p className="tnext"><span>Next, type</span> <code>{next.cmd}</code> <span className="why3">{next.why}</span></p>}
    <div className="tlog" ref={box} role="log" aria-live="polite" onClick={() => { if (!window.getSelection()?.toString()) input.current?.focus(); }}>
      {!desk.log.length && <p className="dim">This is where you talk to git. Type a command and press Enter. Tab finishes it for you. Not sure? Type git help.</p>}
      {desk.log.map((l, i) => <p key={i} className={l.k ?? ""}>{l.k === "cmd" && <i>$ </i>}{l.t || " "}</p>)}</div>
    <form onSubmit={e => { e.preventDefault(); void go(); }}><label htmlFor={`t-${title}`}>$</label><input id={`t-${title}`} ref={input} aria-label="Type a git command" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => {
      if (e.key === "Tab" && !e.shiftKey && t) { e.preventDefault(); finish(); }
      if (e.key === "ArrowUp" && typed[back + 1]) { e.preventDefault(); setT(typed[back + 1]); setBack(back + 1); } if (e.key === "ArrowDown" && back >= 0) { e.preventDefault(); setT(back ? typed[back - 1] : ""); setBack(back - 1); }
    }} />{desk.busy && <span className="dim">working</span>}</form>
  </section>;
}
