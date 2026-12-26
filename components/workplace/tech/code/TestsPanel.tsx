"use client";
import { CheckCircle2, FileCode2, Loader2, MessageCircle, Pin, Play, XCircle } from "lucide-react";
import type { TestRun } from "../runtime/sandbox";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

// Results of the intern's own test run on their working copy, grouped by file. A failure
// says what came back and what was expected, and links to the line that failed.

const LOC = /\b((?:src|tests)\/[\w./-]+\.js):(\d+)(?::\d+)?/;
export const locationOf = (text?: string) => {
  const m = text?.match(LOC);
  return m ? { path: m[1], line: Number(m[2]) } : null;
};

// "expected X to be Y" from the framework, as two plain lines.
function gotWanted(error: string) {
  const first = error.split("\n")[0];
  const m = first.match(/^expected (.+?) (not )?to (be|equal|strictly equal|match|contain) (.+)$/);
  if (!m || m[2]) return null;
  return { got: m[1], wanted: m[4], how: m[3] };
}

function loadLocation(error: string) {
  const file = error.match(/SyntaxError in ((?:src|tests)\/[\w./-]+\.js)/)?.[1];
  const line = Number(error.match(/Check line (\d+)/)?.[1] ?? 0);
  return file ? { path: file, line: line || 1 } : locationOf(error);
}

export default function TestsPanel({ run, running, onRun, onPin, onOpen, stuck, onAsk }: {
  run: TestRun | null;
  running: boolean;
  onRun: () => void;
  onPin?: (name: string, error: string) => void;
  onOpen?: (path: string, line: number) => void;
  stuck?: string | null;
  onAsk?: (text: string) => void;
}) {
  const files = run ? [...new Set(run.results.map(r => r.file))] : [];
  const failed = run?.results.filter(r => !r.ok).length ?? 0;
  const jump = (loc: { path: string; line: number } | null) => loc && onOpen && (
    <button className={s.locLink} onClick={() => onOpen(loc.path, loc.line)}><FileCode2 size={12} />{loc.path}:{loc.line}</button>
  );
  return (
    <div className={s.tests} data-tour="tests">
      <div className={s.testsHead}>
        <button className={p.primary} onClick={onRun} disabled={running} data-tour="run-tests">{running ? <Loader2 size={14} className="spin" /> : <Play size={14} />}{running ? "Running" : "Run tests"}</button>
        <span className={s.muted} style={{ fontSize: 12 }}>Ctrl+Enter in the editor</span>
        {run && <span className={`${s.tag} ${failed || run.loadErrors.length || run.timedOut ? s.tagRed : s.tagGreen}`} style={{ marginLeft: "auto" }}>{run.results.length - failed} passed{failed ? `, ${failed} failed` : ""} · {run.ms} ms</span>}
      </div>
      {!run && !running && <div className={s.empty}>Runs every file in tests/ against your working copy. Write the failing test first, then watch it go green.</div>}
      {stuck && (
        <div className={s.stuck}>
          <strong>The same test failed three runs in a row.</strong>
          <span>Read what came back and what the test expected, then the line it points to. Your mentor&apos;s plan above the editor has a hint for this step.</span>
          {onAsk && <button className={s.smallGhost} onClick={() => onAsk(`My test "${stuck}" keeps failing. `)}><MessageCircle size={13} />Ask your mentor</button>}
        </div>
      )}
      {run?.timedOut && <div className={s.bad}>The run was stopped after 8 seconds while running: {run.timedOut}. Look for a loop that never ends or a promise that never settles.</div>}
      {run?.loadErrors.map(e => <div key={e.file} className={s.bad}><b>{e.file || "Tests"}</b> could not load: {e.error}{jump(loadLocation(e.error))}</div>)}
      {files.map(file => {
        const rows = run!.results.filter(r => r.file === file);
        const bad = rows.filter(r => !r.ok).length;
        return (
          <div key={file} className={s.testFile}>
            <div>{bad ? <XCircle size={14} color="#C2410C" /> : <CheckCircle2 size={14} color="#1E8A55" />}<span className={s.mono}>{file}</span><span className={s.muted} style={{ marginLeft: "auto", fontWeight: 500 }}>{rows.length - bad}/{rows.length}</span></div>
            {rows.map(r => {
              const gw = !r.ok && r.error ? gotWanted(r.error) : null;
              const loc = locationOf(r.where) ?? locationOf(r.error);
              return (
                <div key={r.name} className={s.test}>
                  {r.ok ? <CheckCircle2 size={14} color="#1E8A55" /> : <XCircle size={14} color="#C2410C" />}
                  <span>{r.name.split(" > ").slice(1).join(" > ") || r.name}</span>
                  {!r.ok && gw && (
                    <dl className={s.gotWanted}>
                      <div><dt>Got</dt><dd className={s.mono} dir="auto">{gw.got}</dd></div>
                      <div><dt>Expected</dt><dd className={s.mono} dir="auto">{gw.how === "be" || gw.how === "equal" || gw.how === "strictly equal" ? gw.wanted : `${gw.how} ${gw.wanted}`}</dd></div>
                    </dl>
                  )}
                  {!r.ok && r.error && !gw && <pre className={s.mono}>{r.error}</pre>}
                  {!r.ok && (
                    <div className={s.testActions}>
                      {jump(loc)}
                      {onPin && <button className={p.linkButton} style={{ padding: 0, fontSize: 12 }} onClick={() => onPin(r.name, r.error ?? "")}><Pin size={12} />Pin to the ticket</button>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
      {run && run.logs.length > 0 && (
        <div className={`${s.console} ${s.mono}`} aria-label="Console output">{run.logs.map((l, i) => <div key={i} data-level={l.level}>{l.text}</div>)}</div>
      )}
    </div>
  );
}
