import type { Cell, CellFormat } from "../types";

export function formatCell(value: Cell, format: CellFormat): string {
  if (value === null || value === undefined || value === "") return format === "text" ? "" : "n/a";
  if (typeof value === "string") return value;
  switch (format) {
    case "int": return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
    case "dec1": return value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    case "dec2": return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "jod": return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
    case "jod2": return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "pct": return `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
    default: return String(value);
  }
}

export type Stats = { count: number; numeric: number; sum: number; avg: number; min: number; max: number };

export function stats(values: Cell[]): Stats {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
    count: values.filter(v => v !== null && v !== "").length,
    numeric: nums.length,
    sum,
    avg: nums.length ? sum / nums.length : 0,
    min: nums.length ? Math.min(...nums) : 0,
    max: nums.length ? Math.max(...nums) : 0,
  };
}

export const fmt = (n: number, digits = 2) => n.toLocaleString("en-US", { maximumFractionDigits: digits });

export function statsLine(s: Stats) {
  if (!s.numeric) return `${s.count} cells`;
  return `Sum ${fmt(s.sum)} · Average ${fmt(s.avg)} · Count ${s.numeric} · Min ${fmt(s.min)} · Max ${fmt(s.max)}`;
}

export function columnLetter(i: number) {
  let s = "", n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
