"use client";
import type { ReactNode } from "react";

export const initials = (n: string) => { const w = n.replace(/\(.*\)/, "").trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)![0] : "")).toUpperCase(); };
const HUES = ["#bfe3eb", "#fbe3b3", "#c9ecd5", "#cfdcfb", "#f8d2d3", "#ddd6f3"];
export const hue = (i: number) => HUES[((i % HUES.length) + HUES.length) % HUES.length];
export const Face = ({ name, i, on }: { name: string; i: number; on?: boolean }) => <span className={`face ${on ? "on" : ""}`} style={{ background: hue(i) }} title={`${name}${on ? ", here now" : ""}`}>{initials(name)}</span>;

const TOKENS = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`?)|\b(async|await|function|const|let|for|of|if|return|try|catch|throw|new|continue|SELECT|FROM|WHERE|ORDER BY|LIMIT|UPDATE|SET|JOIN|ON|RETURNING|CREATE INDEX|AND|DESC)\b/g;
export function paint(line: string): ReactNode[] {
  const out: ReactNode[] = []; let last = 0;
  for (const m of line.matchAll(TOKENS)) {
    out.push(line.slice(last, m.index), <span key={m.index} className={m[1] ? "cm" : m[2] ? "st" : "kw"}>{m[0]}</span>); last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}
export function Code({ file, label, code, mark, onLine }: { file: string; label?: string; code: string; mark?: (n: number, text: string) => string; onLine?: (n: number) => void }) {
  return (
    <div className="code"><header><span>{file}</span><span>{label}</span></header><div className="lines">
      {code.split("\n").map((t, i) => {
        const cls = `ln ${mark?.(i + 1, t) ?? ""}`, body = <><span>{i + 1}</span><span>{paint(t) }{t ? "" : " "}</span></>;
        return onLine ? <button key={i} type="button" className={cls} onClick={() => onLine(i + 1)} aria-label={`Line ${i + 1}: ${t.trim() || "empty"}`}>{body}</button> : <div key={i} className={cls}>{body}</div>;
      })}
    </div></div>
  );
}
export const changed = (other: string, cls: string) => { const set = new Set(other.split("\n").map(s => s.trim())); return (_: number, t: string) => (t.trim() && !set.has(t.trim()) ? cls : ""); };

// Something from a board, a branch or a test that somebody brings into the chat.
export type Piece = { by: string; title: string; body: string };
