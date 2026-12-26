"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, CircleDashed, Copy, Lightbulb, ListChecks, MessageCircle, MousePointerClick, Wand2, X } from "lucide-react";
import Character from "../../Character";
import { GUIDE_BY_TICKET, type GuideStep, type Show } from "../content/guides";
import type { TicketId } from "../content/tickets";
import type { Files } from "../content/repo";
import { useStore } from "../store";
import { canShowFix, daysLate, guideMode, guideProgress } from "../selectors";
import { diffLines } from "../lib/diff";
import s from "../tech.module.css";

// The mentor's plan for the ticket in hand, next to the code. The current step is always in
// view; the hint and "show me" are the second and third levels of help. What was used is
// recorded honestly in the intern's work.

const CODEISH = /(\b(?:src|tests)\/[\w./-]+\.js\b|\b[a-z]+[A-Z][A-Za-z]*\b(?:\(\))?|\bnull\b)/g;
export function Codeish({ text }: { text: string }) {
  const parts = text.split(CODEISH);
  return <>{parts.map((p, i) => (i % 2 ? <code key={i}>{p}</code> : <Fragment key={i}>{p}</Fragment>))}</>;
}

function Suggestion({ show, files, onApply }: { show: Extract<Show, { kind: "suggest" }>; files?: Files; onApply?: (path: string, from: string, to: string) => boolean }) {
  const [state, setState] = useState<"idle" | "applied" | "copied">("idle");
  const current = files?.[show.path] ?? "";
  const applied = current.includes(show.to);
  const fits = current.includes(show.from);
  const lines = diffLines(show.from, show.to).filter(l => l.kind !== "same" || show.from.split("\n").length < 6);
  return (
    <div className={s.suggest}>
      <div className={s.suggestHead}><Wand2 size={13} />Suggested change in <code>{show.path}</code></div>
      <pre className={s.mono}>{lines.map((l, i) => <div key={i} data-k={l.kind}>{l.kind === "add" ? "+ " : l.kind === "del" ? "- " : "  "}{l.text}</div>)}</pre>
      <div className={s.row}>
        {applied || state === "applied" ? <span className={s.okNote}><Check size={13} />In your code</span> : onApply && fits
          ? <button className={s.smallPrimary} onClick={() => { if (onApply(show.path, show.from, show.to)) setState("applied"); }}>Apply to {show.path.split("/").pop()}</button>
          : <span className={s.mutedNote}>{fits ? "Start a branch to apply it." : "Your file has changed, so compare this with your code and edit it by hand."}</span>}
        <button className={s.smallGhost} onClick={() => { void navigator.clipboard?.writeText(show.to).then(() => setState("copied")).catch(() => {}); }}><Copy size={12} />{state === "copied" ? "Copied" : "Copy"}</button>
      </div>
    </div>
  );
}

type Props = {
  ticket: TicketId;
  files?: Files;
  onShow?: (show: Show, step: GuideStep) => void;
  onApply?: (path: string, from: string, to: string) => boolean;
  onAsk?: (text: string) => void;
};

export default function Guide({ ticket, files, onShow, onApply, onAsk }: Props) {
  const { state, dispatch } = useStore();
  const guide = GUIDE_BY_TICKET[ticket];
  const mode = guideMode(state, ticket);
  const { steps, current, done } = guideProgress(state, ticket);
  const help = state.help[ticket] ?? { hints: [], shown: [], runs: 0 };
  const [viewing, setViewing] = useState<number | null>(null);
  const [list, setList] = useState(false);
  const [suggested, setSuggested] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const late = daysLate(state, ticket);
  const fixOk = canShowFix(state, ticket);

  useEffect(() => {
    if (!list) return;
    const close = (e: MouseEvent) => { if (!listRef.current?.contains(e.target as Node)) setList(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [list]);

  if (!guide) return null;
  const index = viewing ?? (current >= 0 ? current : steps.length - 1);
  const item = steps[index];
  const step = item.step;
  const finished = current < 0 && done === steps.length;
  const setMode = (open: "full" | "line" | "pill") => dispatch({ type: "help", ticket, patch: { open } });
  const hinted = help.hints.includes(step.id);
  const locked = Boolean(step.fix) && !fixOk;
  const suggestions = (step.show ?? []).filter((x): x is Extract<Show, { kind: "suggest" }> => x.kind === "suggest");

  function hint() { if (!hinted) dispatch({ type: "help", ticket, patch: { hints: [...help.hints, step.id] } }); }
  function showMe() {
    if (locked) return;
    if (!help.shown.includes(step.id)) dispatch({ type: "help", ticket, patch: { shown: [...help.shown, step.id] } });
    if (suggestions.length) setSuggested(step.id);
    for (const x of step.show ?? []) if (x.kind !== "suggest") onShow?.(x, step);
  }

  const status = (i: number) => (steps[i].done ? "done" : steps[i].skipped ? "skipped" : i === current ? "current" : "todo");
  const stepList = (
    <div className={s.stepList} role="list">
      {steps.map((x, i) => (
        <button key={x.step.id} role="listitem" data-state={status(i)} aria-current={i === index ? "step" : undefined} onClick={() => { setViewing(i === current ? null : i); setList(false); if (mode === "pill") setMode("full"); }}>
          <i>{x.done ? <Check size={11} strokeWidth={3} /> : x.skipped ? <CircleDashed size={11} /> : i + 1}</i>
          <span>{x.step.title}</span>
          {x.skipped && <em>skipped</em>}
          {help.shown.includes(x.step.id) && <em>shown</em>}
        </button>
      ))}
    </div>
  );

  const header = (
    <div className={s.guideHead}>
      <span className={s.guideFace}><Character name="mentor" /></span>
      <span className={s.guideTitle}>
        <b>{finished ? `Done with ${ticket}` : mode === "full" && ticket === "BAL-141" ? "Pairing with your mentor" : "Your mentor's plan"}</b>
        <small>{ticket} · {finished ? "every step done" : `step ${index + 1} of ${steps.length}`}{late ? ` · carried over ${late === 1 ? "from yesterday" : `${late} days`}` : ""}</small>
      </span>
      <span className={s.dots} aria-hidden="true">{steps.map((x, i) => <i key={x.step.id} data-state={status(i)} data-on={i === index ? "true" : undefined} />)}</span>
      <div className={s.guideTools} ref={listRef}>
        <button className={s.smallGhost} onClick={() => setList(v => !v)} aria-expanded={list}><ListChecks size={13} />All steps</button>
        {list && <div className={s.stepPop}>{stepList}</div>}
        {mode === "full" ? <button className={s.iconBtn} aria-label="Show less" title="Show less" onClick={() => setMode("line")}><ChevronUp size={14} /></button>
          : <button className={s.iconBtn} aria-label="Show the step" title="Show the step" onClick={() => setMode("full")}><ChevronDown size={14} /></button>}
        <button className={s.iconBtn} aria-label="Hide the plan" title="Hide the plan" onClick={() => setMode("pill")}><X size={14} /></button>
      </div>
    </div>
  );

  if (mode === "pill") {
    return (
      <div className={s.guidePill} data-tour="guide">
        <button onClick={() => setMode("line")}><span className={s.guideFaceSm}><Character name="mentor" /></span>Your mentor&apos;s plan for {ticket}<em>{done}/{steps.length}</em></button>
      </div>
    );
  }

  return (
    <section className={s.guide} data-mode={mode} data-tour="guide" aria-label={`Your mentor's plan for ${ticket}`}>
      {header}
      {mode === "line" ? (
        <div className={s.guideLine}>
          <span className={s.stepNo} data-state={status(index)}>{item.done ? <Check size={11} strokeWidth={3} /> : index + 1}</span>
          <span className={s.guideStepTitle}>{step.title}</span>
          <button className={s.smallGhost} onClick={() => setMode("full")}>How</button>
        </div>
      ) : finished && viewing === null ? (
        <div className={s.guideBody}>
          <p className={s.guideHow}>Every step is done. {ticket === "BAL-141" ? "That's your first ticket shipped." : "Nice work."}</p>
        </div>
      ) : (
        <div className={s.guideBody}>
          {index === 0 && !item.done && guide.intro && <p className={s.guideIntro}>{guide.intro}</p>}
          <h4 className={s.guideStepHead}><span className={s.stepNo} data-state={status(index)}>{item.done ? <Check size={11} strokeWidth={3} /> : index + 1}</span>{step.title}{item.done && <em className={s.doneTag}>done</em>}{item.skipped && <em className={s.skipTag}>skipped</em>}</h4>
          <p className={s.guideHow}><Codeish text={step.how} /></p>
          {step.why && <p className={s.guideWhy}><Codeish text={step.why} /></p>}
          {hinted && <p className={s.guideHint}><Lightbulb size={13} /><span><Codeish text={step.hint} /></span></p>}
          {suggested === step.id && suggestions.map((x, i) => <Suggestion key={i} show={x} files={files} onApply={onApply} />)}
          <div className={s.guideActions}>
            {!hinted && <button className={s.smallGhost} onClick={hint}><Lightbulb size={13} />Hint</button>}
            {step.show && onShow && (
              <button className={s.smallGhost} onClick={showMe} disabled={locked} title={locked ? "Try it first. After two test runs with your changes, I'll show you." : undefined}><MousePointerClick size={13} />{suggestions.length ? "Show me the change" : "Show me"}</button>
            )}
            {onAsk && <button className={s.smallGhost} onClick={() => onAsk(`I'm on "${step.title}" for ${ticket}. `)}><MessageCircle size={13} />Ask your mentor</button>}
            {viewing !== null && <button className={s.smallGhost} onClick={() => setViewing(null)}>Back to the current step</button>}
            {locked && <span className={s.mutedNote}>Try it first: after two test runs with your changes, I&apos;ll show you.</span>}
          </div>
        </div>
      )}
    </section>
  );
}

// The plan as a checklist, for the ticket page: what's done and what's next, without the
// workspace actions.
export function GuideChecklist({ ticket }: { ticket: TicketId }) {
  const { state } = useStore();
  const guide = GUIDE_BY_TICKET[ticket];
  const [open, setOpen] = useState<string | null>(null);
  if (!guide) return null;
  const { steps, current } = guideProgress(state, ticket);
  const help = state.help[ticket];
  return (
    <div className={s.checklist}>
      <p className={s.guideIntro} style={{ margin: 0 }}>{guide.intro}</p>
      {steps.map((x, i) => (
        <div key={x.step.id} className={s.checkItem} data-state={x.done ? "done" : x.skipped ? "skipped" : i === current ? "current" : "todo"}>
          <button onClick={() => setOpen(open === x.step.id ? null : x.step.id)} aria-expanded={open === x.step.id}>
            <i>{x.done ? <Check size={11} strokeWidth={3} /> : x.skipped ? <CircleDashed size={11} /> : i + 1}</i>
            <span>{x.step.title}</span>
            {help?.shown.includes(x.step.id) && <em>Your mentor showed this</em>}
          </button>
          {(open === x.step.id || (i === current && open === null)) && <p><Codeish text={x.step.how} /></p>}
        </div>
      ))}
    </div>
  );
}
