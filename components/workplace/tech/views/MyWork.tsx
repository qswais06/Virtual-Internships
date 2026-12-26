"use client";
import { useState } from "react";
import { Download, FileText, GitMerge, GitPullRequest } from "lucide-react";
import { aiSummary } from "../ailog";
import { authorName } from "../content/people";
import Person from "../ui/Person";
import Rich from "../ui/Rich";
import { DOC_SPECS, type DocKind } from "../content/program";
import { TICKET_BY_ID } from "../content/tickets";
import { useStore, type State } from "../store";
import { useNav } from "../nav";
import { carryOver, isMine, plannedDay } from "../selectors";
import { GUIDE_BY_TICKET } from "../content/guides";
import type { TicketId } from "../content/tickets";
import { stats } from "../lib/diff";
import p from "../../internship/panel.module.css";
import s from "../tech.module.css";
import v from "../places.module.css";
import { allPlans, planFor } from "../days";
import { totalDays } from "../store";

const esc = (t: string) => t.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]!));

// When a ticket landed against the plan, and where the mentor's written plan helped. Shown as it
// happened, so the record separates what the intern did alone from what they did with help.
function timing(pr: { ticket?: TicketId; mergedDay?: number }) {
  if (!pr.ticket || !pr.mergedDay) return "";
  const planned = plannedDay(pr.ticket);
  return pr.mergedDay > planned ? `planned for day ${planned}, merged day ${pr.mergedDay}` : `merged on plan, day ${pr.mergedDay}`;
}
function helped(state: State, ticket?: TicketId) {
  const h = ticket ? state.help[ticket] : undefined;
  if (!ticket || !h || (!h.hints.length && !h.shown.length)) return "";
  const steps = GUIDE_BY_TICKET[ticket]?.steps ?? [];
  const shown = h.shown.map(id => steps.find(x => x.id === id)?.title.toLowerCase()).filter(Boolean);
  return `${h.hints.length ? `${h.hints.length} hint${h.hints.length === 1 ? "" : "s"} from your mentor's plan` : ""}${h.hints.length && shown.length ? "; " : ""}${shown.length ? `Your mentor showed: ${shown.join(", ")}` : ""}`;
}

function portfolio(state: State) {
  const mine = state.prs.filter(x => isMine(x) && x.status === "merged");
  const review = state.prs.find(x => x.number === 57);
  const final = state.eod[10]?.reply?.text;
  const section = (title: string, body: string) => `<section><h2>${esc(title)}</h2>${body}</section>`;
  const prs = mine.map(x => {
    const st = Object.keys(x.head).reduce((acc, path) => { const d = stats(x.base[path], x.head[path]); return { add: acc.add + d.add, del: acc.del + d.del }; }, { add: 0, del: 0 });
    const help = helped(state, x.ticket);
    return `<article><h3>#${x.number} ${esc(x.title)}</h3><p class="meta">${x.ticket ? esc(`${x.ticket}: ${TICKET_BY_ID[x.ticket].title}`) : ""} · merged ${esc(x.mergedAt ?? "")} · ${esc(timing(x))} · +${st.add} -${st.del} · CI ${x.ci?.results.length ?? 0} checks</p><p>${esc(x.body).replace(/\n/g, "<br>")}</p><p class="meta">Review rounds: ${x.reviews.filter(r => r.author !== "intern").length} · comments answered: ${x.threads.filter(t => t.replies.some(r => r.author === "intern")).length}${help ? ` · ${esc(help)}` : ""}</p></article>`;
  }).join("");
  const docs = (Object.keys(state.docs) as DocKind[]).filter(k => state.docs[k]?.submittedAt || state.docs[k]?.signedAt || state.docs[k]?.approvedAt).map(k => `<article><h3>${esc(DOC_SPECS[k].title)}</h3>${DOC_SPECS[k].sections.map(sec => `<h4>${esc(sec.label)}</h4><p>${esc(state.docs[k]?.fields[sec.key] ?? "").replace(/\n/g, "<br>")}</p>`).join("")}</article>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Engineering internship record</title><style>
body{font:15px/1.6 system-ui,sans-serif;color:#0C1B2A;max-width:820px;margin:40px auto;padding:0 20px}h1{font-size:30px;margin:0}h2{font-size:20px;margin-top:36px;border-bottom:2px solid #DDEFF2;padding-bottom:6px}h3{margin:18px 0 4px}h4{margin:12px 0 2px;font-size:14px}.meta{color:#4A5866;font-size:13px}article{margin-bottom:18px}blockquote{border-left:3px solid #1F91A8;margin:0;padding:6px 14px;background:#F2FAFB}
</style></head><body><p class="meta">Balesh · Engineering internship (workplace simulation) · 4 to 15 October 2026</p><h1>Engineering internship record</h1><p class="meta">A record of work done in a simulated two week internship on a trimmed copy of Balesh's student web app. The code, reviews and documents are the intern's own; every teammate is simulated.</p>
${section("Pull requests merged", prs || "<p>None yet.</p>")}
${section("Not finished", carryOver(state).length ? `<p>${carryOver(state).map(c => esc(`${c.task.title}: ${c.status === "missed" ? "missed, merged before the review" : c.status === "handed" ? "fix shipped by Qais; postmortem by the intern" : `planned for day ${c.day}, still open`}`)).join("<br>")}</p>` : "<p>Nothing carried over.</p>")}
${section("Code review given", review?.reviews.some(r => r.author === "intern") ? `<p>${esc(review.reviews.filter(r => r.author === "intern").map(r => `Verdict: ${r.verdict}. ${r.body}`).join(" "))}</p>${review.threads.filter(t => t.author === "intern").map(t => `<blockquote>${esc(`${t.path}:${t.line} (${t.kind}) ${t.body}`)}</blockquote>`).join("")}` : "<p>Not done.</p>")}
${section("Documents", docs || "<p>None yet.</p>")}
${section("Final review from your manager", final ? `<p>${esc(final).replace(/\n/g, "<br>")}</p>` : "<p>Not yet.</p>")}
</body></html>`;
}

function download(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

// Work the intern did, by day and working hour, for the activity grid.
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
function activityCells(state: State) {
  const grid = new Map<string, number>();
  const hit = (day: number, at: number) => {
    if (!day || day < 1 || day > totalDays(state)) return;
    const h = at > 1e11 ? Math.min(17, Math.max(9, new Date(at).getHours())) : 11;
    grid.set(`${day}:${h}`, (grid.get(`${day}:${h}`) ?? 0) + 1);
  };
  for (const n of state.notes) hit(n.day, n.at);
  for (const m of state.messages) if (m.from === "intern") hit(m.day, m.at);
  for (const c of state.room?.channel ?? []) if (c.from === "intern") hit(c.day, c.at);
  for (const [d, e] of Object.entries(state.eod)) hit(Number(d), e.at);
  for (const pr of state.prs) {
    if (isMine(pr)) hit(pr.openedDay, pr.ci?.at ?? 0);
    for (const r of pr.reviews) if (r.author === "intern") hit(pr.openedDay, r.at);
    for (const th of pr.threads) for (const r of th.replies) if (r.author === "intern") hit(pr.openedDay, r.at);
    if (isMine(pr) && pr.mergedDay) hit(pr.mergedDay, 0);
  }
  for (const [d, h] of Object.entries(state.room?.huddle ?? {})) hit(Number(d), h.at);
  return grid;
}

export default function MyWork() {
  const { state } = useStore();
  const nav = useNav();
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [standupsOpen, setStandupsOpen] = useState(false);
  const mine = state.prs.filter(isMine);
  const merged = mine.filter(x => x.status === "merged").length;
  const review = state.prs.find(x => x.number === 57);
  const final = state.eod[10]?.reply;
  const cells = activityCells(state);
  const max = Math.max(1, ...cells.values());
  const level = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const dayTotal = (d: number) => HOURS.reduce((sum, h) => sum + (cells.get(`${d}:${h}`) ?? 0), 0);
  const history = [...state.repo.commits].filter(c => c.day >= 1).reverse();
  const help = aiSummary(state);
  const standups = Object.entries(state.eod).sort(([x], [y]) => Number(y) - Number(x));
  const shownStandups = standupsOpen ? standups : standups.slice(0, 3);

  return (
    <div className={v.page}>
      <div className={v.headRow}>
        <div className={v.head}>
          <h1 className={v.h1}>My work</h1>
          <p className={v.lede}>Everything you shipped and wrote, and how you got there.</p>
        </div>
        <button className={p.secondary} onClick={() => download("engineering-internship-record.html", portfolio(state), "text/html")}><Download size={15} />Download my record</button>
      </div>

      {final && (
        <section className={v.card} style={{ marginBottom: 16 }}>
          <span className={v.row}><Person id="manager" size={34} /><b>Your manager&apos;s review of your two weeks</b></span>
          <Rich text={final.text} />
        </section>
      )}

      <section className={v.card} aria-label="Activity">
        <div className={v.cardHead}><h2>Activity</h2><span className={v.row}><span className={v.stat}><b>{merged}</b> pull request{merged === 1 ? "" : "s"} merged</span><span className={v.stat}><b>{review?.reviews.some(r => r.author === "intern") ? 1 : 0}</b> review given</span><span className={v.stat}><b>{Object.keys(state.eod).length}</b> standups sent</span></span></div>
        <div className={v.grid} role="grid" aria-label="Work by day and hour">
          <span />
          {allPlans(state).map(d => <button key={d.day} className={v.gridHead} aria-pressed={pickedDay === d.day} onClick={() => setPickedDay(pickedDay === d.day ? null : d.day)} aria-label={`Day ${d.day}, ${dayTotal(d.day)} actions`}>D{d.day}</button>)}
          {HOURS.map(h => [
            <span key={`h${h}`} className={v.gridHour}>{String(h).padStart(2, "0")}:00</span>,
            ...allPlans(state).map(d => { const n = cells.get(`${d.day}:${h}`) ?? 0; return <i key={`${d.day}:${h}`} className={v.cell} data-level={level(n)} data-dim={pickedDay !== null && pickedDay !== d.day} title={`Day ${d.day}, ${h}:00: ${n} action${n === 1 ? "" : "s"}`} />; }),
          ])}
        </div>
        <div className={v.row}>
          <span className={v.muted}>{pickedDay ? `Day ${pickedDay}: ${planFor(state, pickedDay).title}. ${dayTotal(pickedDay)} action${dayTotal(pickedDay) === 1 ? "" : "s"}.` : "Pick a day to see it on its own."}</span>
          <span className={v.grow} />
          <span className={v.legend}>Less<i data-level={0} /><i data-level={1} /><i data-level={2} /><i data-level={3} /><i data-level={4} />More</span>
        </div>
      </section>

      <div className={v.workGrid}>
        <section className={v.card} aria-label="History">
          <div className={v.cardHead}><h2>History</h2><span className={v.legend}><i data-lane="main" />main<i data-lane="you" />your branches<i data-lane="team" />teammates</span></div>
          <ol className={v.git}>
            {history.map((c, i) => {
              const lane = c.author === "intern" ? "you" : c.author === "mentor" || c.author === "manager" ? "main" : "team";
              const pr = c.pr ? state.prs.find(x => x.number === c.pr) : undefined;
              const you = lane === "you" || (pr ? isMine(pr) : false);
              return (
                <li key={`${c.id}${i}`} data-lane={you ? "you" : lane}>
                  <svg aria-hidden="true" viewBox="0 0 44 40" width="44" height="40"><line x1="12" y1="0" x2="12" y2="40" />{you && <path d="M12 6 C 12 20, 32 14, 32 30 L32 40" data-branch="true" />}<circle cx={you ? 32 : 12} cy={you ? 30 : 20} r="5" /></svg>
                  <button onClick={() => (c.pr ? nav.go({ name: "pulls", pr: c.pr }) : undefined)} disabled={!c.pr}>
                    <strong>{c.message}</strong>
                    <small className={v.muted}>{authorName(c.author)} · {c.when} · day {c.day}</small>
                  </button>
                </li>
              );
            })}
            {!history.length && <li className={v.empty}>Nothing merged yet. Your first one is BAL-141.</li>}
          </ol>
          {mine.filter(x => x.status === "open").map(x => <button key={x.number} className={s.prRow} onClick={() => nav.go({ name: "pulls", pr: x.number })}><GitPullRequest size={18} color="#1E8A55" /><span><strong>{x.title}</strong> <span className={s.muted}>#{x.number} · open</span><small>{timing(x)}</small></span><span /></button>)}
          {mine.filter(x => x.status === "merged").length > 0 && <p className={v.muted} style={{ margin: 0 }}><GitMerge size={13} style={{ verticalAlign: -2 }} /> {mine.filter(x => x.status === "merged").map(x => `#${x.number} ${timing(x)}`).join(" · ")}</p>}
        </section>

        <div className={v.stack}>
          <section className={v.card} aria-label="How you used help">
            <div className={v.cardHead}><h2>How you used help</h2></div>
            <p className={v.muted} style={{ margin: 0 }}>From your AI log. It travels with your record.</p>
            {help.map(x => <div key={x.what} className={v.helpRow}><span className={v.mono}>{x.what}</span><span>{x.text}</span></div>)}
            {!help.length && <p className={v.empty}>No help used yet.</p>}
            <div className={v.helpRow}><span>Tools outside this workspace</span><span>{state.room?.declared?.length ? state.room.declared.map(d => d.text).join("; ") : "None declared"}</span></div>
            <button className={p.linkButton} onClick={() => nav.go({ name: "code" })}>Open the full log in Code</button>
          </section>

          <section className={v.card} aria-label="Documents">
            <div className={v.cardHead}><h2>Documents</h2><small className={v.muted}>Each one lives on its ticket.</small></div>
            {(["design", "postmortem", "release", "demo"] as DocKind[]).map(k => (
              <button key={k} className={v.docRow} onClick={() => nav.go({ name: "docs", doc: k })} disabled={!state.docs[k]}><FileText size={14} /><span>{DOC_SPECS[k].title}</span><small className={v.muted}>{state.docs[k]?.signedAt ? "signed" : state.docs[k]?.approvedAt ? "agreed" : state.docs[k]?.submittedAt ? "shared" : state.docs[k] ? "draft" : k === "design" ? "day 4" : k === "postmortem" ? "day 7" : "day 10"}</small></button>
            ))}
          </section>

          <section className={v.card} aria-label="Standups">
            <div className={v.cardHead}><h2>Standups</h2></div>
            {shownStandups.map(([d, e]) => (
              <details key={d} className={v.standup}>
                <summary><span>{planFor(state, Number(d)).title}</span><small className={v.mono}>DAY {d}</small></summary>
                <p>{Object.values(e.fields).filter(Boolean).join(" · ")}</p>
                {e.reply && <p className={v.muted}>Your manager: {e.reply.text}</p>}
              </details>
            ))}
            {!standups.length && <p className={v.empty}>Your first standup is tonight.</p>}
            {standups.length > 3 && <button className={p.linkButton} onClick={() => setStandupsOpen(o => !o)} aria-expanded={standupsOpen}>{standupsOpen ? "Show fewer" : `Show all ${standups.length}`}</button>}
          </section>

          {review?.reviews.some(r => r.author === "intern") && (
            <section className={v.card} aria-label="Code review you gave">
              <div className={v.cardHead}><h2>Code review you gave</h2></div>
              {review.threads.filter(t => t.author === "intern" && !t.draft).map(t => <div key={t.id} className={v.note}><span className={v.mono}>{t.path}:{t.line} · {t.kind}</span><Rich text={t.body} /></div>)}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
