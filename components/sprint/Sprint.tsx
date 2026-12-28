"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DAY1_STEPS, DAY3_STEPS } from "@/lib/sprint/content";
import type { StudentState } from "@/lib/sprint/types";
import { Brand } from "./Brand";
import { Face } from "./bits";
import Day1 from "./Day1";
import Day2 from "./Day2";
import Day3 from "./Day3";
import { stepDone, useGet, type Act, type Extras } from "./mentor";
import "./sprint.css";

const QUIET = new Set(["open", "look", "notes", "run", "startClient", "place", "pad", "marks", "react", "done", "talk", "tell", "sync", "help", "missed", "design", "slip", "edit", "git", "check", "night", "lesson", "showLine", "room", "drill"]), SAYS = new Set(["marks", "talk", "tell", "help", "missed", "design", "git", "night", "lesson", "showLine", "room", "drill"]); // saved without blocking the screen
export default function Sprint() {
  const [s, setS] = useState<StudentState | null>(null), [err, setErr] = useState(""), [gone, setGone] = useState(false), [busy, setBusy] = useState(""), [day, setDay] = useState(0);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = seq.current;
    try { const r = await fetch("/api/sprint", { cache: "no-store" }); if (r.status === 401) { setGone(true); return; } if (r.ok) { const v = await r.json() as StudentState; if (n === seq.current) setS(v); } } catch { /* offline: the next poll tries again */ }
  }, []);
  useEffect(() => { const first = setTimeout(load, 0), t = setInterval(() => { if (!document.hidden) void load(); }, 3000); return () => { clearTimeout(first); clearInterval(t); }; }, [load]);
  const extras = useGet<Extras>(s ? "extras" : null);
  const act: Act = useCallback(async (type, input = {}) => {
    if (!QUIET.has(type)) setBusy(type); if (!QUIET.has(type) || SAYS.has(type)) setErr("");
    try {
      const r = await fetch("/api/sprint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, type }) }), v = await r.json();
      if (!r.ok) { if (!QUIET.has(type) || SAYS.has(type)) setErr(v.error ?? "Something went wrong. Try again."); return null; }
      seq.current++; setS(v.state); return v;
    } catch { if (!QUIET.has(type) || SAYS.has(type)) setErr("You seem to be offline. Your text is still here, try again."); return null; } finally { if (!QUIET.has(type)) setBusy(""); }
  }, []);
  const speaks = s?.speaks; useEffect(() => { if (speaks) void fetch("/api/sprint/say?wake=1").catch(() => {}); }, [speaks]); // so the first answer does not have to wait for the voice to load
  if (gone) return <div className="lx"><header className="top"><Brand /></header><main className="stage"><div className="in"><h1>Open your invite link to start</h1><p>It is the link the company sent you. It also brings you back to where you stopped.</p></div></main></div>;
  if (!s || !extras) return <div className="lx"><header className="top"><Brand /></header><main className="stage"><div className="in"><p className="soft">Opening your sprint</p></div></main></div>;
  const one = DAY1_STEPS.filter(x => stepDone(s, x)).length / DAY1_STEPS.length, asked = s.messages.some(m => m.thread === "client" && m.role === "student");
  const two = ((asked ? 1 : 0) + (s.meeting?.left ? 1 : 0) + (s.git?.made ? 1 : 0) + (s.designDone ? 1 : 0) + (s.solution?.sentAt ? 1 : 0)) / 5, three = (DAY3_STEPS.filter(x => stepDone(s, x)).length + (s.report ? 1 : 0)) / 5;
  const at = day || (s.team.day >= 3 && (three > 0 || s.solution?.sentAt) ? 3 : s.team.day >= 2 && (asked || stepDone(s, "wrap")) ? 2 : 1), i = (id: string) => s.mates.findIndex(m => m.id === id);
  return (
    <div className="lx">
      <header className="top"><Brand />
        <nav className="track" aria-label="Days">{[["Day 1: learn it", one], ["Day 2: solve it together", two], ["Day 3: keep it alive", three]].map(([l, v], n) => <button key={n} aria-current={at === n + 1 ? "step" : undefined} disabled={s.team.day < n + 1} onClick={() => setDay(n + 1)}><div className="bar"><i style={{ width: `${Number(v) * 100}%` }} /></div>{l}</button>)}</nav>
        <div className="mates">{s.mates.map(m => <Face key={m.id} name={m.name} i={i(m.id)} on={m.online} />)}</div></header>
      {err && <p className="err" role="alert" style={{ margin: "12px 22px 0" }}>{err}</p>}
      {at === 1 ? <Day1 key="1" s={s} act={act} busy={busy} extras={extras} onNext={() => setDay(2)} /> : at === 2 ? <Day2 key="2" s={s} act={act} busy={busy} extras={extras} onNext={() => setDay(3)} /> : <Day3 key="3" s={s} act={act} busy={busy} extras={extras} />}
    </div>
  );
}
