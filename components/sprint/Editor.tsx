"use client";
import { useRef } from "react";
import { paint } from "./bits";
import "./build.css";

// A small code editor: numbers, colours, and a normal text box on top, so typing, undo, selecting
// and screen readers work the way people know. mark: a class for a line. Tab puts two spaces;
// Escape and then Tab leaves the box.
export function Editor({ value, onChange, readOnly, rows = 10, mark, label = "Your code", file, note }: { value: string; onChange?: (v: string) => void; readOnly?: boolean; rows?: number; mark?: (n: number, t: string) => string; label?: string; file?: string; note?: React.ReactNode }) {
  const out = useRef(false), lines = value.split("\n"), change = (t: HTMLTextAreaElement, a: number, b: number, put: string, to: number) => { onChange?.(value.slice(0, a) + put + value.slice(b)); requestAnimationFrame(() => t.setSelectionRange(to, to)); };
  return <figure className="ed">{(file || note) && <figcaption><b>{file}</b><span>{note}</span></figcaption>}
    <div className="edbox" style={{ minHeight: `calc(${rows} * 1.7em + 28px)` }}>
      <div className="edlines" aria-hidden>{lines.map((l, i) => <div key={i} className={mark?.(i + 1, l) ?? ""}><i>{i + 1}</i><span>{paint(l)}{l ? "" : " "}</span></div>)}</div>
      <textarea spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label={file ? `${label}, ${file}` : label} value={value} readOnly={readOnly} wrap="off" onChange={e => onChange?.(e.target.value)} onBlur={() => { out.current = false; }}
        onKeyDown={e => {
          const t = e.currentTarget, a = t.selectionStart, b = t.selectionEnd; if (readOnly) return;
          if (e.key === "Escape") { out.current = true; return; }
          if (e.key === "Tab" && !out.current) { e.preventDefault(); if (e.shiftKey) { const from = value.lastIndexOf("\n", a - 1) + 1, n = /^ {0,2}/.exec(value.slice(from))![0].length; change(t, from, from + n, "", Math.max(from, a - n)); } else change(t, a, b, "  ", a + 2); return; }
          if (e.key === "Enter" && !e.nativeEvent.isComposing) { // the next line starts where this one does, two further in after a bracket
            e.preventDefault(); const from = value.lastIndexOf("\n", a - 1) + 1, pad = /^ */.exec(value.slice(from, a))![0], open = /[{([]\s*$/.test(value.slice(from, a)), put = `\n${pad}${open ? "  " : ""}`, close = open && /^\s*[})\]]/.test(value.slice(b).split("\n")[0]);
            change(t, a, b, close ? `${put}\n${pad}` : put, a + put.length);
          }
          if (e.key !== "Shift") out.current = false;
        }} />
    </div></figure>;
}
