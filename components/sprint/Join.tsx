"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import Character from "@/components/workplace/Character";
import { Brand } from "./Brand";
import "./sprint.css";

export default function Join({ token, name, team, back }: { token: string; name: string; team: string; back: boolean }) {
  const [ok, setOk] = useState(back), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setErr("");
    const r = await fetch("/api/sprint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "join", token }) }).catch(() => null);
    if (r?.ok) { location.href = "/sprint"; return; }
    setBusy(false); setErr((await r?.json().catch(() => null))?.error ?? "Something went wrong. Try again.");
  }
  return <div className="lx"><header className="top"><Brand /></header><main className="stage" style={{ flex: 1 }}><div className="in" style={{ maxWidth: 860, paddingTop: "3vh" }}>
   <div className="card hello"><div className="pose"><Character name="mentor" /></div><div className="txt">
    <p className="eye">{team}</p><h1>{back ? `Welcome back, ${name}` : `Hi ${name}, your sprint starts here`}</h1>{!back && <p className="soft">Three days as a backend intern. Before you begin, this is what the company will see.</p>}
    {!back && <div className="stack small"><p>The company running this sprint sees everything you do here: your answers, how long steps take, what you ask the mentor, the client and the builder, your code, and what you write in the team room.</p><p>AI helps read your answers and writes your report, and it can be wrong. People at the company decide what happens next, not a score.</p><p>Your mentor is a drawn character with a voice made by AI. If you answer by speaking, AI turns it into text for you to check, and we do not keep the recording.</p><p>Do not write private things here. This is a simulation: the shop and its owner are not real.</p>
      <label className="row" style={{ flexWrap: "nowrap", minHeight: 44 }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} style={{ width: 20, height: 20 }} /> I understand, and I want to take part</label></div>}
    {err && <p className="err">{err}</p>}<div><button className="btn" disabled={!ok || busy} onClick={go}>{back ? "Continue" : "Start"} <ArrowRight aria-hidden /></button></div>
    <p className="soft small">Keep your link private. Anyone who has it can continue as you.</p>
   </div></div>
  </div></main></div>;
}
