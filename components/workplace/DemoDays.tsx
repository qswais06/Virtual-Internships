"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

// Founder demo control in the top bar: step or jump to any day and see it the way a sample intern
// who did the earlier days would see it. Preview only.
export default function DemoDays({ day, days, onPick }: { day: number; days: { day: number; title: string }[]; onPick: (day: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  const last = days[days.length - 1]?.day ?? 10;
  const step = { width: 28, height: 28, display: "inline-grid", placeItems: "center", borderRadius: 8, color: "#20414F" } as const;
  return (
    <div ref={box} data-agent-ignore style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 2, padding: 2, borderRadius: 10, background: "#EEF6F8", border: "1px solid #CFE3E8", flex: "none" }}>
      <button style={{ ...step, opacity: day <= 1 ? 0.35 : 1 }} disabled={day <= 1} onClick={() => onPick(day - 1)} aria-label="Show the previous day" title="Previous day"><ChevronLeft size={16} /></button>
      <button onClick={() => setOpen(v => !v)} aria-expanded={open} aria-haspopup="menu" title="Show any day as a sample intern would see it"
        style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 28, padding: "0 8px", borderRadius: 8, fontSize: 12.5, fontWeight: 700, color: "#0C3B45", whiteSpace: "nowrap" }}>
        Demo: Day {day}<ChevronDown size={14} />
      </button>
      <button style={{ ...step, opacity: day >= last ? 0.35 : 1 }} disabled={day >= last} onClick={() => onPick(day + 1)} aria-label="Show the next day" title="Next day"><ChevronRight size={16} /></button>
      {open && (
        <div role="menu" style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 50, width: 300, background: "#fff", border: "1px solid #DCE4EB", borderRadius: 12, boxShadow: "0 16px 40px rgba(12, 27, 42, 0.18)", padding: 6 }}>
          <p style={{ margin: "4px 8px 6px", fontSize: 11.5, color: "#5B6B7B", lineHeight: 1.4 }}>Each day opens as a sample intern who did the earlier days would see it. Your own work is kept and can be restored from the ⋯ menu.</p>
          {days.map(d => (
            <button key={d.day} role="menuitem" onClick={() => { setOpen(false); onPick(d.day); }}
              style={{ display: "flex", width: "100%", gap: 10, alignItems: "baseline", textAlign: "left", padding: "7px 8px", borderRadius: 8, fontSize: 13, background: d.day === day ? "#EEF6F8" : undefined, fontWeight: d.day === day ? 700 : 500, color: "#0C1B2A" }}>
              <span style={{ width: 44, flex: "none", color: "#00657A", fontWeight: 700 }}>Day {d.day}</span>{d.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
