import type { Cell, TableExhibit } from "../types";
import type { CellAnchor } from "../store";
import { stats, statsLine } from "./format";

// Builds the pinned evidence anchor for a block of table cells. Rows are original row indices,
// so a pin survives re-sorting the table.
export function cellAnchor(exhibit: TableExhibit, rows: number[], cols: number[]): CellAnchor {
  const names = cols.map(c => exhibit.columns[c].label).join(", ");
  const first = exhibit.rows[rows[0]][0], last = exhibit.rows[rows[rows.length - 1]][0];
  const dayCol = exhibit.columns.findIndex(c => c.key === "day");
  const days = dayCol >= 0 ? [...new Set(rows.map(r => exhibit.rows[r][dayCol]))] : [];
  const span = rows.length === 1 ? `${first}` : `${rows.length} rows, ${first} to ${last}`;
  const label = `Exhibit ${exhibit.number}: ${names} (${span}${days.length === 1 && rows.length > 1 ? `, all ${days[0]}` : ""})`;
  const values: Cell[] = rows.flatMap(r => cols.map(c => exhibit.rows[r][c]));
  return { kind: "cells", exhibit: exhibit.id, rows, cols, label, summary: statsLine(stats(values)) };
}
