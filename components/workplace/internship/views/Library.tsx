"use client";
import { ArrowRight, BookMarked, Lock, StickyNote } from "lucide-react";
import Cover from "../ui/Cover";
import { CASES, CATEGORIES, DAYS } from "../content/program";
import { useStore } from "../store";
import { evidenceFor, readShare } from "../selectors";
import { useNav } from "../nav";
import a from "../app.module.css";

const REC: Record<string, { label: string; cls: string }> = {
  nominate: { label: "Nominated", cls: a.pillGreen },
  conditional: { label: "With conditions", cls: a.pillAmber },
  hold: { label: "Hold", cls: a.pillRed },
};

export default function Library() {
  const { state } = useStore();
  const nav = useNav();
  const briefRead = readShare(state, "brief");
  return (
    <div className={a.page}>
      <div className={a.pageHead}>
        <div>
          <p className={a.eyebrow}>Case library</p>
          <h1 className={a.h1}>Six candidate hosts for Cohort 1</h1>
          <p className={a.lede}>Suhail visited each business in September and wrote up what he found. Files arrive through the week as he finishes them. Read each one properly, mark what matters, and decide whether a squad should go there.</p>
        </div>
      </div>
      <button className={a.briefDoc} onClick={() => nav.go({ name: "brief" })} data-tour="program-brief">
        <BookMarked size={26} />
        <span><strong>SWAT Cohort 1: Full House · program brief</strong><p>Ten short cards on the rules for hosts, squads and leads. {briefRead >= 0.8 ? "Done." : "About 4 minutes."}</p></span>
        <ArrowRight size={18} />
      </button>
      <div className={a.covers} data-tour="covers">
        {CASES.map(c => {
          const locked = c.arrivesDay > state.day;
          const notes = evidenceFor(state, c.id).length;
          const d = state.debriefs[c.id];
          const isNew = c.arrivesDay === state.day && notes === 0;
          return (
            <button key={c.id} className={`${a.cover} ${locked ? a.locked : ""}`} disabled={locked} onClick={() => nav.go({ name: "doc", doc: c.id })} data-tour={`cover-${c.id}`}>
              <div className={a.coverArt}>
                <Cover c={c} />
                <span className={a.coverNum}>{c.number}</span>
                {locked && <div className={a.lockedVeil}><span><Lock size={13} />Arrives {DAYS[c.arrivesDay - 1].weekday} (day {c.arrivesDay})</span></div>}
              </div>
              <div className={a.coverBody}>
                <h3>{c.name}<span>{c.kind} · {c.area}</span></h3>
                <p>{c.teaser}</p>
                <div className={a.coverStatus}>
                  {isNew && <span className={`${a.pill} ${a.pillTeal}`}>New today</span>}
                  <span className={a.pill}>{c.readingMinutes} min read · {c.exhibits.length} exhibits</span>
                  {notes > 0 && <span className={a.pill}><StickyNote size={11} />{notes} notes</span>}
                  {d?.signedAt && d.recommendation && <span className={`${a.pill} ${REC[d.recommendation].cls}`}>{REC[d.recommendation].label}{d.category ? ` · ${CATEGORIES[d.category].label}` : ""}</span>}
                  {d && !d.signedAt && <span className={`${a.pill} ${a.pillAmber}`}>Debrief draft</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
