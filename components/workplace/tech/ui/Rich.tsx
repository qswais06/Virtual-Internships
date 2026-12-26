"use client";
import s from "../tech.module.css";

// Text with `inline code` and fenced code blocks, as people write on chat and in reviews.
export default function Rich({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return (
    <span className={`${s.rich} ${className ?? ""}`}>
      {parts.map((p, i) => {
        if (p.startsWith("```")) return <pre key={i} className={s.mono} style={{ margin: "6px 0", padding: 8, background: "#0F1922", color: "#D6E2EA", borderRadius: 8, overflowX: "auto", fontSize: 12 }}>{p.replace(/^```\w*\n?/, "").replace(/```$/, "")}</pre>;
        if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i} className={s.mono}>{p.slice(1, -1)}</code>;
        return <span key={i}>{p}</span>;
      })}
    </span>
  );
}
