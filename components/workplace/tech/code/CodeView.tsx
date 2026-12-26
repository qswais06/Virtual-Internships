"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FilePlus2, FileCode2, FlaskConical, Files, GitPullRequest, MonitorSmartphone, Moon, RotateCcw, Search, Sparkles, Sun, X } from "lucide-react";
import { useStore, newId } from "../store";
import { useNav } from "../nav";
import { activeTicket, useCtx } from "../hooks";
import { testFiles, type LogEntry, type TestRun } from "../runtime/sandbox";
import { langOf } from "../lib/highlight";
import { changedPaths } from "../lib/diff";
import { refFor } from "../content/reference";
import type { Show } from "../content/guides";
import { guideTicket, prFor } from "../selectors";
import { startBranch } from "../actions";
import Editor from "./Editor";
import Preview from "./Preview";
import TestsPanel from "./TestsPanel";
import AiLog from "./AiLog";
import { openAssistant } from "../../assistant/Assistant";
import BranchBar from "./BranchBar";
import Guide from "./Guide";
import Reference from "./Reference";
import { addTest, emptyTestFile, ensureImport, findDef, lineContaining, resolveImport, testCode, type Inspected } from "./inspect";
import { codeHandle, previewHandle, type RightTab } from "./registry";
import s from "../tech.module.css";
import p from "../../internship/panel.module.css";

const TEST_TEMPLATE = 'import { describe, it, expect } from "vitest";\n\ndescribe("", () => {\n  it("", () => {\n  });\n});\n';
const IMPORTS = /^import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/gm;

export default function CodeView({ initialFile, initialLine }: { initialFile?: string; initialLine?: number }) {
  const { state, dispatch, store } = useStore();
  const nav = useNav();
  const ctx = useCtx();
  const branch = state.repo.branch;
  const files = branch ? state.repo.work : state.repo.main;
  const base = branch ? branch.base : state.repo.main;
  const [tabs, setTabs] = useState<string[]>(() => [initialFile ?? "README.md"]);
  const [current, setCurrent] = useState(initialFile ?? "README.md");
  // The open file, for the help agent (read through codeHandle).
  const currentRef = useRef(current);
  useEffect(() => { currentRef.current = current; }, [current]);
  const [query, setQuery] = useState("");
  const [right, setRightRaw] = useState<"preview" | "ai" | "docs">("preview");
  const [panels, setPanels] = useState<Panels>(() => readPanels());
  const [dark, setDark] = useState(() => { try { return localStorage.getItem(THEME_KEY) === "dark"; } catch { return false; } });
  const [narrowPane, setNarrowPane] = useState<NarrowPane>("editor");
  const narrow = useNarrow();
  const togglePanel = (k: keyof Panels, on?: boolean) => setPanels(cur => { const next = { ...cur, [k]: on ?? !cur[k] }; try { localStorage.setItem(PANELS_KEY, JSON.stringify(next)); } catch { /* fine */ } return next; });
  const layout = (name: keyof typeof LAYOUTS) => { setPanels(LAYOUTS[name]); try { localStorage.setItem(PANELS_KEY, JSON.stringify(LAYOUTS[name])); } catch { /* fine */ } if (LAYOUTS[name].right) setRightRaw("preview"); };
  // The old right tabs still arrive from walkthroughs and the help agent: tests sit under the
  // editor now, docs explain a name in place, and the mentor lives behind Ask your mentor.
  const setRight = useCallback((tab: RightTab | "ai") => {
    if (tab === "tests") { setPanels(c => ({ ...c, tests: true })); setNarrowPane("tests"); return; }
    if (tab === "mentor") { if (!nav.demo) openAssistant(); return; }
    setPanels(c => ({ ...c, right: true }));
    setRightRaw(tab);
    setNarrowPane("right");
  }, [nav.demo]);
  const [run, setRun] = useState<TestRun | null>(null);
  const [running, setRunning] = useState(false);
  const [hot, setHot] = useState<{ path: string; range: [number, number] } | null>(null);
  const [flash, setFlash] = useState<{ path: string; line: number } | null>(initialLine ? { path: initialFile ?? "README.md", line: initialLine } : null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [refFocus, setRefFocus] = useState<{ id: string; at: number } | null>(null);
  const [streak, setStreak] = useState<{ name: string; count: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const ticket = activeTicket(state);
  const plan = guideTicket(state);
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  const paths = useMemo(() => [...new Set([...Object.keys(files), ...Object.keys(base)])].sort(), [files, base]);
  const status = (path: string) => (files[path] === undefined ? "D" : base[path] === undefined ? "A" : files[path] !== base[path] ? "M" : "");

  const scrollToLine = useCallback((line: number) => {
    requestAnimationFrame(() => {
      const el = wrap.current?.querySelector<HTMLElement>(`[data-line="${line}"]`);
      if (el && wrap.current) wrap.current.scrollTo({ top: Math.max(0, el.offsetTop - wrap.current.clientHeight / 3), behavior: "smooth" });
    });
  }, []);

  const open = useCallback((path: string, line?: number) => {
    setTabs(t => (t.includes(path) ? t : [...t, path]));
    setCurrent(path);
    dispatch({ type: "seen", keys: [`open:${path}`] });
    if (line) { setFlash({ path, line }); scrollToLine(line); }
  }, [scrollToLine, dispatch]);

  // What changed on the branch since it started, and whether a run is red or green for the
  // ticket's plan: red needs a changed test that fails, green needs changed code and tests.
  const runTests = useCallback(async () => {
    if (!nav.sandbox || running) return;
    setRunning(true);
    setRight("tests");
    const ran = store.getState().repo;
    const workFiles = ran.branch ? ran.work : ran.main;
    const result = await nav.sandbox.test(workFiles, testFiles(workFiles));
    setRun(result);
    setRunning(false);
    dispatch({ type: "ran" });
    const firstFail = result.results.find(r => !r.ok)?.name ?? null;
    setStreak(prev => (firstFail ? { name: firstFail, count: prev?.name === firstFail ? prev.count + 1 : 1 } : null));
    // Runs only count towards "you've tried" once the branch has changes.
    const changed = ran.branch ? changedPaths(ran.branch.start ?? ran.branch.base, workFiles) : [];
    if (ran.branch?.ticket && changed.length) {
      const tests = changed.filter(x => x.startsWith("tests/"));
      const failing = Boolean(result.timedOut) || result.loadErrors.length > 0 || result.results.some(r => !r.ok);
      dispatch({
        type: "helpRun", ticket: ran.branch.ticket, at: Date.now(),
        red: result.results.some(r => !r.ok && tests.includes(r.file)),
        green: !failing && result.results.length > 0 && tests.length > 0 && changed.some(x => x.startsWith("src/")),
      });
    }
  }, [nav.sandbox, running, dispatch, store, setRight]);

  useEffect(() => {
    codeHandle.current = {
      open,
      select: (path, from, to) => { open(path); setHot({ path, range: [from, to] }); scrollToLine(from); },
      tab: setRight,
      search: setQuery,
      run: runTests,
      current: () => currentRef.current,
    };
    return () => { codeHandle.current = null; };
  }, [open, runTests, scrollToLine, setRight]);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 1800);
    return () => window.clearTimeout(t);
  }, [flash]);

  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 3) return;
    const t = window.setTimeout(() => dispatch({ type: "seen", keys: [`search:${q}`] }), 700);
    return () => window.clearTimeout(t);
  }, [query, dispatch]);

  // Looking at the app after the tests went green counts as checking the fix.
  const green = branch?.ticket ? state.help[branch.ticket]?.green : undefined;
  useEffect(() => {
    if (right === "preview" && branch?.ticket && green) dispatch({ type: "seen", keys: [`checked:${branch.ticket}`] });
  }, [right, branch?.ticket, green, dispatch]);

  function pin(from: number, to: number, text: string) {
    if (!ticket) { nav.toast("Start a branch or pick up a ticket first, so the note has somewhere to go."); return; }
    dispatch({ type: "note", note: { id: newId("n"), ticket, kind: "code", quote: text, source: `${current}:${from}${to !== from ? `-${to}` : ""}`, note: "", at: Date.now(), day: state.day } });
    nav.toast(`Pinned to ${ticket}. Add a line about why it matters on the ticket.`);
  }

  // Ctrl+click: the team's code jumps to its definition, JavaScript's own opens the reference.
  function definition(word: string) {
    dispatch({ type: "seen", keys: [`def:${word}`] });
    const text = files[current] ?? "";
    for (const m of text.matchAll(IMPORTS)) {
      const names = m[1].split(",").map(x => x.trim()).filter(Boolean).map(x => { const [orig, alias] = x.split(/\s+as\s+/); return { orig: orig.trim(), local: (alias ?? orig).trim() }; });
      const hit = names.find(n => n.local === word);
      if (!hit) continue;
      if (m[2] === "vitest") { openRef(word); return; }
      const target = resolveImport(current, m[2], files);
      if (files[target] !== undefined) { open(target, findDef(files[target], hit.orig) || 1); nav.toast(`${word} comes from ${target}.`); return; }
    }
    const here = findDef(text, word);
    if (here) { open(current, here); return; }
    const elsewhere = Object.keys(files).sort((a, b) => Number(b.startsWith("src/")) - Number(a.startsWith("src/"))).find(path => path.endsWith(".js") && findDef(files[path], word));
    if (elsewhere) { open(elsewhere, findDef(files[elsewhere], word)); nav.toast(`${word} is defined in ${elsewhere}.`); return; }
    const data = Object.keys(files).find(path => path.startsWith("src/data/") && new RegExp(`\\b${word}:`).test(files[path]));
    if (data && !refFor(word)) { open(data, lineContaining(files[data], `${word}:`)); nav.toast(`${word} is a field of each record in ${data}.`); return; }
    if (openRef(word)) return;
    nav.toast(`Couldn't find where ${word} comes from. Try Search in files.`);
  }
  function openRef(word: string) {
    const entry = refFor(word);
    if (!entry) return false;
    setRight("docs");
    setRefFocus({ id: entry.id, at: Date.now() });
    return true;
  }

  // Puts a test into a test file on the branch, creating the file if needed, and opens it.
  function insertTest(path: string, block: string, create?: string, imports: { name: string; from: string }[] = []) {
    const now = store.getState();
    if (!now.repo.branch) { nav.toast("Start a branch first: tests are code too, and changes live on a branch."); return; }
    const exists = now.repo.work[path] !== undefined;
    let content = now.repo.work[path] ?? create ?? emptyTestFile(path.split("/").pop()!.replace(".test.js", ""), imports);
    for (const i of imports) content = ensureImport(content, i.name, i.from);
    const out = addTest(content, block);
    dispatch(exists ? { type: "edit", path, content: out.content } : { type: "createFile", path, content: out.content });
    open(path, out.line);
    nav.toast(`Test added to ${path}. Run the tests: it should fail first.`);
  }
  function testFromInspect(item: Inspected) {
    const code = testCode(item);
    if (!code || !item.test) return;
    insertTest(item.test.path, code, undefined, item.test.imports);
  }
  function applySuggestion(path: string, from: string, to: string) {
    const now = store.getState();
    if (!now.repo.branch) { nav.toast("Start a branch first, then apply the change."); return false; }
    const cur = now.repo.work[path];
    if (cur === undefined || !cur.includes(from)) return false;
    const next = cur.replace(from, to);
    dispatch({ type: "edit", path, content: next });
    open(path, lineContaining(next, to.split("\n").find(l => l.trim()) ?? ""));
    return true;
  }

  // The mentor's "show me": he does the step in the workspace.
  function show2(x: Show) {
    if (!plan) return;
    switch (x.kind) {
      case "open": open(x.path, x.find ? lineContaining(files[x.path], x.find) : undefined); break;
      case "search": setQuery(x.query); break;
      case "preview": setRight("preview"); window.setTimeout(() => previewHandle.current?.drive(x), 50); break;
      case "branch": if (!store.getState().repo.branch) { startBranch(ctx, plan); nav.toast(`Branch started for ${plan}.`); } break;
      case "test": {
        if (!store.getState().repo.branch) startBranch(ctx, plan);
        window.setTimeout(() => insertTest(x.path, x.code, x.create), 0);
        break;
      }
      case "go": nav.go(x.view); break;
      case "pr": { const pr = prFor(store.getState(), plan); if (pr) nav.go({ name: "pulls", pr: pr.number }); else nav.toast("Open the pull request from the bar above the editor first."); break; }
      case "suggest": break;
    }
  }
  function ask(text: string) { openAssistant(text); }

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: { path: string; line: number; text: string }[] = [];
    for (const path of Object.keys(files).sort()) {
      files[path].split("\n").forEach((text, i) => { if (out.length < 80 && text.toLowerCase().includes(q)) out.push({ path, line: i + 1, text }); });
    }
    return out;
  }, [query, files]);

  const groups = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const path of paths) { const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : ""; out.set(dir, [...(out.get(dir) ?? []), path]); }
    return [...out.entries()].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
  }, [paths]);

  const value = files[current] ?? base[current] ?? "";
  const editable = Boolean(branch) && files[current] !== undefined;
  const changed = status(current);
  const failed = run ? run.results.filter(r => !r.ok).length + run.loadErrors.length + (run.timedOut ? 1 : 0) : 0;
  const prCount = state.prs.filter(x => x.status === "open" && (x.number === 57 || x.number === 70 || x.author === "intern")).length;
  const show = (k: "files" | "editor" | "right") => !narrow || narrowPane === k || (k === "editor" && narrowPane === "tests");

  return (
    <div className={s.code} data-theme={dark ? "dark" : "light"} data-files={panels.files && !narrow} data-right={panels.right && !narrow} data-narrow={narrow}>
      <Rail active={{ files: panels.files, tests: panels.tests, preview: panels.right && right === "preview", ai: panels.right && right === "ai" }}
        onFiles={() => { togglePanel("files"); setNarrowPane("files"); }}
        onTests={() => { togglePanel("tests"); setNarrowPane("editor"); }}
        onPreview={() => { if (panels.right && right === "preview" && !narrow) togglePanel("right", false); else setRight("preview"); }}
        onAi={() => { if (panels.right && right === "ai" && !narrow) togglePanel("right", false); else setRight("ai"); }}
        onReviews={() => nav.go({ name: "pulls" })} reviews={prCount} />

      {narrow && (
        <div className={s.narrowTabs} role="tablist" aria-label="Code panes">
          {([["files", "Files"], ["editor", "Editor and tests"], ["right", right === "ai" ? "AI log" : "Preview"]] as [NarrowPane, string][]).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={narrowPane === k || (k === "editor" && narrowPane === "tests")} onClick={() => setNarrowPane(k)}>{label}</button>
          ))}
        </div>
      )}

      {(narrow ? show("files") : panels.files) && (
      <aside className={s.explorer} aria-label="Files" data-tour="explorer">
        <div className={s.explorerHead}>
          <div className={s.row} style={{ flexWrap: "nowrap" }}>
            <Search size={14} color="#6B7884" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search in files" aria-label="Search in files" data-tour="code-search" />
            {branch && <button className={p.iconButton} aria-label="New file" title="New file" onClick={() => {
              const path = window.prompt("New file path, for example tests/stipend.test.js", "tests/")?.trim();
              if (!path || files[path] !== undefined || !/^[\w./-]+$/.test(path)) return;
              dispatch({ type: "createFile", path, content: /\.test\.js$/.test(path) ? TEST_TEMPLATE : "" });
              open(path);
            }}><FilePlus2 size={15} /></button>}
          </div>
        </div>
        {hits.length > 0 || query.trim().length >= 2 ? (
          <div className={s.hits}>
            <span className={s.muted} style={{ fontSize: 12, padding: "0 6px" }}>{hits.length ? `${hits.length} result${hits.length === 1 ? "" : "s"}` : "No results"}</span>
            {hits.map(h => (
              <button key={`${h.path}:${h.line}`} className={s.hit} onClick={() => { open(h.path, h.line); setNarrowPane("editor"); }}>
                <b>{h.path}:{h.line}</b>
                <code className={s.mono}>{h.text.trim()}</code>
              </button>
            ))}
          </div>
        ) : (
          <div className={s.tree}>
            {groups.map(([dir, list]) => (
              <div key={dir || "root"}>
                {dir && <div className={s.folder}>{dir}</div>}
                {list.map(path => {
                  const st = status(path);
                  return (
                    <button key={path} className={s.file} aria-current={path === current ? "true" : undefined} onClick={() => { open(path); setNarrowPane("editor"); }} title={path} style={st === "D" ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>
                      <FileCode2 size={13} />{path.split("/").pop()}{st && <em data-k={st}>{st}</em>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </aside>
      )}

      <section className={s.center} aria-label="Editor" hidden={!show("editor")}>
        <div className={s.codeBar}>
          <div className={s.layoutSeg} role="group" aria-label="Layout">
            {(Object.keys(LAYOUTS) as (keyof typeof LAYOUTS)[]).map(name => (
              <button key={name} aria-pressed={samePanels(panels, LAYOUTS[name])} onClick={() => layout(name)} title={LAYOUT_HINT[name]}>{name}</button>
            ))}
          </div>
          <button className={s.themeToggle} onClick={() => setDark(d => { try { localStorage.setItem(THEME_KEY, d ? "light" : "dark"); } catch { /* fine */ } return !d; })} aria-pressed={dark} aria-label={dark ? "Switch to the light editor" : "Switch to the dark editor"}>{dark ? <Sun size={14} /> : <Moon size={14} />}{dark ? "Light" : "Dark"}</button>
        </div>
        <BranchBar onRun={() => void runTests()} running={running} />
        {plan && <Guide ticket={plan} files={files} onShow={nav.demo ? undefined : show2} onApply={nav.demo ? undefined : applySuggestion} onAsk={nav.demo ? undefined : ask} />}
        <div className={s.tabs} role="tablist" aria-label="Open files">
          {tabs.map(path => (
            <button key={path} role="tab" aria-selected={path === current} onClick={() => setCurrent(path)} title={path}>
              {path.split("/").pop()}{status(path) && <span className={s.dirty}>●</span>}
              {tabs.length > 1 && <span role="button" aria-label={`Close ${path}`} onClick={e => { e.stopPropagation(); setTabs(t => { const next = t.filter(x => x !== path); if (current === path) setCurrent(next[next.length - 1]); return next; }); }}><X size={12} /></span>}
            </button>
          ))}
        </div>
        <div ref={wrap} className={s.editorWrap}>
          {!branch && <div className={s.readonlyNote}>You&apos;re reading main. Start a branch above to change code; you can still search, read and pin lines to a ticket.</div>}
          <Editor key={current} path={current} value={value} readOnly={!editable} onChange={v => dispatch({ type: "edit", path: current, content: v })} onRun={() => void runTests()}
            hot={hot?.path === current ? hot.range : null} flash={flash?.path === current ? flash.line : null} onPin={pin} pinLabel={ticket ? `Pin to ${ticket}:` : "Pin"} onDefinition={definition} />
        </div>
        <div className={s.statusBar}>
          <span>{current}</span>
          <span>{langOf(current) === "js" ? "JavaScript" : langOf(current) === "md" ? "Markdown" : langOf(current) === "json" ? "JSON" : "Text"} · 2 spaces</span>
          {changed && <span className={s.dirty}>{changed === "A" ? "New file" : changed === "D" ? "Deleted" : "Modified"}</span>}
          <span className={s.grow} />
          {langOf(current) === "js" && <span className={s.statusHint}>{mac ? "Cmd" : "Ctrl"}+click a name to jump to it</span>}
          {!panels.tests && <button onClick={() => togglePanel("tests", true)}><FlaskConical size={12} />Tests{run ? ` (${failed ? `${failed} failed` : "all passed"})` : ""}</button>}
          {branch && changed && <button onClick={() => { if (window.confirm(`Undo every change to ${current} on this branch?`)) dispatch({ type: "revertFile", path: current }); }}><RotateCcw size={12} />Revert file</button>}
          {branch && files[current] !== undefined && current.startsWith("tests/") && base[current] === undefined && <button onClick={() => { if (window.confirm(`Delete ${current}?`)) dispatch({ type: "deleteFile", path: current }); }}>Delete file</button>}
        </div>
        {panels.tests && (
          <div className={s.testsDock} aria-label="Tests" role="region">
            <button className={s.dockClose} onClick={() => togglePanel("tests", false)} aria-label="Hide tests"><X size={13} /></button>
            <TestsPanel run={run} running={running} onRun={() => void runTests()} onOpen={open} stuck={streak && streak.count >= 3 ? streak.name.split(" > ").slice(1).join(" > ") || streak.name : null} onAsk={ask}
              onPin={ticket ? (name, error) => { dispatch({ type: "note", note: { id: newId("n"), ticket, kind: "test", quote: `${name}\n${error}`, source: "Test run", note: "", at: Date.now(), day: state.day } }); nav.toast(`Pinned to ${ticket}.`); } : undefined} />
          </div>
        )}
      </section>

      {(narrow ? show("right") : panels.right) && (
      <aside className={s.right} aria-label="Preview and AI log">
        <div className={s.rightTabs} role="tablist">
          <button role="tab" aria-selected={right === "preview"} onClick={() => setRight("preview")} data-tour="tab-preview"><MonitorSmartphone size={15} />Preview</button>
          <button role="tab" aria-selected={right === "ai"} onClick={() => setRight("ai")} data-tour="tab-ai"><Sparkles size={15} />AI log</button>
          {right === "docs" && <button role="tab" aria-selected onClick={() => setRight("docs")}>Explain<span role="button" aria-label="Close the explanation" onClick={e => { e.stopPropagation(); setRight("preview"); }}><X size={12} /></span></button>}
        </div>
        <div className={s.rightBody}>
          <div hidden={right !== "preview"}>
            <Preview files={files} day={state.day} onLog={entries => setLogs(l => [...l, ...entries].slice(-40))} onOpen={(path, line) => { open(path, line); setNarrowPane("editor"); }} onTest={testFromInspect} />
            {logs.length > 0 && <div style={{ padding: "0 12px 12px" }}><div className={`${s.console} ${s.mono}`} aria-label="App console">{logs.map((l, i) => <div key={i} data-level={l.level}>{l.text}</div>)}</div></div>}
          </div>
          {right === "ai" && <AiLog />}
          {right === "docs" && <Reference focus={refFocus} />}
        </div>
      </aside>
      )}
    </div>
  );
}

type Panels = { files: boolean; tests: boolean; right: boolean };
type NarrowPane = "files" | "editor" | "tests" | "right";
const PANELS_KEY = "balesh:career-lab:tech-internship:panels";
const THEME_KEY = "balesh:career-lab:tech-internship:editor-theme";
const LAYOUTS = { Focus: { files: true, tests: false, right: false }, Build: { files: true, tests: false, right: true }, Test: { files: false, tests: true, right: true } } satisfies Record<string, Panels>;
const LAYOUT_HINT = { Focus: "Files and the editor", Build: "Files, the editor and the preview", Test: "The editor, tests under it and the preview" };
const samePanels = (x: Panels, y: Panels) => x.files === y.files && x.tests === y.tests && x.right === y.right;
function readPanels(): Panels {
  try { const raw = localStorage.getItem(PANELS_KEY); if (raw) return { ...LAYOUTS.Build, ...JSON.parse(raw) }; } catch { /* fine */ }
  return LAYOUTS.Build;
}
function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1100px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

// The vertical rail: turns panels on and off, and opens pull requests under Reviews.
export function Rail({ active, onFiles, onTests, onPreview, onAi, onReviews, reviews, reviewing = false }: {
  active: { files: boolean; tests: boolean; preview: boolean; ai: boolean };
  onFiles: () => void; onTests: () => void; onPreview: () => void; onAi: () => void; onReviews: () => void; reviews: number; reviewing?: boolean;
}) {
  const items = [
    { k: "files", label: "Files", icon: Files, on: active.files, click: onFiles },
    { k: "tests", label: "Tests", icon: FlaskConical, on: active.tests, click: onTests },
    { k: "preview", label: "Preview", icon: MonitorSmartphone, on: active.preview, click: onPreview },
    { k: "ai", label: "AI log", icon: Sparkles, on: active.ai, click: onAi },
  ];
  return (
    <nav className={s.rail} aria-label="Panels">
      {items.map(x => <button key={x.k} onClick={x.click} aria-pressed={x.on} aria-label={x.label} title={x.label}><x.icon size={18} /></button>)}
      <span className={s.railGap} />
      <button onClick={onReviews} aria-pressed={reviewing} aria-label="Reviews and pull requests" title="Reviews and pull requests" data-tour="nav-pulls"><GitPullRequest size={18} />{reviews > 0 && <b>{reviews}</b>}</button>
    </nav>
  );
}
