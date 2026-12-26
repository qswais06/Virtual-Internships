"use client";
import { useState } from "react";
import { Check, Clock, FileCode2, Lightbulb, ListChecks } from "lucide-react";
import type { TaskSpec } from "../taskSpec";
import { Button } from "../ui";
import { KindTag } from "./bits";

// One task as the intern sees it. The console's preview renders this same component, so the
// company approves exactly what the intern will get. Hints open one at a time.

export default function TaskCard({ spec, day, from, preview, filesApplied, onApplyFiles }: {
  spec: TaskSpec;
  day: number;
  from: string;
  preview?: boolean;
  filesApplied?: boolean;
  onApplyFiles?: () => void;
}) {
  const [hints, setHints] = useState(0);
  const [file, setFile] = useState<string | null>(null);
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <p className="flex flex-wrap items-center gap-2.5 text-muted-foreground">
          <KindTag kind={spec.kind} /> Due day {day} · <Clock className="h-4 w-4" aria-hidden /> about {spec.minutes} min · {spec.difficulty}
        </p>
        <h3 className="text-xl font-semibold">{spec.title}</h3>
        <p className="text-muted-foreground">From {from}</p>
      </header>

      <section className="whitespace-pre-wrap leading-7">{spec.story}</section>

      {spec.context && (
        <section>
          <h4 className="mb-1.5 font-semibold">What you need to know</h4>
          <p className="whitespace-pre-wrap leading-7 text-muted-foreground">{spec.context}</p>
        </section>
      )}

      {spec.acceptance.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-2 font-semibold"><ListChecks className="h-4 w-4" aria-hidden /> Done when</h4>
          <ul className="space-y-1.5">{spec.acceptance.map(a => <li key={a} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-brand-success-ink" aria-hidden /><span>{a}</span></li>)}</ul>
        </section>
      )}

      {spec.steps.length > 0 && (
        <section>
          <h4 className="mb-2 font-semibold">Suggested steps</h4>
          <ol className="space-y-3">
            {spec.steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand-dark">{i + 1}</span>
                <div><p className="font-medium">{s.title}</p><p className="text-muted-foreground">{s.how}</p></div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {spec.hints.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-2 font-semibold"><Lightbulb className="h-4 w-4" aria-hidden /> Hints</h4>
          {(preview ? spec.hints : spec.hints.slice(0, hints)).map((h, i) => <p key={h} className="mb-2 rounded-lg bg-muted px-4 py-3"><span className="font-medium">Hint {i + 1}.</span> {h}</p>)}
          {preview
            ? <p className="text-sm text-muted-foreground">The intern opens these one at a time.</p>
            : hints < spec.hints.length && <Button size="sm" icon={Lightbulb} onClick={() => setHints(n => n + 1)}>Show hint {hints + 1} of {spec.hints.length}</Button>}
        </section>
      )}

      {spec.files.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-2 font-semibold"><FileCode2 className="h-4 w-4" aria-hidden /> Starter files</h4>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {spec.files.map(f => (
              <li key={f.path} className="px-4 py-3">
                <button type="button" onClick={() => setFile(v => (v === f.path ? null : f.path))} className="flex w-full items-center gap-3 text-left">
                  <code className="text-sm">{f.path}</code>
                  <span className="text-sm text-muted-foreground">{f.action === "edit" ? "changed" : "new"}</span>
                  <span className="ml-auto text-sm font-medium text-brand-dark">{file === f.path ? "Hide" : "View"}</span>
                </button>
                {preview && <p className="mt-1 text-sm text-muted-foreground">{f.why}</p>}
                {file === f.path && <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-[#0F1419] p-4 text-[13px] leading-5 text-white">{f.content}</pre>}
              </li>
            ))}
          </ul>
          {preview
            ? <p className="mt-2 text-sm text-muted-foreground">Only you see why each file changes. The intern adds them to their workspace with one button.</p>
            : onApplyFiles && (filesApplied
              ? <p className="mt-2 flex items-center gap-1.5 text-sm text-brand-success-ink"><Check className="h-4 w-4" /> Added to your workspace</p>
              : <Button className="mt-3" variant="primary" icon={FileCode2} onClick={onApplyFiles}>Add these files to my workspace</Button>)}
        </section>
      )}
    </article>
  );
}
