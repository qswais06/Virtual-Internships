"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import Character from "../../Character";
import type { CaseId, DocId } from "../types";
import { CASE_BY_ID } from "../content/program";
import { clock, newId, useStore } from "../store";
import { evidenceFor } from "../selectors";
import { debriefDraft, mentorReply } from "../ai";
import { useNav } from "../nav";
import p from "../panel.module.css";

const STARTERS: Record<"case" | "brief", string[]> = {
  case: ["Where should I start with this one?", "Here is what jumped out at me: ", "I'm not sure what kind of problem this is.", "Would this be a good host?"],
  brief: ["What matters most in this brief?", "How strict are the squad rules?"],
};

export default function MentorPanel({ doc, seed, onWrapped }: { doc: DocId; seed?: string; onWrapped?: () => void }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const [text, setText] = useState(seed ?? "");
  const [busy, setBusy] = useState(false);
  const [wrapping, setWrapping] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const messages = state.mentor[doc] ?? [];
  const evidence = evidenceFor(state, doc);
  const isCase = doc !== "brief";
  const name = isCase ? CASE_BY_ID[doc as CaseId].name : "the program brief";

  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);
  useEffect(() => { if (seed) input.current?.focus(); }, [seed]);

  async function send(raw?: string) {
    const message = (raw ?? text).trim();
    if (!message || busy) return;
    setText("");
    const history = messages;
    dispatch({ type: "chat", doc, msg: { id: newId("m"), role: "intern", text: message, at: clock() } });
    setBusy(true);
    const reply = await mentorReply({ doc, message, history, evidence, received: state.received, day: state.day, useAi: state.ai === true });
    dispatch({ type: "chat", doc, msg: { id: newId("m"), role: "mentor", text: reply.text, at: clock(), mode: reply.mode } });
    setBusy(false);
  }

  async function wrapUp() {
    if (!isCase || wrapping) return;
    setWrapping(true);
    const out = await debriefDraft({ doc: doc as CaseId, history: messages, evidence, received: state.received, useAi: state.ai === true });
    const d = out.draft;
    dispatch({ type: "debrief", doc: doc as CaseId, patch: { ...d, secondary: Array.isArray(d.secondary) ? d.secondary : [], drafted: out.mode } });
    setWrapping(false);
    nav.toast(out.mode === "ai" ? "Your mentor wrote up your debrief. Edit it until it says what you think, then sign it." : "Your notes were arranged into a debrief draft. Edit it, then sign it.");
    onWrapped?.();
  }

  return (
    <div className={p.mentor}>
      <div className={p.mentorTop}>
        <div className={p.mentorAvatar}><Character name="mentor" speaking={busy || wrapping} thinking={busy} /></div>
        <div>
          <strong>Your mentor, virtual senior analyst</strong>
          <p>Your mentor for {name}. He sees your highlights and notes on this {isCase ? "case" : "document"}. Ask anything, think out loud, disagree with him.</p>
        </div>
      </div>
      {state.ai === undefined && (
        <div className={p.consent}>
          Your mentor can reply using AI (Anthropic&apos;s Claude). Your messages and the notes you made on this {isCase ? "case" : "document"} are sent to write his replies. Without AI, you get short written guidance instead.
          <div>
            <button className={p.primary} onClick={() => dispatch({ type: "ai", on: true })}><Sparkles size={14} />Use AI replies</button>
            <button className={p.secondary} onClick={() => dispatch({ type: "ai", on: false })}>Written guidance only</button>
          </div>
        </div>
      )}
      <div className={p.thread} role="log" aria-live="polite" aria-label="Conversation with your mentor">
        {messages.length === 0 && (
          <div className={p.bubbleThem}>
            {isCase
              ? `Hey! I'm here while you work through ${name}. Tell me what jumps out, or highlight a line and send it my way. When you have a view, press "Wrap up with your mentor" and I'll write up our conclusions for you to edit.`
              : "Welcome aboard. This brief is the rulebook for everything you will do in the next two weeks. Ask me anything about it."}
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={m.role === "intern" ? p.bubbleMe : p.bubbleThem}>
            {m.text}
            {m.role === "mentor" && m.mode === "guide" && <span className={p.bubbleMeta}>Written guidance</span>}
          </div>
        ))}
        {busy && <div className={p.typing} aria-label="Your mentor is typing"><i /><i /><i /></div>}
        <div ref={bottom} />
      </div>
      {messages.length === 0 && (
        <div className={p.prompts}>{STARTERS[isCase ? "case" : "brief"].map(q => <button key={q} onClick={() => { if (q.endsWith(": ")) { setText(q); input.current?.focus(); } else void send(q); }}>{q}</button>)}</div>
      )}
      <div className={p.composer}>
        <textarea ref={input} dir="auto" value={text} rows={2} placeholder="Message your mentor" aria-label="Message your mentor" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <div className={p.composerRow}>
          <small>{state.ai ? "AI replies can be wrong. Check them against the case." : "Enter to send. Shift and Enter for a new line."}</small>
          <button className={p.primary} onClick={() => void send()} disabled={!text.trim() || busy} aria-label="Send message"><Send size={14} /></button>
        </div>
      </div>
      {isCase && (
        <div className={p.wrapUp} data-tour="wrap-up">
          <span>Ready to decide? Your mentor writes up your conclusions as a debrief you can edit and sign.</span>
          <button className={p.primary} onClick={() => void wrapUp()} disabled={wrapping || (messages.length === 0 && evidence.length < 3)}>{wrapping ? "Writing it up..." : "Wrap up with your mentor"}</button>
        </div>
      )}
    </div>
  );
}
