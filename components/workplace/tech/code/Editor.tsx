"use client";
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Pin } from "lucide-react";
import { highlight, langOf } from "../lib/highlight";
import s from "../tech.module.css";

// A plain code editor: a transparent textarea over highlighted text, so typing, selection,
// undo and IME input stay native. Tab indents, Enter keeps indentation, Ctrl+Enter runs tests,
// and Ctrl+click (Cmd+click on a Mac) or F12 on a name asks where it's defined.

type Props = {
  path: string;
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
  onRun?: () => void;
  hot?: [number, number] | null;
  flash?: number | null;
  onPin?: (from: number, to: number, text: string) => void;
  pinLabel?: string;
  onDefinition?: (word: string) => void;
};

// The identifier around a position in the text, if there is one.
export function wordAt(text: string, at: number): string | null {
  const isWord = (c: string | undefined) => Boolean(c && /[\w$]/.test(c));
  let start = at, end = at;
  while (start > 0 && isWord(text[start - 1])) start--;
  while (end < text.length && isWord(text[end])) end++;
  const word = text.slice(start, end);
  return /^[A-Za-z_$][\w$]*$/.test(word) ? word : null;
}

export default function Editor({ path, value, readOnly, onChange, onRun, hot, flash, onPin, pinLabel, onDefinition }: Props) {
  const lang = langOf(path);
  const tokens = useMemo(() => highlight(value, lang), [value, lang]);
  const area = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<[number, number] | null>(null);
  const [sel, setSel] = useState<{ from: number; to: number } | null>(null);

  useLayoutEffect(() => {
    const el = area.current, p = pendingSel.current;
    if (el && p) { el.setSelectionRange(p[0], p[1]); pendingSel.current = null; }
  });

  function replace(start: number, end: number, text: string, caret: [number, number]) {
    const next = value.slice(0, start) + text + value.slice(end);
    pendingSel.current = caret;
    onChange(next);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    const { selectionStart: a, selectionEnd: b } = el;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); onRun?.(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); return; }
    if (e.key === "F12" && onDefinition) { e.preventDefault(); const w = wordAt(value, a); if (w) onDefinition(w); return; }
    if (readOnly) return;
    if (e.key === "Tab") {
      e.preventDefault();
      const lineStart = value.lastIndexOf("\n", a - 1) + 1;
      if (a === b && !e.shiftKey) { replace(a, b, "  ", [a + 2, a + 2]); return; }
      const end = value.indexOf("\n", b - (b > a && value[b - 1] === "\n" ? 1 : 0));
      const blockEnd = end < 0 ? value.length : end;
      const block = value.slice(lineStart, blockEnd);
      const lines = block.split("\n");
      const changed = e.shiftKey ? lines.map(l => l.replace(/^ {1,2}/, "")) : lines.map(l => "  " + l);
      const text = changed.join("\n");
      replace(lineStart, blockEnd, text, [lineStart, lineStart + text.length]);
      return;
    }
    if (e.key === "Enter" && !e.altKey) {
      e.preventDefault();
      const lineStart = value.lastIndexOf("\n", a - 1) + 1;
      const line = value.slice(lineStart, a);
      const indent = line.match(/^\s*/)?.[0] ?? "";
      const extra = /[{([]\s*$/.test(line) ? "  " : "";
      const text = "\n" + indent + extra;
      replace(a, b, text, [a + text.length, a + text.length]);
    }
  }

  function track() {
    const el = area.current;
    if (!el || !onPin) return;
    const { selectionStart: a, selectionEnd: b } = el;
    if (a === b) { setSel(null); return; }
    const from = value.slice(0, a).split("\n").length;
    const to = value.slice(0, Math.max(a, b - 1)).split("\n").length;
    setSel({ from, to });
  }

  const lineCount = tokens.length;
  const lineText = (from: number, to: number) => value.split("\n").slice(from - 1, to).join("\n");
  return (
    <div className={`${s.editor} ${s.mono}`} data-editor={path}>
      <div className={s.gutter} aria-hidden="true">
        {Array.from({ length: lineCount }, (_, i) => <div key={i} data-hot={hot && i + 1 >= hot[0] && i + 1 <= hot[1] ? "true" : undefined}>{i + 1}</div>)}
      </div>
      <div className={s.codeLayer}>
        <div className={s.pre} aria-hidden="true">
          {tokens.map((line, i) => (
            <span key={i} className={s.line} data-line={i + 1} data-hot={hot && i + 1 >= hot[0] && i + 1 <= hot[1] ? "true" : undefined} data-flash={flash === i + 1 ? "true" : undefined}>
              {line.map((t, j) => <span key={j} className={t.k === "plain" ? undefined : s[`t-${t.k}`]}>{t.s}</span>)}
            </span>
          ))}
        </div>
        <textarea data-agent-nofill ref={area} className={s.area} value={value} readOnly={readOnly} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" wrap="off"
          aria-label={readOnly ? `${path}, read only` : `Editing ${path}`} data-tour="editor"
          onChange={e => onChange(e.target.value)} onKeyDown={onKey} onSelect={track} onKeyUp={track} onBlur={() => window.setTimeout(() => setSel(null), 200)}
          onMouseUp={e => {
            if ((e.metaKey || e.ctrlKey) && onDefinition) {
              const el = e.currentTarget;
              if (el.selectionStart === el.selectionEnd) { const w = wordAt(value, el.selectionStart); if (w) { onDefinition(w); return; } }
            }
            track();
          }} />
        {sel && onPin && (
          <div className={s.pinBar} style={{ top: (sel.from - 1) * 20 - 36, right: 16 }}>
            <button className="pinNow" onMouseDown={e => e.preventDefault()} onClick={() => { onPin(sel.from, sel.to, lineText(sel.from, sel.to)); setSel(null); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: 8, background: "#0C1B2A", color: "#fff" }}>
              <Pin size={13} />{pinLabel ?? "Pin"} {sel.from === sel.to ? `line ${sel.from}` : `lines ${sel.from} to ${sel.to}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
