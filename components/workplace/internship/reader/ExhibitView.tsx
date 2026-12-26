"use client";
import { memo } from "react";
import { ArrowRight, Star } from "lucide-react";
import type { Exhibit } from "../types";
import type { CellAnchor, Evidence } from "../store";
import type { Mark } from "./segments";
import HighlightText, { freshIn, sameMarks } from "./HighlightText";
import ExhibitTable from "./ExhibitTable";
import s from "./reader.module.css";

export type MarkProps = { marksFor: (blockId: string) => Mark[]; fresh?: string | null; onMark: (id: string) => void; onExhibit?: (n: string) => void };

type Props = { exhibit: Exhibit; evidence: Evidence[]; onPin: (a: CellAnchor) => void; register?: boolean; marks: MarkProps };

function blockIds(ex: Exhibit): string[] {
  switch (ex.kind) {
    case "table": return ex.intro ? [`${ex.id}.intro`] : [];
    case "text": return ex.blocks.map(b => b.id);
    case "reviews": return ex.items.map(r => r.id);
    case "chat": return ex.messages.map(m => m.id);
    case "flow": return ex.note ? [`${ex.id}.note`] : [];
  }
}
const pinsOf = (ev: Evidence[], id: string) => ev.filter(e => e.anchor.kind === "cells" && e.anchor.exhibit === id);

// Exhibits sit at the back of every case and the tables are large, so an exhibit only
// re-renders when its own pins or highlights change, not on every keystroke in a note.
function same(a: Props, b: Props) {
  if (a.exhibit !== b.exhibit || a.register !== b.register || a.onPin !== b.onPin || a.marks.onMark !== b.marks.onMark || a.marks.onExhibit !== b.marks.onExhibit) return false;
  if (a.exhibit.kind === "table") {
    const pa = pinsOf(a.evidence, a.exhibit.id), pb = pinsOf(b.evidence, b.exhibit.id);
    if (pa.length !== pb.length || pa.some((e, i) => e.id !== pb[i].id || e.color !== pb[i].color)) return false;
  }
  return blockIds(a.exhibit).every(id => {
    const ma = a.marks.marksFor(id), mb = b.marks.marksFor(id);
    return sameMarks(ma, mb) && freshIn(ma, a.marks.fresh) === freshIn(mb, b.marks.fresh);
  });
}

export default memo(ExhibitView, same);

function ExhibitView({ exhibit, evidence, onPin, register, marks }: Props) {
  const hl = (id: string, text: string, Tag: "p" | "span" | "div" = "p", className?: string) =>
    <HighlightText as={Tag} blockId={id} text={text} marks={marks.marksFor(id)} fresh={marks.fresh} onMark={marks.onMark} onExhibit={marks.onExhibit} className={className} />;

  switch (exhibit.kind) {
    case "table":
      return <>{exhibit.intro && hl(`${exhibit.id}.intro`, exhibit.intro, "p", s.exhibitIntro)}<ExhibitTable exhibit={exhibit} pinned={evidence.filter(e => e.anchor.kind === "cells" && e.anchor.exhibit === exhibit.id)} onPin={onPin} register={register} /></>;
    case "text":
      return <div className={s.textExhibit}>{exhibit.blocks.map(b => <div key={b.id}>{hl(b.id, b.text)}</div>)}</div>;
    case "reviews":
      return (
        <div className={s.reviews}>
          {exhibit.items.map(r => (
            <div key={r.id} className={s.review}>
              <div className={s.reviewHead}>
                <strong>{r.author}</strong>
                <span className={s.stars} aria-label={`${r.rating} of 5 stars`}>{[1, 2, 3, 4, 5].map(i => <Star key={i} size={13} fill={i <= r.rating ? "currentColor" : "none"} />)}</span>
                <small>{r.when}</small>
              </div>
              {hl(r.id, r.text)}
            </div>
          ))}
        </div>
      );
    case "chat":
      return (
        <div className={s.chatExhibit}>
          {exhibit.messages.map(m => {
            const mine = (exhibit.right ?? [exhibit.people[1]]).includes(m.from);
            return (
              <div key={m.id} className={`${s.bubble} ${mine ? s.bubbleRight : ""}`}>
                <small><b>{m.from}</b> · {m.time}</small>
                {hl(m.id, m.text)}
              </div>
            );
          })}
        </div>
      );
    case "flow":
      return (
        <div className={s.flow}>
          <ol className={s.flowSteps} style={{ gridTemplateColumns: `repeat(${exhibit.steps.length}, minmax(0, 1fr))` }}>
            {exhibit.steps.map((step, i) => (
              <li key={step.id} className={exhibit.gap && (i === exhibit.gap.from || i === exhibit.gap.to) ? s.flowStepHot : undefined}>
                <span className={s.flowNum}>{i + 1}</span>
                <strong>{step.label}</strong>
                <small>{step.who}{step.time ? ` · ${step.time}` : ""}</small>
                {i < exhibit.steps.length - 1 && <ArrowRight className={s.flowArrow} size={16} aria-hidden="true" />}
              </li>
            ))}
          </ol>
          {exhibit.gap && (
            <div className={s.flowGap} style={{ gridColumn: `${Math.min(exhibit.gap.from, exhibit.gap.to) + 1} / ${Math.max(exhibit.gap.from, exhibit.gap.to) + 2}`, ["--cols" as string]: exhibit.steps.length, ["--a" as string]: Math.min(exhibit.gap.from, exhibit.gap.to), ["--b" as string]: Math.max(exhibit.gap.from, exhibit.gap.to) }}>
              <span>{exhibit.gap.label}</span>
            </div>
          )}
          {exhibit.note && hl(`${exhibit.id}.note`, exhibit.note, "p", s.flowNote)}
        </div>
      );
  }
}
