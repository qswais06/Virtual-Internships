"use client";
import { useState } from "react";
import { Inbox, Star } from "lucide-react";
import type { Category, DocId, HighlightColor } from "../types";
import { CATEGORIES, COLORS } from "../content/program";
import { useStore } from "../store";
import { evidenceFor } from "../selectors";
import p from "../panel.module.css";

export default function CaseBoard({ doc, onSource, onAskData }: { doc: DocId; onSource: (id: string) => void; onAskData: (seed: string) => void }) {
  const { state, dispatch } = useStore();
  const [filter, setFilter] = useState<Category | "all" | "starred">("all");
  const all = evidenceFor(state, doc);
  const items = all.filter(e => filter === "all" || (filter === "starred" ? e.starred : e.category === filter));

  return (
    <div className={p.board}>
      <div className={p.boardHead}>
        <h2>My notes on this {doc === "brief" ? "document" : "case"}</h2>
        <div className={p.chips}>
          <button className={p.chipButton} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All {all.length}</button>
          <button className={p.chipButton} aria-pressed={filter === "starred"} onClick={() => setFilter("starred")}><Star size={12} /> Key findings</button>
          {(Object.keys(CATEGORIES) as Category[]).map(k => <button key={k} className={p.chipButton} aria-pressed={filter === k} onClick={() => setFilter(k)}>{CATEGORIES[k].label}</button>)}
        </div>
      </div>
      <div className={p.boardCols}>
        {(Object.keys(COLORS) as HighlightColor[]).map(color => {
          const list = items.filter(e => e.color === color);
          return (
            <section key={color} className={p.boardCol} aria-label={COLORS[color].label}>
              <header><i style={{ background: COLORS[color].edge }} />{COLORS[color].label}<span>{list.length}</span></header>
              {list.length === 0 && <p className={p.boardEmpty}>{COLORS[color].hint}.</p>}
              {list.map(e => (
                <article key={e.id} className={p.boardCard}>
                  <blockquote>{e.anchor.kind === "text" ? `"${e.anchor.quote}"` : `${e.anchor.label}. ${e.anchor.summary}`}</blockquote>
                  {e.note && <p dir="auto">{e.note}</p>}
                  <footer>
                    <button onClick={() => dispatch({ type: "updateEvidence", id: e.id, patch: { starred: !e.starred } })} aria-label={e.starred ? "Remove key finding" : "Mark as key finding"} style={{ color: e.starred ? "#D4A106" : undefined }}><Star size={13} fill={e.starred ? "currentColor" : "none"} /></button>
                    {e.category && <span>{CATEGORIES[e.category].label}</span>}
                    <span>Day {e.day}</span>
                    <span style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
                      {color === "question" && doc !== "brief" && <button onClick={() => onAskData(e.note || (e.anchor.kind === "text" ? e.anchor.quote : e.anchor.label))}><Inbox size={12} /> Ask for it</button>}
                      {e.anchor.kind === "text" && <button onClick={() => onSource(e.id)}>Source</button>}
                    </span>
                  </footer>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
