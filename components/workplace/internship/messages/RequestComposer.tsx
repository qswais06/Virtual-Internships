"use client";
import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import type { CaseId } from "../types";
import { CASE_BY_ID, CASES } from "../content/program";
import { useStore } from "../store";
import { useNav } from "../nav";
import { sendRequest } from "./threads";
import Avatar from "../ui/Avatar";
import p from "../panel.module.css";

export default function RequestComposer({ doc, seed, onSent, to: presetTo }: { doc?: CaseId; seed?: string; onSent?: () => void; to?: "qubti" | "owner" }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const [to, setTo] = useState<"qubti" | "owner">(presetTo ?? "qubti");
  const [about, setAbout] = useState<CaseId | "">(doc ?? "");
  const [need, setNeed] = useState(seed ?? "");
  const [why, setWhy] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const c = about ? CASE_BY_ID[about] : null;
  const arrived = CASES.filter(x => x.arrivesDay <= state.day);

  async function submit() {
    if (!need.trim() || !why.trim() || !about || sending) return;
    setSending(true);
    const name = to === "owner" && c ? c.owner.name.split(" ")[0] : "Suhail";
    await sendRequest({ state, dispatch, to, doc: about, need: need.trim(), why: why.trim() });
    setSending(false);
    setSent(name);
    nav.toast(`Sent to ${name}. Replies arrive in Messages, usually within a few minutes.`);
    setNeed(""); setWhy("");
    onSent?.();
  }

  return (
    <div className={p.request}>
      <p>Ask the people closest to the business for what is missing. Say what you need and the decision it will help with; that is how a good request reads in any job.</p>
      {!doc && (
        <div className={p.field}>
          <label htmlFor="req-about">About</label>
          <select id="req-about" value={about} onChange={e => setAbout(e.target.value as CaseId)}>
            <option value="">Choose a business</option>
            {arrived.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
      )}
      <div className={p.toPick} role="radiogroup" aria-label="Send to">
        <button role="radio" aria-checked={to === "qubti"} onClick={() => setTo("qubti")}>
          <Avatar initials="SQ" tint="#7C4DBC" size={34} />
          <span><strong>Suhail Qubti</strong><small>Balesh operations. Visits the businesses and keeps their records.</small></span>
        </button>
        <button role="radio" aria-checked={to === "owner"} onClick={() => setTo("owner")} disabled={!c}>
          <Avatar initials={c ? c.owner.name.split(" ").filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join("") : "?"} tint={c?.cover.accent ?? "#8A96A3"} size={34} />
          <span><strong>{c ? c.owner.name : "The owner"}</strong><small>{c ? c.owner.role : "Choose a business first"}</small></span>
        </button>
      </div>
      <div className={p.field}>
        <label htmlFor="req-need">What do you need?</label>
        <textarea id="req-need" dir="auto" rows={3} value={need} onChange={e => setNeed(e.target.value)} placeholder="Be specific: which records, which period, which detail." />
      </div>
      <div className={p.field}>
        <label htmlFor="req-why">Why do you need it?</label>
        <textarea id="req-why" dir="auto" rows={2} value={why} onChange={e => setWhy(e.target.value)} placeholder="The question it answers or the decision it helps you make." />
      </div>
      <button className={p.primary} onClick={() => void submit()} disabled={!need.trim() || !why.trim() || !about || sending}><Send size={14} />{sending ? "Sending..." : "Send request"}</button>
      {sent && <div className={p.sentNote}><CheckCircle2 size={16} />Sent to {sent}. You can keep working; the reply will appear in Messages.</div>}
    </div>
  );
}
