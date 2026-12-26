"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useStore } from "../store";
import { aiLog } from "../ailog";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

// The AI disclosure log beside the code. It goes on the pull request and the intern's record.
export default function AiLog() {
  const { state, dispatch } = useStore();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const log = aiLog(state);
  return (
    <div className={s.aiLog}>
      <p className={s.muted}>Every time you get help it is written here, with what you did next. This log goes on your pull request and your record. Using help is fine. Hiding it is not.</p>
      {!log.length && <p className={s.empty}>Nothing yet. Hints, steps your mentor shows and questions you ask appear here.</p>}
      <ol>
        {log.map(e => (
          <li key={e.id}>
            <span className={s.row}><span className={s.mono}>DAY {e.day}</span><span className={s.aiTag} data-tag={e.tag}>{e.tag}</span><small className={s.muted}>{e.what}</small></span>
            <span dir="auto">{e.text}</span>
            <small className={s.muted}>{e.after}</small>
          </li>
        ))}
      </ol>
      {adding ? (
        <form onSubmit={e => { e.preventDefault(); if (text.trim().length < 4) return; dispatch({ type: "room", patch: { declared: [...(state.room?.declared ?? []), { text: text.trim(), at: Date.now(), day: state.day }] } }); setText(""); setAdding(false); }} className={s.aiAdd}>
          <label htmlFor="ai-declare">What did you use, and for what?</label>
          <input id="ai-declare" value={text} onChange={e => setText(e.target.value)} placeholder="For example: asked a chatbot what Promise.race does" dir="auto" />
          <div className={s.row}><button className={p.primary} disabled={text.trim().length < 4}>Add to my log</button><button type="button" className={p.ghost} onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      ) : <button className={p.secondary} onClick={() => setAdding(true)}><Plus size={14} />Add something you used outside this workspace</button>}
    </div>
  );
}
