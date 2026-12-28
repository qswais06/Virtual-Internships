"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Character from "@/components/workplace/Character";
import { Brand } from "./Brand";
import "./sprint.css";

export default function Join({ token, name, team, back }: { token: string; name: string; team: string; back: boolean }) {
  const router = useRouter(), [ok, setOk] = useState(back), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setErr("");
    const r = await fetch("/api/sprint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "join", token }) }).catch(() => null);
    if (r?.ok) { router.push("/sprint"); return; }
    setBusy(false); setErr((await r?.json().catch(() => null))?.error ?? "Something went wrong. Try again.");
  }
  return <div className="lx"><header className="top"><Brand /></header><main className="stage" style={{ flex: 1 }}><div className="in" style={{ maxWidth: 860, paddingTop: "3vh" }}>
   <div className="card hello"><div className="pose"><Character name="mentor" /></div><div className="txt">
    <p className="eye">{team}</p><h1>{back ? `Welcome back, ${name}` : `Hi ${name}, come in`}</h1>{!back && <p className="soft">Three days as a backend intern. Before you begin, this is what the company will see.</p>}
    {!back && <div className="stack small"><p>The company running this sprint sees everything you do here: your answers, how long steps take, what you say to the mentor and the owner, your notes, your drawings, your code, and what you write to your team.</p><p>AI helps read your answers and writes your report, and it can be wrong. People at the company decide what happens next, not a score.</p><p>The mentor and the shop owner are drawn characters with voices made by AI. When you talk, your voice is turned into text while the conversation is open, by your browser (Chrome sends it to Google for this) or by the voice service Retell. We keep the text, not the sound.</p><p>Do not write private things here. This is a simulation: the shop and its owner are not real, and if you work alone you can invite a teammate who is also AI.</p>
      <label className="row" style={{ flexWrap: "nowrap", minHeight: 44 }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} style={{ width: 20, height: 20 }} /> I understand, and I want to take part</label></div>}
    {err && <p className="err">{err}</p>}<div><button className="btn" disabled={!ok || busy} onClick={go}>{back ? "Continue" : "Start"} <ArrowRight aria-hidden /></button></div>
    <p className="soft small">Keep your link private. Anyone who has it can continue as you.</p>
   </div></div>
  </div></main></div>;
}
