"use client";
import { Fragment, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { diffLines, hunks, stats } from "../lib/diff";
import { highlight, langOf } from "../lib/highlight";
import { authorName } from "../content/people";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import { newId, useStore, type PR, type Thread, type ThreadKind } from "../store";
import { useCtx } from "../hooks";
import { replyInThread } from "../actions";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

const KINDS: { k: ThreadKind; label: string }[] = [
  { k: "blocking", label: "Blocking" }, { k: "suggestion", label: "Suggestion" }, { k: "question", label: "Question" }, { k: "nit", label: "Nit" }, { k: "praise", label: "Praise" },
];
const kindClass = (k: ThreadKind) => (k === "blocking" ? s.tagRed : k === "praise" ? s.tagGreen : k === "question" ? s.tagBlue : k === "nit" ? "" : s.tagAmber);

function Code({ text, path }: { text: string; path: string }) {
  const toks = highlight(text, langOf(path))[0] ?? [];
  return <>{toks.map((t, i) => <span key={i} className={t.k === "plain" ? undefined : s[`t-${t.k}`]} style={t.k === "com" ? { color: "#6A7F8E" } : t.k === "str" ? { color: "#2E7D32" } : t.k === "kw" ? { color: "#7B1FA2" } : t.k === "fn" ? { color: "#1565C0" } : t.k === "num" || t.k === "lit" ? { color: "#C2410C" } : t.k === "regex" ? { color: "#9A6700" } : undefined}>{t.s}</span>)}</>;
}

export function ThreadBox({ pr, thread, canReply }: { pr: PR; thread: Thread; canReply: boolean }) {
  const { dispatch } = useStore();
  const ctx = useCtx();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const items = [{ id: thread.id, author: thread.author, body: thread.body, mode: undefined as undefined | string }, ...thread.replies.map(r => ({ id: r.id, author: r.author, body: r.body, mode: r.mode as string | undefined }))];
  return (
    <div className={s.thread} data-resolved={thread.resolved ? "true" : undefined}>
      {items.map((it, i) => (
        <div key={it.id} className={s.threadItem}>
          <div className={s.threadMeta}>
            <Person id={it.author} size={20} /><b>{authorName(it.author)}</b>
            {i === 0 && <span className={`${s.tag} ${kindClass(thread.kind)}`}>{KINDS.find(k => k.k === thread.kind)?.label}</span>}
            {i === 0 && thread.draft && <span className={`${s.tag} ${s.tagPurple}`}>Draft, not sent yet</span>}
            {it.mode === "guide" && it.author !== "intern" && <span className={s.muted}>written guidance</span>}
            {i === 0 && thread.resolved && <span className={`${s.tag} ${s.tagGreen}`}><CheckCircle2 size={11} />Resolved</span>}
          </div>
          <Rich text={it.body} />
        </div>
      ))}
      {thread.draft && thread.author === "intern" && (
        <div className={s.threadFoot}><div className={s.row}>
          <button className={p.ghost} onClick={() => dispatch({ type: "threadRemove", number: pr.number, thread: thread.id })}>Delete draft</button>
        </div></div>
      )}
      {!thread.draft && canReply && (
        <div className={s.threadFoot}>
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder={thread.author === "intern" ? "Add to your comment" : "Reply: change the code, or explain why not"} aria-label="Reply to this comment" dir="auto" />
          <div className={s.row}>
            <button className={p.primary} disabled={!text.trim() || busy} onClick={async () => { setBusy(true); const body = text.trim(); setText(""); await replyInThread(ctx, pr.number, thread.id, body); setBusy(false); }}>Reply</button>
            <button className={p.ghost} onClick={() => dispatch({ type: "resolve", number: pr.number, thread: thread.id, resolved: !thread.resolved })}>{thread.resolved ? "Unresolve" : "Resolve"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Composer({ onSave, onCancel, reviewing }: { onSave: (body: string, kind: ThreadKind) => void; onCancel: () => void; reviewing: boolean }) {
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<ThreadKind>("suggestion");
  return (
    <div className={s.thread}>
      <div className={s.threadFoot}>
        <div className={s.kindPick} role="group" aria-label="Kind of comment">{KINDS.map(k => <button key={k.k} aria-pressed={kind === k.k} onClick={() => setKind(k.k)}>{k.label}</button>)}</div>
        <textarea autoFocus value={body} onChange={e => setBody(e.target.value)} placeholder="What could go wrong here, and what would you suggest?" aria-label="Review comment" dir="auto" />
        <div className={s.row}>
          <button className={p.primary} disabled={!body.trim()} onClick={() => onSave(body.trim(), kind)}>{reviewing ? "Add to review" : "Comment"}</button>
          <button className={p.ghost} onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// Changed files with line numbers, review threads under the lines they belong to, and (when
// reviewing a teammate's pull request) a "+" on every line to start a comment.
export default function DiffView({ pr, reviewing, canReply }: { pr: PR; reviewing: boolean; canReply: boolean }) {
  const { dispatch } = useStore();
  const [composer, setComposer] = useState<{ path: string; line: number } | null>(null);
  const paths = Object.keys(pr.head).sort();
  return (
    <div data-tour="diff">
      {paths.map(path => {
        const lines = diffLines(pr.base[path], pr.head[path]);
        const st = stats(pr.base[path], pr.head[path]);
        const current = (pr.head[path] ?? "").split("\n");
        const outdated = (t: Thread) => t.quote !== undefined && current[t.line - 1] !== t.quote;
        const threads = pr.threads.filter(t => t.path === path);
        const shown = new Set<string>();
        return (
          <div key={path} className={s.diffFile}>
            <div className={s.diffHead}>
              <span className={s.mono}>{path}</span>
              {pr.base[path] === null && <span className={`${s.tag} ${s.tagGreen}`}>new</span>}
              {pr.head[path] === null && <span className={`${s.tag} ${s.tagRed}`}>deleted</span>}
              <span className={s.grow} />
              <span style={{ color: "#1E8A55" }}>+{st.add}</span><span style={{ color: "#C2410C" }}>-{st.del}</span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className={`${s.diffTable} ${s.mono}`}>
                <tbody>
                  {hunks(lines, 3).map((h, hi) => (
                    <Fragment key={hi}>
                      <tr data-k="hunk"><td colSpan={4}>@@ line {h.newStart || h.oldStart} @@</td></tr>
                      {h.lines.map((l, li) => {
                        const line = l.new;
                        const here = line !== undefined ? threads.filter(t => t.line === line && !outdated(t)) : [];
                        here.forEach(t => shown.add(t.id));
                        return (
                          <Fragment key={`${hi}-${li}`}>
                            <tr data-k={l.kind} data-line={line}>
                              <td className={s.btn}>{reviewing && line !== undefined && <button className={s.addComment} aria-label={`Comment on ${path} line ${line}`} onClick={() => setComposer({ path, line })}>+</button>}</td>
                              <td className={s.num}>{l.old ?? ""}</td>
                              <td className={s.num}>{l.new ?? ""}</td>
                              <td className={s.txt}>{l.kind === "add" ? "+ " : l.kind === "del" ? "- " : "  "}<Code text={l.text} path={path} /></td>
                            </tr>
                            {here.map(t => <tr key={t.id} className={s.threadRow}><td colSpan={4}><ThreadBox pr={pr} thread={t} canReply={canReply} /></td></tr>)}
                            {composer && composer.path === path && composer.line === line && (
                              <tr className={s.threadRow}><td colSpan={4}>
                                <Composer reviewing={reviewing} onCancel={() => setComposer(null)} onSave={(body, kind) => {
                                  dispatch({ type: "thread", number: pr.number, thread: { id: newId("t"), path, line: line!, author: "intern", kind, body, at: Date.now(), replies: [], draft: reviewing, quote: current[line! - 1] } });
                                  setComposer(null);
                                }} />
                              </td></tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </Fragment>
                  ))}
                  {threads.filter(t => !shown.has(t.id)).map(t => (
                    <tr key={t.id} className={s.threadRow}><td colSpan={4}><div className={s.muted} style={{ fontSize: 12, marginBottom: 4 }}>{outdated(t) ? <>Outdated: the code this was on has changed. It was on line {t.line}: <code className={s.mono}>{t.quote?.trim()}</code></> : `On line ${t.line}, outside the changed lines`}</div><ThreadBox pr={pr} thread={t} canReply={canReply} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {!paths.length && <div className={s.empty}>No changes.</div>}
    </div>
  );
}
