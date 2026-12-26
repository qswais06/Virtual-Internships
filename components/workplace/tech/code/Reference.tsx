"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { REF_GROUPS, REFERENCE } from "../content/reference";
import s from "../tech.module.css";

// The Docs tab: the team's JavaScript reference, next to the code. Ctrl+click on a built in
// name in the editor opens it at that entry.
export default function Reference({ focus }: { focus: { id: string; at: number } | null }) {
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const list = useMemo(() => REFERENCE.filter(e => !q || `${e.name} ${e.what} ${e.keys.join(" ")} ${e.group}`.toLowerCase().includes(q)), [q]);

  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => {
      const el = box.current?.querySelector<HTMLElement>(`[data-ref="${focus.id}"]`);
      el?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);
    return () => window.clearTimeout(t);
  }, [focus]);

  return (
    <div className={s.reference} ref={box} data-tour="docs">
      <div className={s.refHead}>
        <BookOpen size={15} /><strong>JavaScript reference</strong>
        <span className={s.muted} style={{ fontSize: 12 }}>Ctrl+click a name in the code to jump here</span>
      </div>
      <label className={s.refSearch}><Search size={13} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search, for example replace or round" aria-label="Search the reference" /></label>
      {REF_GROUPS.map(group => {
        const entries = list.filter(e => e.group === group);
        if (!entries.length) return null;
        return (
          <div key={group} className={s.refGroup}>
            <h4>{group}</h4>
            {entries.map(e => (
              <article key={e.id} className={s.refEntry} data-ref={e.id} data-focus={focus?.id === e.id ? "true" : undefined}>
                <code className={s.refName}>{e.name}</code>
                <p>{e.what}</p>
                <pre className={s.mono} dir="auto">{e.example}</pre>
                {e.note && <p className={s.refNote}>{e.note}</p>}
              </article>
            ))}
          </div>
        );
      })}
      {!list.length && <div className={s.empty}>Nothing in the reference matches. Search the code instead, or ask your mentor.</div>}
    </div>
  );
}
