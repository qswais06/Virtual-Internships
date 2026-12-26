"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { MAX_DAYS, dayLabel, daysOf } from "../metrics";
import type { TaskAnswer, TaskDraftLog, TaskQuestion, TaskSpec } from "../taskSpec";
import type { WorkItem, WorkKind } from "../types";
import { Button, Drawer, Field, inputCls } from "../ui";
import { KIND_LABEL } from "./bits";
import TaskCard from "./TaskCard";
import { reviewerName } from "./TaskPanel";

// Add a task in three steps, all in one panel:
//   1. Describe: a brief, the type, the due day, the reviewer and who it is for.
//   2. Questions: 5 to 7 yes or no questions from the AI, each with room for a detail.
//   3. Preview: the task exactly as the intern will see it. Ask for changes, or approve.
// Every round (brief, answers, drafts, change requests, decision) is kept as a log to tune the
// task generator.

const KINDS: WorkKind[] = ["feature", "bug", "task", "review", "document", "incident"];
const LOG_KEY = "balesh:vi-task-log:v1";
type Step = "describe" | "questions" | "preview";

// The console guide plays the wizard with a saved example instead of calling the AI, and
// nothing it does is kept as a draft or a log.
export const taskDemo: { current: null | ((body: Record<string, unknown>) => Promise<unknown>) } = { current: null };

async function post<T>(body: Record<string, unknown>): Promise<T> {
  if (taskDemo.current) return (await taskDemo.current(body)) as T;
  const res = await fetch("/api/dev/vi-task", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

const DRAFT_KEY = "balesh:vi-task-draft:v1";
type Draft = { step: Step; brief: string; kind: WorkKind; day: number; reviewer: string; who: "all" | "some"; picked: string[]; questions: TaskQuestion[]; answers: Record<string, TaskAnswer>; spec: TaskSpec | null; rounds: TaskDraftLog["rounds"] };
function readDraft(): Draft | null {
  if (taskDemo.current) return null;
  try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null; } catch { return null; }
}
function writeDraft(d: Draft) {
  if (taskDemo.current) return;
  try { if (d.brief.trim()) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* storage full: the draft lives in memory only */ }
}
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ } };
export const hasTaskDraft = () => readDraft() !== null;

export function saveTaskLog(log: TaskDraftLog) {
  if (taskDemo.current) return;
  try {
    const list = JSON.parse(localStorage.getItem(LOG_KEY) ?? "[]") as TaskDraftLog[];
    localStorage.setItem(LOG_KEY, JSON.stringify([...list, log].slice(-200)));
  } catch { /* storage blocked: the task still saves */ }
}

export default function TaskWizard({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useConsole();
  const nav = useNav();
  // A draft survives a page reload (it is kept in this tab until approved or discarded).
  const [saved] = useState(readDraft);
  const [step, setStep] = useState<Step>(saved?.step ?? "describe");
  const [brief, setBrief] = useState(saved?.brief ?? "");
  const [kind, setKind] = useState<WorkKind>(saved?.kind ?? "feature");
  const [day, setDay] = useState(saved?.day ?? Math.min(daysOf(state), state.today + 1));
  const [reviewer, setReviewer] = useState(saved?.reviewer ?? state.viewer);
  const [who, setWho] = useState<"all" | "some">(saved?.who ?? "all");
  const [picked, setPicked] = useState<string[]>(saved?.picked ?? []);
  const [questions, setQuestions] = useState<TaskQuestion[]>(saved?.questions ?? []);
  const [answers, setAnswers] = useState<Record<string, TaskAnswer>>(saved?.answers ?? {});
  const [spec, setSpec] = useState<TaskSpec | null>(saved?.spec ?? null);
  const [rounds, setRounds] = useState<TaskDraftLog["rounds"]>(saved?.rounds ?? []);
  useEffect(() => {
    writeDraft({ step, brief, kind, day, reviewer, who, picked, questions, answers, spec, rounds });
  }, [step, brief, kind, day, reviewer, who, picked, questions, answers, spec, rounds]);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const answerList = () => questions.map(q => answers[q.id] ?? { id: q.id, question: q.question, answer: "" as const, detail: "" });
  const setAnswer = (q: TaskQuestion, patch: Partial<TaskAnswer>) => setAnswers(a => ({ ...a, [q.id]: { ...(a[q.id] ?? { id: q.id, question: q.question, answer: "", detail: "" }), ...patch } }));
  const log = (decision: TaskDraftLog["decision"], last: TaskDraftLog["rounds"]) => saveTaskLog({ brief, kind, questions, answers: answerList(), rounds: last, decision, at: Date.now() });

  async function askQuestions() {
    setError(""); setBusy("Reading your brief");
    try {
      const r = await post<{ questions: TaskQuestion[] }>({ stage: "questions", brief, kind, day, days: Math.max(daysOf(state), day) });
      setQuestions(r.questions); setStep("questions");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy("");
  }

  async function generate(change = "") {
    setError(""); setBusy(change ? "Making your changes, about a minute" : "Writing the task, about a minute");
    try {
      const r = await post<{ spec: TaskSpec }>({ stage: "generate", brief, kind, day, days: Math.max(daysOf(state), day), answers: answerList(), previous: change ? spec : undefined, feedback: change });
      setSpec(r.spec); setRounds(x => [...x, { feedback: change, spec: r.spec }]); setFeedback(""); setStep("preview");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy("");
  }

  async function approve() {
    if (!spec) return;
    setBusy("Adding the task");
    const task: WorkItem = {
      id: `t-${Date.now().toString(36)}`, title: spec.title, kind: spec.kind, day, reviewer, brief: spec.story, acceptance: spec.acceptance,
      source: "custom", assigned: who === "all" ? "all" : picked, createdAt: Date.now(), spec,
    };
    const result = await Promise.resolve(dispatch({ type: "addTask", task, log: { brief, kind, questions, answers: answerList(), rounds, decision: "approved", at: Date.now() } }));
    setBusy("");
    if (result?.error) { setError(result.error); return; }
    log("approved", rounds);
    clearDraft();
    onClose();
  }

  const discard = () => { if (rounds.length) log("discarded", rounds); clearDraft(); onClose(); };
  const steps: { id: Step; label: string }[] = [{ id: "describe", label: "Describe" }, { id: "questions", label: "Questions" }, { id: "preview", label: "Preview" }];
  const at = steps.findIndex(s => s.id === step);

  return (
    <Drawer wide onClose={discard}
      title={<div>
        <p className="text-xl font-semibold">Add a task</p>
        <ol className="mt-2 flex flex-wrap gap-4 text-sm">
          {steps.map((s, i) => (
            <li key={s.id} className={cn("flex items-center gap-1.5", i <= at ? "text-foreground" : "text-muted-foreground")}>
              <span className={cn("grid h-5 w-5 place-items-center rounded-full text-xs font-semibold", i < at ? "bg-brand text-white" : i === at ? "bg-foreground text-white" : "bg-secondary")}>{i < at ? <Check className="h-3 w-3" /> : i + 1}</span>{s.label}
            </li>
          ))}
        </ol>
      </div>}>
      <div className="space-y-6">
        {error && <p className="rounded-lg bg-destructive/10 px-4 py-3 text-brand-danger-ink" role="alert">{error}</p>}
        {busy && <p className="flex items-center gap-2 rounded-lg bg-brand/5 px-4 py-3"><Loader2 className="h-4 w-4 animate-spin text-brand" /> {busy}</p>}

        {step === "describe" && (
          <div className="space-y-5">
            <Field label="What do you want the intern to work on?" hint="A few sentences in your own words: the problem, the feature, or what you want to see them do.">
              {id => <textarea id={id} rows={5} value={brief} onChange={e => setBrief(e.target.value)} autoFocus
                placeholder="For example: students want to save internships to look at later. Build a simple Saved list on the listings page."
                className={cn(inputCls, "text-[15px] leading-6")} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Type">{id => <select id={id} value={kind} onChange={e => setKind(e.target.value as WorkKind)} className={inputCls}>{KINDS.map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>}</Field>
              <Field label="Due" hint={day > daysOf(state) ? `Adds day ${day} to the internship for everyone.` : undefined}>{id => (
                <select id={id} value={day} onChange={e => setDay(Number(e.target.value))} className={inputCls}>
                  {Array.from({ length: daysOf(state) }, (_, i) => i + 1).map(d => <option key={d} value={d}>Day {d} · {dayLabel(state, d)}</option>)}
                  {daysOf(state) < MAX_DAYS && <option value={daysOf(state) + 1}>Add day {daysOf(state) + 1} · {dayLabel(state, daysOf(state) + 1)}</option>}
                </select>
              )}</Field>
              <Field label="Reviewer">{id => <select id={id} value={reviewer} onChange={e => setReviewer(e.target.value)} className={inputCls}>{state.members.filter(m => m.status === "active").map(m => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}</select>}</Field>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">For</legend>
              <div className="mt-1.5 flex gap-2">
                {(["all", "some"] as const).map(w => (
                  <button key={w} type="button" onClick={() => setWho(w)} aria-pressed={who === w}
                    className={cn("h-10 rounded-lg px-4 text-sm font-medium", who === w ? "bg-foreground text-white" : "border border-border text-muted-foreground hover:text-foreground")}>
                    {w === "all" ? "All interns" : "Choose interns"}
                  </button>
                ))}
              </div>
              {who === "some" && (
                <ul className="mt-2 grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-2">
                  {nav.interns.map(i => (
                    <li key={i.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-muted">
                        <input type="checkbox" className="h-4 w-4 accent-brand" checked={picked.includes(i.id)} onChange={e => setPicked(p => (e.target.checked ? [...p, i.id] : p.filter(x => x !== i.id)))} />
                        {i.name}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
            <div className="flex justify-end gap-2">
              <Button onClick={discard}>Cancel</Button>
              <Button variant="primary" icon={ArrowRight} disabled={brief.trim().length < 15 || Boolean(busy) || (who === "some" && !picked.length)} reason="Write a sentence or two first." onClick={askQuestions}>Next: a few questions</Button>
            </div>
          </div>
        )}

        {step === "questions" && (
          <div className="space-y-5">
            <p className="text-muted-foreground">Answer what you can. Add a detail when yes or no is not the whole story.</p>
            <ol className="space-y-4" data-tour="questions">
              {questions.map((q, i) => {
                const a = answers[q.id];
                return (
                  <li key={q.id} className="rounded-lg border border-border px-4 py-4">
                    <p className="font-medium">{i + 1}. {q.question}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {(["yes", "no"] as const).map(v => (
                        <button key={v} type="button" aria-pressed={a?.answer === v} onClick={() => setAnswer(q, { answer: a?.answer === v ? "" : v })}
                          className={cn("h-9 w-20 rounded-lg text-sm font-medium", a?.answer === v ? "bg-foreground text-white" : "border border-border text-foreground hover:bg-muted")}>
                          {v === "yes" ? "Yes" : "No"}
                        </button>
                      ))}
                      <input value={a?.detail ?? ""} onChange={e => setAnswer(q, { detail: e.target.value })} placeholder="Add a detail (optional)" aria-label={`Detail for question ${i + 1}`}
                        className="h-9 min-w-[200px] flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-brand" />
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="flex justify-between gap-2">
              <Button icon={ArrowLeft} onClick={() => setStep("describe")}>Back</Button>
              <Button variant="primary" icon={Sparkles} disabled={Boolean(busy)} onClick={() => generate()}>Write the task</Button>
            </div>
          </div>
        )}

        {step === "preview" && spec && (
          <div className="space-y-6">
            <p className="rounded-lg bg-muted px-4 py-3 text-muted-foreground">This is exactly what the intern will see{who === "all" ? "" : ` (${picked.length} chosen)`}, reviewed by {reviewerName(state, reviewer)}.</p>
            <div className="rounded-xl border border-border p-6" data-tour="preview"><TaskCard spec={spec} day={day} from={reviewerName(state, reviewer)} preview /></div>
            <Field label="Ask for changes" hint="For example: make it harder, drop the starter files, add a test for Arabic text.">
              {id => <textarea id={id} rows={2} value={feedback} onChange={e => setFeedback(e.target.value)} className={inputCls} />}
            </Field>
            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex gap-2">
                <Button icon={ArrowLeft} onClick={() => setStep("questions")}>Back</Button>
                <Button variant="danger" icon={Trash2} onClick={discard}>Discard</Button>
              </div>
              <div className="flex gap-2">
                <Button icon={RotateCcw} disabled={!feedback.trim() || Boolean(busy)} reason="Write what should change first." onClick={() => generate(feedback.trim())}>Make these changes</Button>
                <Button variant="primary" icon={Check} disabled={Boolean(busy)} onClick={approve}>Approve and add</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
