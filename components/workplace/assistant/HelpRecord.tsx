"use client";
import { useEffect, useState } from "react";
import { readHelp, type HelpEntry } from "./Assistant";
import type { Vi } from "./protocol";

// Part of the intern's record: every question to the mentor or manager, and what they showed or
// drafted. It keeps what the intern did alone separate from what they did with help.

const WHO = { mentor: "Your mentor", manager: "Your manager" } as const;

export default function HelpRecord({ vi, className, titleClassName }: { vi: Vi; className?: string; titleClassName?: string }) {
  const [log, setLog] = useState<HelpEntry[]>([]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage once, after mount
  useEffect(() => { setLog(readHelp(vi).log); }, [vi]);
  if (!log.length) return null;
  const drafted = log.filter(e => e.did.some(d => d.startsWith("Drafted"))).length;
  return (
    <section className={className} aria-label="Help you asked for">
      <h3 className={titleClassName} style={titleClassName ? undefined : { margin: "0 0 6px", fontSize: 16 }}>Help you asked for</h3>
      <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--muted-foreground)" }}>
        {log.length} question{log.length === 1 ? "" : "s"} to your mentor and manager{drafted ? `, ${drafted} with a draft written for you` : ""}. Asking early is normal; this shows where help came in.
      </p>
      <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 13.5, lineHeight: 1.45 }}>
        {log.slice().reverse().slice(0, 40).map(e => (
          <li key={e.id}>
            <b>Day {e.day}</b>, {e.via === "voice" ? "asked aloud" : "typed"}: &ldquo;{e.question}&rdquo; <span style={{ color: "var(--muted-foreground)" }}>{WHO[e.speaker]}{e.did.length ? `: ${e.did.join("; ")}` : " answered"}.</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
