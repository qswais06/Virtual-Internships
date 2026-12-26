"use client";
import { createElement, memo, type KeyboardEvent } from "react";
import { COLORS } from "../content/program";
import { segmentText, type Mark } from "./segments";
import s from "./reader.module.css";

type Props = {
  as?: "p" | "span" | "div"; blockId: string; text: string; marks: Mark[]; fresh?: string | null; className?: string;
  onExhibit?: (number: string) => void; onMark?: (id: string) => void;
};

export function sameMarks(a: Mark[], b: Mark[]) {
  return a.length === b.length && a.every((m, i) => m.id === b[i].id && m.start === b[i].start && m.end === b[i].end && m.color === b[i].color && m.quote === b[i].quote);
}

export const freshIn = (marks: Mark[], fresh?: string | null) => marks.find(m => m.id === fresh)?.id ?? null;

// A block only re-renders when its own highlights change. Typing a note or adding a highlight
// elsewhere in a long case leaves every other paragraph untouched.
function same(a: Props, b: Props) {
  return a.text === b.text && a.blockId === b.blockId && a.as === b.as && a.className === b.className && a.onExhibit === b.onExhibit && a.onMark === b.onMark
    && sameMarks(a.marks, b.marks) && freshIn(a.marks, a.fresh) === freshIn(b.marks, b.fresh);
}


function HighlightText({ as = "p", blockId, text, marks, fresh, className, onExhibit, onMark }: Props) {
  const segments = segmentText(text, marks, Boolean(onExhibit));
  return createElement(as, { "data-block": blockId, className },
      segments.map(seg => {
        const link = seg.exhibit && onExhibit;
        const inner = link ? (
          <span role="link" tabIndex={0} className={s.exRef}
            onClick={e => { if (!window.getSelection()?.toString()) { e.stopPropagation(); onExhibit!(seg.exhibit!); } }}
            onKeyDown={(e: KeyboardEvent) => { if (e.key === "Enter") onExhibit!(seg.exhibit!); }}>{seg.text}</span>
        ) : seg.text;
        if (!seg.marks.length) return <span key={seg.start}>{inner}</span>;
        const top = seg.marks[seg.marks.length - 1];
        return (
          <mark key={seg.start} data-ev={seg.marks.map(m => m.id).join(" ")}
            className={`${s.mark} ${seg.marks.some(m => m.id === fresh) ? s.fresh : ""}`}
            style={{ ["--hl" as string]: COLORS[top.color].fill, ["--hl-edge" as string]: COLORS[top.color].edge }}
            onClick={() => { if (!window.getSelection()?.toString()) onMark?.(top.id); }}>{inner}</mark>
        );
      }));
}

export default memo(HighlightText, same);
