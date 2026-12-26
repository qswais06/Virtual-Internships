"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, CircleDot, GitCommitHorizontal, GitMerge, GitPullRequest, Loader2, RefreshCw, XCircle } from "lucide-react";
import { TICKET_BY_ID } from "../content/tickets";
import { authorName } from "../content/people";
import type { Commit } from "../content/repo";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import { useStore, type PR } from "../store";
import { useNav } from "../nav";
import { useCtx } from "../hooks";
import { ciCurrent, headVersion, isMine, mergeBlockers } from "../selectors";
import { merge, requestReview, runCi, submitReview } from "../actions";
import { stats } from "../lib/diff";
import DiffView from "./DiffView";
import { GuideChecklist } from "../code/Guide";
import a from "../../internship/app.module.css";
import p from "../../internship/panel.module.css";
import s from "../tech.module.css";

type Tab = "conversation" | "files" | "checks";

function statusTag(pr: PR) {
  if (pr.status === "merged") return <span className={`${s.tag} ${s.tagPurple}`}><GitMerge size={12} />Merged</span>;
  if (pr.draft) return <span className={s.tag}><CircleDot size={12} />Draft</span>;
  return <span className={`${s.tag} ${s.tagGreen}`}><GitPullRequest size={12} />Open</span>;
}
function ciTag(pr: PR) {
  if (!pr.ci) return null;
  if (pr.ci.status === "running") return <span className={`${s.tag} ${s.tagAmber}`}><Loader2 size={12} />CI running</span>;
  const stale = pr.ci.head !== headVersion(pr);
  return <span className={`${s.tag} ${pr.ci.status === "passed" ? s.tagGreen : s.tagRed}`}>{pr.ci.status === "passed" ? <CheckCircle2 size={12} /> : <XCircle size={12} />}CI {pr.ci.status === "passed" ? "green" : "red"}{stale ? " (old push)" : ""}</span>;
}

export default function Pulls({ initial, initialTab }: { initial?: number; initialTab?: Tab }) {
  const { state } = useStore();
  const [open, setOpen] = useState<number | null>(initial ?? null);
  const [view, setView] = useState<"prs" | "history">("prs");
  const [commit, setCommit] = useState<Commit | null>(null);
  const pr = open ? state.prs.find(x => x.number === open) : undefined;
  if (pr) return <PullView pr={pr} back={() => setOpen(null)} initialTab={initialTab} />;
  if (commit) return <CommitView commit={commit} back={() => setCommit(null)} />;
  const list = [...state.prs].sort((x, y) => (x.status === "open" ? 0 : 1) - (y.status === "open" ? 0 : 1) || y.number - x.number);
  return (
    <div className={a.page}>
      <div className={a.pageHead}><div><p className={a.eyebrow}>balesh-web</p><h1 className={a.h1}>Pull requests</h1><p className={a.lede}>Every change to main goes through here: CI, review, then merge. History shows what landed on main, when and from whom.</p></div></div>
      <div className={s.prTabs} role="tablist">
        <button role="tab" aria-selected={view === "prs"} onClick={() => setView("prs")}><GitPullRequest size={15} />Pull requests</button>
        <button role="tab" aria-selected={view === "history"} onClick={() => setView("history")} data-tour="history-tab"><GitCommitHorizontal size={15} />History of main</button>
      </div>
      {view === "prs" ? (
        <div className={s.prList} data-tour="pr-list">
          {list.map(x => {
            const waiting = x.number === 57 && x.status === "open" && !x.reviews.some(r => r.author === "intern");
            return (
              <button key={x.number} className={s.prRow} onClick={() => setOpen(x.number)}>
                {x.status === "merged" ? <GitMerge size={18} color="#7C4DBC" /> : <GitPullRequest size={18} color="#1E8A55" />}
                <span>
                  <strong>{x.title}</strong> <span className={s.muted}>#{x.number}</span>
                  <small>{authorName(x.author)}{x.helper ? " with you" : ""} · {x.branch}{x.ticket ? ` · ${x.ticket}` : ""}{x.status === "merged" && x.mergedAt ? ` · merged ${x.mergedAt}` : ` · opened day ${x.openedDay}`}</small>
                </span>
                <span className={s.row}>{waiting && <span className={`${s.tag} ${s.tagAmber}`}>Your review requested</span>}{ciTag(x)}{statusTag(x)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className={s.prList}>
          {[...state.repo.commits].reverse().map(c => (
            <button key={c.id + c.message} className={s.prRow} onClick={() => setCommit(c)}>
              <GitCommitHorizontal size={18} color="#4A5866" />
              <span><strong>{c.message}</strong><small>{authorName(c.author)} · {c.when} · <span className={s.mono}>{c.id}</span> · {c.changes.length} file{c.changes.length === 1 ? "" : "s"}</small></span>
              <span />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CommitView({ commit, back }: { commit: Commit; back: () => void }) {
  const pseudo: PR = { number: commit.pr ?? 0, title: commit.message, body: "", author: "swais", branch: "main", base: Object.fromEntries(commit.changes.map(c => [c.path, c.before])), head: Object.fromEntries(commit.changes.map(c => [c.path, c.after])), status: "merged", reviews: [], threads: [], conversation: [], openedDay: commit.day };
  return (
    <div className={a.page}>
      <button className={p.linkButton} onClick={back}><ArrowLeft size={14} />History</button>
      <div className={s.prHead}><h1>{commit.message}</h1><span className={s.muted}>{authorName(commit.author)} · {commit.when} · <span className={s.mono}>{commit.id}</span></span></div>
      <DiffView pr={pseudo} reviewing={false} canReply={false} />
    </div>
  );
}

function PullView({ pr, back, initialTab }: { pr: PR; back: () => void; initialTab?: Tab }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const [tab, setTab] = useState<Tab>(initialTab ?? "conversation");
  const [comment, setComment] = useState("");
  const [verdict, setVerdict] = useState<"approve" | "changes" | "comment">("comment");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(pr.body);
  const mine = isMine(pr);
  const reviewing = pr.status === "open" && !mine && pr.author !== "intern" && (pr.number === 57 || !pr.reviews.some(r => r.author === "intern"));
  const myReview = pr.reviews.find(r => r.author === "intern");
  const drafts = pr.threads.filter(t => t.draft && t.author === "intern");
  const blockers = mergeBlockers(state, pr);
  const checkedOut = state.repo.branch?.pr === pr.number;
  const canMerge = pr.status === "open" && (pr.author === "intern" || (pr.helper === "intern" && checkedOut) || nav.demo) && !blockers.length;
  const mentorPending = state.pending.some(x => x.message?.text.startsWith(`I reviewed #${pr.number}`));

  useEffect(() => { dispatch({ type: "seenPr", number: pr.number }); }, [dispatch, pr.number]);
  useEffect(() => { if (tab === "files") dispatch({ type: "seen", keys: [`files:${pr.number}`] }); }, [tab, dispatch, pr.number]);
  useEffect(() => {
    if (pr.status === "open" && !pr.ci && ctx.sandbox) void runCi(ctx, pr.number);
  }, [pr.status, pr.ci, pr.number, ctx]);

  const st = Object.keys(pr.head).reduce((acc, path) => { const x = stats(pr.base[path], pr.head[path]); return { add: acc.add + x.add, del: acc.del + x.del }; }, { add: 0, del: 0 });
  const events = [
    ...pr.reviews.map(r => ({ at: r.at, key: r.id, node: (
      <div className={s.event} key={r.id}>
        <Person id={r.author} size={32} />
        <div className={s.eventBody}>
          <div className={s.eventHead}><b>{authorName(r.author)}</b>{r.verdict === "approve" ? <span className={`${s.tag} ${s.tagGreen}`}>approved</span> : r.verdict === "changes" ? <span className={`${s.tag} ${s.tagRed}`}>requested changes</span> : <span className={s.tag}>reviewed</span>}{r.mode === "guide" && r.author !== "intern" && <span className={s.muted}>written guidance</span>}{r.head !== headVersion(pr) && pr.status === "open" && <span className={s.muted}>on an earlier push</span>}</div>
          {r.body && <div className={s.eventText}><Rich text={r.body} /></div>}
        </div>
      </div>
    ) })),
    ...pr.conversation.map(c => ({ at: c.at, key: c.id, node: (
      <div className={s.event} key={c.id}>
        <Person id={c.author} size={32} />
        <div className={s.eventBody}><div className={s.eventHead}><b>{authorName(c.author)}</b><span className={s.muted}>commented</span></div><div className={s.eventText}><Rich text={c.body} /></div></div>
      </div>
    ) })),
  ].sort((x, y) => x.at - y.at);
  const threadsOpen = pr.threads.filter(t => !t.draft && !t.resolved && t.kind !== "praise").length;

  return (
    <div className={a.page}>
      <button className={p.linkButton} onClick={back}><ArrowLeft size={14} />Pull requests</button>
      <div className={s.prHead} data-tour="pr-head">
        <h1>{pr.title} <span className={s.muted}>#{pr.number}</span></h1>
        <div className={s.row}>{statusTag(pr)}{ciTag(pr)}<span className={s.muted} style={{ fontSize: 13.5 }}><b>{authorName(pr.author)}</b>{pr.helper ? " and you" : ""} want{pr.helper || pr.author === "intern" ? "" : "s"} to merge <span className={s.mono}>{pr.branch}</span> into <span className={s.mono}>main</span> · <span style={{ color: "#1E8A55" }}>+{st.add}</span> <span style={{ color: "#C2410C" }}>-{st.del}</span></span></div>
      </div>
      <div className={s.prTabs} role="tablist">
        <button role="tab" aria-selected={tab === "conversation"} onClick={() => setTab("conversation")}>Conversation{threadsOpen ? ` (${threadsOpen} open)` : ""}</button>
        <button role="tab" aria-selected={tab === "files"} onClick={() => setTab("files")} data-tour="files-tab">Files changed ({Object.keys(pr.head).length})</button>
        <button role="tab" aria-selected={tab === "checks"} onClick={() => setTab("checks")}>Checks{pr.ci ? ` (${pr.ci.results.filter(r => r.ok).length}/${pr.ci.results.length})` : ""}</button>
      </div>

      {tab === "conversation" && (
        <div className={s.prGrid}>
          <div className={s.timeline}>
            <div className={s.event}>
              <Person id={pr.author} size={32} />
              <div className={s.eventBody}>
                <div className={s.eventHead}><b>{authorName(pr.author)}</b><span className={s.muted}>opened this pull request</span>{pr.author === "intern" && pr.status === "open" && !editing && <button className={p.linkButton} style={{ marginLeft: "auto", padding: 0 }} onClick={() => { setBody(pr.body); setEditing(true); }}>Edit</button>}</div>
                {editing ? (
                  <div className={s.threadFoot}><textarea value={body} onChange={e => setBody(e.target.value)} aria-label="Pull request description" style={{ minHeight: 160 }} /><div className={s.row}><button className={p.primary} onClick={() => { dispatch({ type: "prPatch", number: pr.number, patch: { body } }); setEditing(false); }}>Save</button><button className={p.ghost} onClick={() => setEditing(false)}>Cancel</button></div></div>
                ) : <div className={s.eventText}>{pr.body ? <Rich text={pr.body} /> : <span className={s.muted}>No description.</span>}</div>}
              </div>
            </div>
            {pr.threads.filter(t => !t.draft).length > 0 && (
              <div className={s.sideBox}>
                <h4>Review comments</h4>
                {pr.threads.filter(t => !t.draft).map(t => (
                  <div key={t.id} style={{ display: "grid", gap: 2, paddingTop: 6, borderTop: "1px solid #EEF2F5" }}>
                    <button className={p.linkButton} style={{ justifyContent: "flex-start", padding: 0, textAlign: "left", whiteSpace: "normal" }} onClick={() => setTab("files")}>
                      {t.resolved || t.kind === "praise" ? <CheckCircle2 size={13} color="#1E8A55" /> : <CircleDot size={13} color={t.kind === "blocking" ? "#C2410C" : "#B7791F"} />}
                      <span>{authorName(t.author)} on <span className={s.mono}>{t.path}:{t.line}</span> · {t.kind}{t.resolved ? ", resolved" : ""}{t.replies.length ? ` · ${t.replies.length} repl${t.replies.length === 1 ? "y" : "ies"}` : ""}</span>
                    </button>
                    <span style={{ fontSize: 13.5, lineHeight: 1.5 }}><Rich text={t.body} /></span>
                  </div>
                ))}
              </div>
            )}
            {events.map(e => e.node)}
            {mentorPending && <div className={s.muted} style={{ fontSize: 13 }}>Your mentor is reviewing...</div>}
            {pr.status === "merged" && <div className={s.event}><GitMerge size={22} color="#7C4DBC" style={{ justifySelf: "center" }} /><div className={s.eventBody}><div className={s.eventHead}><b>Merged into main</b><span className={s.muted}>{pr.mergedAt}</span></div></div></div>}

            {pr.status === "open" && (mine || pr.author === "intern" || nav.demo) && (
              <div className={s.mergeBox} data-ready={canMerge ? "true" : undefined} data-tour="merge-box">
                <strong>{canMerge ? "Ready to merge" : pr.helper && !checkedOut ? "Check out this branch to work on it" : "Not ready to merge yet"}</strong>
                {!canMerge && blockers.length > 0 && <ul className={s.blockers}>{blockers.map(b => <li key={b}>{b}</li>)}</ul>}
                <div className={s.row}>
                  {pr.draft && (pr.author === "intern" || checkedOut) && <button className={p.secondary} onClick={() => dispatch({ type: "prPatch", number: pr.number, patch: { draft: false } })}>Mark ready for review</button>}
                  <button className={p.primary} disabled={!canMerge} onClick={() => { if (merge(ctx, pr.number)) nav.toast(`Merged #${pr.number} into main.`); }}><GitMerge size={14} />Merge into main</button>
                  {mine && pr.ci && ciCurrent(pr) && pr.ci.status === "passed" && !pr.reviews.some(r => r.author === "mentor" && r.head === headVersion(pr)) && !mentorPending && <button className={p.secondary} onClick={() => void requestReview(ctx, pr.number)}>Ask your mentor to review again</button>}
                  {!checkedOut && pr.helper && <button className={p.secondary} onClick={() => { dispatch({ type: "checkoutPr", number: pr.number }); nav.go({ name: "code" }); }}>Check out the branch</button>}
                  {checkedOut && <button className={p.ghost} onClick={() => nav.go({ name: "code" })}>Back to the code</button>}
                  {pr.author === "intern" && <button className={p.ghost} onClick={() => { if (window.confirm(`Close #${pr.number} without merging? Your branch stays, so you can still discard it or open a new pull request.`)) dispatch({ type: "closePr", number: pr.number }); }}>Close without merging</button>}
                </div>
              </div>
            )}
            {pr.status === "open" && !mine && pr.author !== "intern" && pr.number === 70 && state.day >= 9 && !state.repo.branch && (
              <div className={s.mergeBox}><strong>Qais is off sick. This one is yours now.</strong><div className={s.row}><button className={p.primary} onClick={() => { dispatch({ type: "checkoutPr", number: 70 }); nav.go({ name: "code" }); nav.toast("Checked out swais/apply-once."); }}>Check out the branch</button></div></div>
            )}
            {reviewing && pr.number === 57 && !myReview && (
              <div className={s.mergeBox}><strong>Qais asked for your review</strong><span className={s.muted} style={{ fontSize: 13 }}>Open Files changed and press + on any line to comment. Your comments stay drafts until you submit the review with a verdict.</span><div className={s.row}><button className={p.primary} onClick={() => setTab("files")}>Start reviewing</button></div></div>
            )}

            <div className={s.threadFoot} style={{ border: "1px solid #E3E9EE", borderRadius: 14 }}>
              <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Leave a comment on the pull request" aria-label="Comment on the pull request" dir="auto" />
              <div className={s.row}><button className={p.secondary} disabled={!comment.trim()} onClick={() => { dispatch({ type: "prComment", number: pr.number, reply: { id: `c-${Date.now()}`, author: "intern", body: comment.trim(), at: Date.now() } }); setComment(""); }}>Comment</button></div>
            </div>
          </div>
          <div className={s.side}>
            {pr.status === "open" && ((pr.number === 57 && !pr.reviews.some(r => r.author === "intern")) || (pr.number === 70 && state.day >= 9)) && (
              <div className={s.sideBox}>
                <h4>Your mentor&apos;s plan</h4>
                <GuideChecklist ticket={pr.number === 57 ? "PR-57" : "BAL-188"} />
              </div>
            )}
            <div className={s.sideBox}>
              <h4>Ticket</h4>
              {pr.ticket ? <button className={p.linkButton} style={{ padding: 0, justifyContent: "flex-start", whiteSpace: "normal", textAlign: "left" }} onClick={() => nav.go({ name: "tickets", ticket: pr.ticket })}>{pr.ticket}: {TICKET_BY_ID[pr.ticket].title}</button> : <span className={s.muted}>None</span>}
            </div>
            <div className={s.sideBox}>
              <h4>Reviewers</h4>
              {(() => {
                const done = [...new Set(pr.reviews.map(r => r.author).filter(x => x !== pr.author))];
                const asked = pr.author === "intern" || pr.helper ? ["mentor" as const] : pr.number === 57 ? ["intern" as const] : [];
                const list = [...new Set([...done, ...asked])];
                return list.length ? list.map(x => <span key={x} className={s.row}><Person id={x} size={22} />{authorName(x)}{done.includes(x) ? "" : " (requested)"}</span>) : <span className={s.muted}>None</span>;
              })()}
            </div>
            <div className={s.sideBox}>
              <h4>CI</h4>
              {pr.ci ? <span>{pr.ci.status === "running" ? "Running" : `${pr.ci.results.filter(r => r.ok).length} of ${pr.ci.results.length} checks passed`}</span> : <span className={s.muted}>Not run</span>}
              {pr.status === "open" && <button className={p.linkButton} style={{ padding: 0, justifyContent: "flex-start" }} onClick={() => void runCi(ctx, pr.number)}><RefreshCw size={13} />Run CI again</button>}
            </div>
          </div>
        </div>
      )}

      {tab === "files" && (
        <>
          {reviewing && <p className={s.muted} style={{ fontSize: 13.5, marginTop: 0 }}>Hover a line and press + to comment. Mark what must change before merging as blocking.</p>}
          <DiffView pr={pr} reviewing={reviewing && !myReview} canReply={pr.status === "open"} />
          {reviewing && !myReview && (
            <div className={s.reviewBar} data-tour="review-bar">
              <strong style={{ fontSize: 13.5 }}>Your review · {drafts.length} comment{drafts.length === 1 ? "" : "s"}</strong>
              <textarea value={summary} onChange={e => setSummary(e.target.value)} placeholder="Overall: what's good, what has to change" aria-label="Review summary" />
              <div className={s.verdict} role="group" aria-label="Verdict">
                <button aria-pressed={verdict === "comment"} onClick={() => setVerdict("comment")}>Comment</button>
                <button aria-pressed={verdict === "approve"} onClick={() => setVerdict("approve")}>Approve</button>
                <button aria-pressed={verdict === "changes"} onClick={() => setVerdict("changes")}>Request changes</button>
              </div>
              <button className={p.primary} disabled={busy || (!drafts.length && !summary.trim())} onClick={async () => { setBusy(true); await submitReview(ctx, pr.number, verdict, summary.trim()); setBusy(false); setTab("conversation"); nav.toast("Review sent to Qais."); }}>{busy ? "Sending" : "Submit review"}</button>
            </div>
          )}
        </>
      )}

      {tab === "checks" && <Checks pr={pr} />}
    </div>
  );
}

function Checks({ pr }: { pr: PR }) {
  if (!pr.ci) return <div className={s.empty}>CI has not run yet.</div>;
  if (pr.ci.status === "running") return <div className={s.empty}><Loader2 size={16} /> CI is running the tests.</div>;
  const groups = [
    { name: "Repository tests", rows: pr.ci.results.filter(r => !r.file.startsWith("ci/")) },
    { name: "Acceptance checks", rows: pr.ci.results.filter(r => r.file.startsWith("ci/")) },
  ].filter(g => g.rows.length);
  return (
    <div className={s.checks}>
      {pr.ci.timedOut && <div className={s.bad}>CI stopped after 8 seconds while running {pr.ci.timedOut}.</div>}
      {pr.ci.loadErrors.map(e => <div key={e.file} className={s.bad}><b>{e.file}</b> could not load: {e.error}</div>)}
      {groups.map(g => (
        <div key={g.name} className={s.checkGroup}>
          <div>{g.rows.every(r => r.ok) ? <CheckCircle2 size={14} color="#1E8A55" /> : <XCircle size={14} color="#C2410C" />}{g.name}<span className={s.muted} style={{ marginLeft: "auto", fontWeight: 500 }}>{g.rows.filter(r => r.ok).length}/{g.rows.length}</span></div>
          {g.rows.map(r => (
            <div key={r.file + r.name} className={s.test}>
              {r.ok ? <CheckCircle2 size={14} color="#1E8A55" /> : <XCircle size={14} color="#C2410C" />}
              <span>{r.name}</span>
              {!r.ok && r.error && <pre className={s.mono}>{r.error}</pre>}
            </div>
          ))}
        </div>
      ))}
      {pr.ci.results.length === 0 && !pr.ci.loadErrors.length && <div className={s.empty}>No tests ran.</div>}
      <span className={s.muted} style={{ fontSize: 12.5 }}>Ran at {new Date(pr.ci.at).toLocaleTimeString()} on this branch merged with the latest main.</span>
    </div>
  );
}
