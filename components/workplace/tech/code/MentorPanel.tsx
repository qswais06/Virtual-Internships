"use client";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import Character from "../../Character";
import Rich from "../ui/Rich";
import { useStore } from "../store";
import { askMentor } from "../actions";
import { useCtx } from "../hooks";
import type { TicketId } from "../content/tickets";
import type { TestRun } from "../runtime/sandbox";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

const STARTERS = ["I can't reproduce it yet. What should I try?", "Where in the code should I look?", "Is my test checking the right thing?", "Can you look at my approach before I open a pull request?"];

// The mentor next to the code. He sees the branch, the open file, the selection, the diff and the
// last test run, and helps the intern think; the change stays theirs.
export default function MentorPanel({ ticket, context, lastRun, draft }: { ticket: TicketId | null; context: () => Record<string, string>; lastRun: TestRun | null; draft?: { text: string; at: number } | null }) {
  const { state } = useStore();
  const ctx = useCtx();
  const key = ticket ?? "general";
  const log = state.chats[key] ?? [];
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [log.length, busy]);
  // "Ask the mentor" from the plan or the tests starts a message the intern finishes.
  const draftAt = draft?.at;
  useEffect(() => {
    if (!draftAt || !draft) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(draft.text);
    window.setTimeout(() => { const el = box.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 30);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftAt]);

  async function send(message: string) {
    const m = message.trim();
    if (!m || busy) return;
    setText("");
    setBusy(true);
    try { await askMentor(ctx, key, ticket, m, context(), lastRun); } finally { setBusy(false); }
  }

  return (
    <div className={s.mentor} data-tour="mentor">
      <div className={s.mentorLog} role="log" aria-live="polite">
        <div className={s.row} style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
          <span style={{ width: 44, flex: "none", borderRadius: 14, overflow: "hidden", background: "#F3EEE6" }}><Character name="mentor" thinking={busy} /></span>
          <div className={s.bubble} data-me="false">Show me what you tried and what happened. I can see {ticket ? `${ticket}, ` : ""}your changes and your last test run. You own the fix; I&apos;ll help you think.</div>
        </div>
        {log.map(m => (
          <div key={m.id} className={s.bubble} data-me={m.role === "intern"}>
            <Rich text={m.text} />
            {m.role === "mentor" && <small>{m.mode === "ai" ? "Your mentor" : "Your mentor · written guidance"}</small>}
          </div>
        ))}
        {busy && <div className={s.bubble} data-me="false">Your mentor is reading your code...</div>}
        <div ref={end} />
      </div>
      <div className={s.mentorFoot}>
        {log.length < 2 && <div className={s.chipsRow}>{STARTERS.map(q => <button key={q} onClick={() => void send(q)}>{q}</button>)}</div>}
        <textarea ref={box} value={text} onChange={e => setText(e.target.value)} placeholder="What did you try, and what happened?" aria-label="Message your mentor" dir="auto"
          onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(text); } }} />
        <div className={s.row}>
          <span className={s.contextLine}>{state.ai ? "AI on: your mentor reads your diff and tests." : "AI off: written guidance."}</span>
          <button className={p.primary} style={{ marginLeft: "auto" }} disabled={!text.trim() || busy} onClick={() => void send(text)}><Send size={14} />Send</button>
        </div>
      </div>
    </div>
  );
}
