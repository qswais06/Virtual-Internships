"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3, Download, Pin, Table2 } from "lucide-react";
import type { Cell, TableExhibit } from "../types";
import type { CellAnchor, Evidence } from "../store";
import { COLORS } from "../content/program";
import { columnLetter, formatCell, stats, statsLine } from "./format";
import { cellAnchor } from "./anchor";
import { tables } from "./registry";
import ExhibitChart from "./ExhibitChart";
import s from "./reader.module.css";

type Sel = { r1: number; c1: number; r2: number; c2: number };

function csv(exhibit: TableExhibit) {
  const esc = (v: Cell) => { const t = v === null ? "" : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return [exhibit.columns.map(c => esc(c.label)).join(","), ...exhibit.rows.map(r => r.map(esc).join(","))].join("\n");
}

export default function ExhibitTable({ exhibit, pinned, onPin, register = false }: { exhibit: TableExhibit; pinned: Evidence[]; onPin: (anchor: CellAnchor) => void; register?: boolean }) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [sel, setSel] = useState<Sel | null>(null);
  const [mode, setMode] = useState<"table" | "chart">("table");
  const dragging = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const cols = exhibit.columns;

  const order = useMemo(() => {
    const idx = exhibit.rows.map((_, i) => i);
    if (!sort) return idx;
    const c = cols.findIndex(col => col.key === sort.key);
    const dayOrder = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const key = (v: Cell) => (typeof v === "string" && dayOrder.includes(v) ? dayOrder.indexOf(v) : v);
    return idx.sort((a, b) => {
      const va = key(exhibit.rows[a][c]), vb = key(exhibit.rows[b][c]);
      if (va === vb) return a - b;
      if (va === null || va === "") return 1;
      if (vb === null || vb === "") return -1;
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [exhibit.rows, cols, sort]);

  const box = sel && { r1: Math.min(sel.r1, sel.r2), r2: Math.max(sel.r1, sel.r2), c1: Math.min(sel.c1, sel.c2), c2: Math.max(sel.c1, sel.c2) };
  const selectedValues: Cell[] = [];
  if (box) for (let r = box.r1; r <= box.r2; r++) for (let c = box.c1; c <= box.c2; c++) selectedValues.push(exhibit.rows[order[r]][c]);
  const selStats = stats(selectedValues);

  const pinCells = new Map<string, Evidence>();
  for (const e of pinned) if (e.anchor.kind === "cells") for (const r of e.anchor.rows) for (const c of e.anchor.cols) pinCells.set(`${r}:${c}`, e);

  function anchorFor(b: NonNullable<typeof box>): CellAnchor {
    return cellAnchor(exhibit, order.slice(b.r1, b.r2 + 1), Array.from({ length: b.c2 - b.c1 + 1 }, (_, i) => b.c1 + i));
  }

  // Re-registered after every render so the walkthrough always sees the current order and selection.
  useEffect(() => {
    if (!register) return;
    const api = {
      sortBy: (key: string | null, dir: "asc" | "desc" = "asc") => { setSort(key ? { key, dir } : null); setSel(null); },
      selectRows: (predicate: (row: Cell[]) => boolean, keys: string[]) => {
        const shown = order.map((orig, display) => ({ orig, display })).filter(x => predicate(exhibit.rows[x.orig]));
        if (!shown.length) return;
        const cIdx = keys.map(k => cols.findIndex(c => c.key === k)).filter(i => i >= 0);
        setSel({ r1: shown[0].display, r2: shown[shown.length - 1].display, c1: Math.min(...cIdx), c2: Math.max(...cIdx) });
      },
      clear: () => setSel(null),
      cellRect: (rowIndex: number, key: string) => {
        const display = order.indexOf(rowIndex);
        const c = cols.findIndex(col => col.key === key);
        return gridRef.current?.querySelector(`[data-cell="${display}:${c}"]`)?.getBoundingClientRect() ?? null;
      },
      pin: () => { const cur = sel; if (!cur) return; const b = { r1: Math.min(cur.r1, cur.r2), r2: Math.max(cur.r1, cur.r2), c1: Math.min(cur.c1, cur.c2), c2: Math.max(cur.c1, cur.c2) }; onPin(anchorFor(b)); },
    };
    tables.set(exhibit.id, api);
    return () => { if (tables.get(exhibit.id) === api) tables.delete(exhibit.id); };
  });

  useEffect(() => {
    const stop = () => { dragging.current = false; };
    window.addEventListener("mouseup", stop);
    return () => window.removeEventListener("mouseup", stop);
  }, []);

  function onKey(e: React.KeyboardEvent) {
    const max = { r: order.length - 1, c: cols.length - 1 };
    const cur = sel ?? { r1: 0, c1: 0, r2: 0, c2: 0 };
    const move: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };
    if (e.key in move) {
      e.preventDefault();
      const [dr, dc] = move[e.key];
      const r = Math.max(0, Math.min(max.r, cur.r2 + dr)), c = Math.max(0, Math.min(max.c, cur.c2 + dc));
      setSel(e.shiftKey && sel ? { ...cur, r2: r, c2: c } : { r1: r, c1: c, r2: r, c2: c });
    } else if (e.key === "Escape") setSel(null);
    else if ((e.key === "Enter" || e.key === "p") && box) { e.preventDefault(); onPin(anchorFor(box)); }
  }

  return (
    <div className={s.tableWrap}>
      <div className={s.tableTools}>
        {exhibit.chart && (
          <div className={s.segmented} role="group" aria-label="Exhibit view">
            <button aria-pressed={mode === "table"} onClick={() => setMode("table")}><Table2 size={14} />Table</button>
            <button aria-pressed={mode === "chart"} onClick={() => setMode("chart")}><BarChart3 size={14} />Chart</button>
          </div>
        )}
        <span className={s.toolHint}>{mode === "table" ? "Drag across cells to add them up. Click a column name to sort." : exhibit.chart?.label}</span>
        <button className={s.ghostButton} onClick={() => {
          const blob = new Blob([csv(exhibit)], { type: "text/csv;charset=utf-8" });
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${exhibit.id}.csv`; a.click(); URL.revokeObjectURL(a.href);
        }}><Download size={14} />CSV</button>
      </div>
      {mode === "chart" && exhibit.chart ? <ExhibitChart exhibit={exhibit} /> : (
        <>
          <div ref={gridRef} className={s.grid} tabIndex={0} role="grid" aria-label={`Exhibit ${exhibit.number}: ${exhibit.title}`} aria-rowcount={order.length} onKeyDown={onKey}>
            <table>
              <thead>
                <tr className={s.letters}>
                  <th aria-hidden="true" />
                  {cols.map((c, ci) => <th key={c.key} aria-hidden="true"><button tabIndex={-1} onClick={() => setSel({ r1: 0, r2: order.length - 1, c1: ci, c2: ci })} title="Select the whole column">{columnLetter(ci)}</button></th>)}
                </tr>
                <tr>
                  <th className={s.rowNum} aria-hidden="true">#</th>
                  {cols.map(c => {
                    const active = sort?.key === c.key;
                    return (
                      <th key={c.key} scope="col" className={c.wide ? s.wideCol : undefined} aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}>
                        <button className={s.sortButton} onClick={() => { setSel(null); setSort(!active ? { key: c.key, dir: "asc" } : sort!.dir === "asc" ? { key: c.key, dir: "desc" } : null); }}>
                          {c.label}{active && (sort!.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {order.map((orig, r) => (
                  <tr key={orig}>
                    <th className={s.rowNum} scope="row"><button tabIndex={-1} onClick={() => setSel({ r1: r, r2: r, c1: 0, c2: cols.length - 1 })}>{r + 1}</button></th>
                    {cols.map((c, ci) => {
                      const v = exhibit.rows[orig][ci];
                      const inSel = box && r >= box.r1 && r <= box.r2 && ci >= box.c1 && ci <= box.c2;
                      const pin = pinCells.get(`${orig}:${ci}`);
                      return (
                        <td key={c.key} data-cell={`${r}:${ci}`}
                          className={[c.format === "text" ? s.textCell : s.numCell, inSel ? s.selected : "", c.wide ? s.wideCol : ""].join(" ")}
                          style={pin && !inSel ? { background: COLORS[pin.color].fill } : undefined}
                          onMouseDown={e => { e.preventDefault(); dragging.current = true; setSel(e.shiftKey && sel ? { ...sel, r2: r, c2: ci } : { r1: r, c1: ci, r2: r, c2: ci }); gridRef.current?.focus({ preventScroll: true }); }}
                          onMouseEnter={() => { if (dragging.current) setSel(cur => cur ? { ...cur, r2: r, c2: ci } : cur); }}>
                          {formatCell(v, c.format)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={s.statusBar} aria-live="polite">
            {box ? (
              <>
                <span className={s.statsText}>{selStats.numeric ? statsLine(selStats) : `${selStats.count} cells selected`}</span>
                <button className={s.pinButton} data-tour="pin-button" onClick={() => onPin(anchorFor(box))}><Pin size={13} />Pin to my notes</button>
              </>
            ) : <span className={s.statsText}>{exhibit.rows.length} rows · select cells to see sum and average</span>}
          </div>
        </>
      )}
      {exhibit.notes?.length ? <ul className={s.exhibitNotes}>{exhibit.notes.map(n => <li key={n}>{n}</li>)}</ul> : null}
    </div>
  );
}
