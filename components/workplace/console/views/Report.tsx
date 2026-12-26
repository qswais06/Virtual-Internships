"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { HELP_STYLE, NO_PERMISSION, SKILLS, daysOf, can, helpCounts, internStats, pct, plural, refDay, roleLabel, sentence, skillEvidence, summaryLine, viewerOf } from "../metrics";
import type { Intern, Rating, Recommendation } from "../types";
import { Button, NoAccess, StatusLabel } from "../ui";
import { ItemTitle, itemCode } from "./bits";

// The end of internship report: what the intern did, how they used the mentor, what the work
// shows for each skill, and the reviewer's own view. The numbers come from the work; ratings
// and the recommendation are a person's judgment and say so.

const RATINGS: { id: Exclude<Rating, "">; label: string }[] = [
  { id: "not_seen", label: "Not seen yet" },
  { id: "developing", label: "Developing" },
  { id: "solid", label: "Solid" },
  { id: "strong", label: "Strong" },
];
const RECOMMENDATIONS: { id: Exclude<Recommendation, "">; label: string }[] = [
  { id: "interview", label: "Invite to interview" },
  { id: "keep", label: "Keep in touch" },
  { id: "not_now", label: "Not now" },
];

export default function Report({ intern, onClose }: { intern: Intern; onClose: () => void }) {
  const { state, dispatch } = useConsole();
  const nav = useNav();
  const s = internStats(state, intern, nav.now);
  const review = state.reviews[intern.id] ?? { ratings: {}, recommendation: "", comments: "" };
  const [comments, setComments] = useState(review.comments);
  const editable = can(state, "review");
  const viewer = viewerOf(state);
  const reviewer = state.members.find(m => m.id === review.by);
  const evidence = skillEvidence(intern, s);
  const counts = helpCounts(intern);
  const ref = refDay(state, intern);
  const finished = intern.status === "finished";
  const rows = s.items.filter(x => x.status !== "upcoming" || x.facts.doneDay);
  const onTime = pct(s.onTime, s.delivered);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Help grouped by the piece of work it was for.
  const byItem = new Map<string, { hint: number; shown: number; asked: number }>();
  for (const e of intern.help) {
    if (!e.item || e.kind === "declared") continue;
    const r = byItem.get(e.item) ?? { hint: 0, shown: 0, asked: 0 };
    r[e.kind]++;
    byItem.set(e.item, r);
  }
  const lastStandup = intern.standups.at(-1);
  const today = new Date(nav.now).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return createPortal(
    <div className="emp fixed inset-0 z-[95] overflow-y-auto bg-muted print:static print:overflow-visible print:bg-white">
      {/* The site prints with no page margin (for the CV export); a report needs a margin on every page. */}
      <style>{"@media print { @page { margin: 14mm 0; } }"}</style>
      <div className="sticky top-0 z-10 border-b border-border bg-surface/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[860px] flex-wrap items-center gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 text-sm"><span className="font-semibold">Report for {intern.name}</span><span className="text-muted-foreground"> · Reviewer fields save as you go</span></p>
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>Print or save as PDF</Button>
          <Button icon={X} onClick={onClose}>Close</Button>
        </div>
      </div>

      <article data-tour="report" className="mx-auto my-6 max-w-[860px] rounded-xl border border-border bg-white px-10 py-9 text-[13.5px] leading-6 print:my-0 print:max-w-none print:rounded-none print:border-0 print:px-[14mm] print:py-0">
        <header className="border-b border-border pb-5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-brand-dark">Internship report · {state.company}</p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight">{intern.name}</h1>
          <p className="text-muted-foreground">{state.program} · {state.cohort} · {finished ? "Completed" : `In progress, day ${ref} of ${daysOf(state)}`}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-4">
            <Meta label="University" value={intern.university || "Not given"} />
            <Meta label="Major" value={intern.major || "Not given"} />
            <Meta label="Report date" value={today} />
            <Meta label="Prepared by" value={`${viewer.name}, ${roleLabel(viewer.role)}`} />
          </dl>
        </header>

        <Block title="Summary">
          <p>{summaryLine(intern, s)}</p>
          <dl className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <Num label="Delivered" value={`${s.delivered} of ${s.due}`} />
            <Num label="On time" value={onTime === null ? "None yet" : `${onTime}%`} />
            <Num label="Approved first time" value={s.prs ? `${s.firstTime} of ${s.prs}` : "None yet"} />
            <Num label="Daily updates sent" value={`${s.standupsSent} of ${s.standupsDue}`} />
            <Num label="Mentor used" value={`${s.helpTotal} times`} />
          </dl>
        </Block>

        <Block title="Work delivered">
          <table className="w-full text-left">
            <thead className="border-b border-border text-[12px] text-muted-foreground">
              <tr><th className="py-2 pr-3 font-medium">Work</th><th className="py-2 pr-3 font-medium">Due</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 font-medium">Evidence or where it stands</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ item, status, facts }) => (
                <tr key={item.id} className="align-top">
                  <td className="py-2 pr-3"><ItemTitle item={item} /></td>
                  <td className="whitespace-nowrap py-2 pr-3">Day {item.day}</td>
                  <td className="py-2 pr-3"><StatusLabel status={status} done={Boolean(facts.doneDay)} /></td>
                  <td className="py-2 text-muted-foreground">{facts.doneDay ? [`Day ${facts.doneDay}`, facts.reviewRounds && (facts.reviewRounds === 1 ? "approved first time" : `${facts.reviewRounds} review rounds`), facts.evidence].filter(Boolean).join(", ") : sentence(facts.stage ?? "Not started")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>

        <Block title="How they used the virtual mentor">
          <p><span className="font-medium">{HELP_STYLE[s.style].label}.</span> {HELP_STYLE[s.style].line} Using the mentor is allowed and expected; the record shows how it was used.</p>
          <p className="mt-1 text-muted-foreground">{plural(counts.hint, "hint")} opened, {plural(counts.shown, "step")} shown, {plural(counts.asked, "question")} asked{counts.declared ? `, ${plural(counts.declared, "use")} of outside AI declared by the intern` : ""}.</p>
          {byItem.size > 0 && (
            <table className="mt-3 w-full text-left">
              <thead className="border-b border-border text-[12px] text-muted-foreground">
                <tr><th className="py-2 pr-3 font-medium">Work</th><th className="py-2 pr-3 text-right font-medium">Hints</th><th className="py-2 pr-3 text-right font-medium">Shown</th><th className="py-2 text-right font-medium">Questions</th></tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {[...byItem.entries()].map(([id, r]) => {
                  const item = s.items.find(x => x.item.id === id)?.item;
                  return (
                    <tr key={id}>
                      <td className="py-1.5 pr-3">{item ? (itemCode(item) || item.title) : id}</td>
                      <td className="py-1.5 pr-3 text-right">{r.hint}</td>
                      <td className={cn("py-1.5 pr-3 text-right", r.shown >= 3 && "font-semibold text-brand-warn-ink")}>{r.shown}</td>
                      <td className="py-1.5 text-right">{r.asked}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Block>

        <Block title="Skills the work shows" sub="The middle column is evidence from the internship. The rating is the reviewer's judgment.">
          <table className="w-full text-left">
            <thead className="border-b border-border text-[12px] text-muted-foreground">
              <tr><th className="w-[26%] py-2 pr-3 font-medium">Skill</th><th className="py-2 pr-3 font-medium">What the work shows</th><th className="w-[22%] py-2 font-medium">Reviewer rating</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {SKILLS.map(k => {
                const value = review.ratings[k.id] ?? "";
                return (
                  <tr key={k.id} className="align-top">
                    <td className="py-2 pr-3 font-medium">{k.label}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{evidence[k.id]}</td>
                    <td className="py-2">
                      <select aria-label={`Rating for ${k.label}`} value={value} disabled={!editable} onChange={e => dispatch({ type: "review", intern: intern.id, patch: { ratings: { [k.id]: e.target.value as Rating } } })}
                        className="h-8 w-full rounded-lg border border-border bg-surface px-2 text-[13px] outline-none focus:border-brand disabled:opacity-60 print:hidden">
                        <option value="">Not rated</option>
                        {RATINGS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                      </select>
                      <span className="hidden print:inline">{RATINGS.find(r => r.id === value)?.label ?? "Not rated"}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Block>

        {lastStandup && (
          <Block title="In their own words" sub={`From their daily update on day ${lastStandup.day}.`}>
            <blockquote className="border-l-2 border-brand pl-4">
              {lastStandup.did && <p>{lastStandup.did}</p>}
              {lastStandup.found && <p className="mt-1">{lastStandup.found}</p>}
            </blockquote>
          </Block>
        )}

        <Block title="Reviewer's view">
          {!editable && <div className="mb-3 print:hidden"><NoAccess text={NO_PERMISSION.review} /></div>}
          <p className="text-[12.5px] text-muted-foreground">Recommendation</p>
          <div className="mt-1.5 flex flex-wrap gap-2 print:hidden" role="group" aria-label="Recommendation">
            {RECOMMENDATIONS.map(r => (
              <button key={r.id} type="button" disabled={!editable} aria-pressed={review.recommendation === r.id}
                onClick={() => dispatch({ type: "review", intern: intern.id, patch: { recommendation: review.recommendation === r.id ? "" : r.id } })}
                className={cn("h-9 rounded-lg px-3.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60", review.recommendation === r.id ? "bg-foreground text-white" : "border border-border bg-surface text-foreground hover:bg-muted")}>
                {r.label}
              </button>
            ))}
          </div>
          <p className="hidden font-medium print:block">{RECOMMENDATIONS.find(r => r.id === review.recommendation)?.label ?? "No recommendation given"}</p>
          <label className="mt-4 block text-[12.5px] text-muted-foreground print:hidden">
            Comments
            <textarea value={comments} disabled={!editable} rows={4} onChange={e => setComments(e.target.value)}
              onBlur={() => { if (comments !== review.comments) dispatch({ type: "review", intern: intern.id, patch: { comments } }); }}
              placeholder="What stood out, what to work on next, and anything the numbers miss."
              className="mt-1.5 w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-60" />
          </label>
          <div className="hidden print:block">
            <p className="mt-3 text-[12.5px] text-muted-foreground">Comments</p>
            <p className="whitespace-pre-wrap">{comments || "None."}</p>
          </div>
          {review.updatedAt && <p className="mt-2 text-[12px] text-muted-foreground">Last changed by {reviewer?.name ?? "a teammate"}, {new Date(review.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.</p>}
        </Block>

        <footer className="mt-8 break-inside-avoid border-t border-border pt-4 text-[12px] leading-5 text-muted-foreground">
          <p className="font-medium text-foreground">How to read this report</p>
          <p>The numbers come from the intern&apos;s work in the {state.program.toLowerCase()}: tickets, reviews, documents, daily updates and the mentor log. They describe what happened, not how the person will do in a job. Ratings and the recommendation are the reviewer&apos;s own judgment. Prepared with Balesh.</p>
        </footer>
      </article>
    </div>,
    document.body,
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[12px] text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd></div>;
}
function Num({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-muted px-3 py-2 print:border print:border-border print:bg-white"><dt className="text-[11.5px] text-muted-foreground">{label}</dt><dd className="text-base font-semibold tabular-nums">{value}</dd></div>;
}
function Block({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid-page">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {sub && <p className="text-[12.5px] text-muted-foreground">{sub}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}
