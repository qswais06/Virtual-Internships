"use client";
import { WORKER_SOURCE } from "./worker";
import type { Files } from "../content/repo";

// Runs the intern's code without letting it touch Balesh. A hidden iframe with an opaque
// origin (sandbox="allow-scripts", no allow-same-origin) and a content security policy that
// blocks all network access hosts the workers. Test runs get a fresh worker and a deadline;
// the preview keeps one worker per version of the files and every call has a timeout, so an
// infinite loop costs a restart, never a frozen tab. Results are validated before use.

export type TestResult = { file: string; name: string; ok: boolean; ms: number; error?: string; where?: string };
export type LogEntry = { level: "log" | "info" | "warn" | "error"; text: string };
export type TestRun = { results: TestResult[]; loadErrors: { file: string; error: string }[]; logs: LogEntry[]; timedOut?: string; at: number; ms: number };
export type CallResult<T> = { value?: T; error?: string; logs: LogEntry[] };
export type SandboxEvent =
  | { kind: "render"; query: string | null; ids: string[] }
  | { kind: "request"; query: string; ms: number }
  | { kind: "searchError"; query: string; error: string }
  | { kind: "post"; listingId: string; key: string | null };

const HOST = String.raw`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'; img-src 'none'; style-src 'none'; base-uri 'none'; form-action 'none'"></head><body><script>
const workerUrl = URL.createObjectURL(new Blob([SOURCE], { type: "text/javascript" }));
let preview = null, version = null;
const timers = {};
function reply(id, result) { parent.postMessage({ id: id, result: result }, "*"); }
function previewWorker(v, files) {
  if (preview && version === v) return preview;
  if (preview) preview.terminate();
  preview = new Worker(workerUrl);
  version = v;
  preview.onmessage = function (e) {
    const d = e.data || {};
    if (d.type === "result") { clearTimeout(timers[d.id]); delete timers[d.id]; reply(d.id, d.result); }
    else if (d.type === "event") parent.postMessage({ type: "event", version: version, event: d.event }, "*");
  };
  preview.onerror = function (e) { e.preventDefault(); };
  preview.postMessage({ type: "load", files: files });
  return preview;
}
window.addEventListener("message", function (e) {
  if (e.source !== parent) return;
  const msg = e.data || {};
  if (msg.type === "test") {
    const w = new Worker(workerUrl);
    let running = "";
    let finished = false;
    const finish = function (result) { if (finished) return; finished = true; clearTimeout(deadline); w.terminate(); reply(msg.id, result); };
    const deadline = setTimeout(function () { finish({ results: [], loadErrors: [], logs: [], timedOut: running || "loading the tests" }); }, msg.deadline || 8000);
    w.onmessage = function (ev) { const d = ev.data || {}; if (d.type === "progress") running = d.running; else if (d.type === "done") finish(d.result); };
    w.onerror = function (ev) { ev.preventDefault(); finish({ results: [], loadErrors: [{ file: "", error: String(ev.message || "The test runner stopped") }], logs: [] }); };
    w.postMessage({ type: "test", files: msg.files, tests: msg.tests });
  } else if (msg.type === "call") {
    const w = previewWorker(msg.version, msg.files);
    timers[msg.id] = setTimeout(function () {
      if (preview) preview.terminate();
      preview = null; version = null;
      reply(msg.id, { error: "Your code took longer than " + Math.round((msg.timeout || 4000) / 1000) + " seconds to answer. Is there a loop that never ends, or a promise that never settles?", logs: [] });
    }, msg.timeout || 4000);
    w.postMessage({ type: "call", id: msg.id, op: msg.op, args: msg.args });
  }
});
parent.postMessage({ type: "ready" }, "*");
</script></body></html>`;

function hash(files: Files) {
  let h = 5381;
  for (const key of Object.keys(files).sort()) {
    const s = key + "\u0000" + files[key];
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  }
  return String(h >>> 0);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max) : "");
function logsOf(v: unknown): LogEntry[] {
  return Array.isArray(v) ? v.slice(-200).filter(isObj).map(l => ({ level: (["log", "info", "warn", "error"].includes(String(l.level)) ? l.level : "log") as LogEntry["level"], text: str(l.text, 2000) })) : [];
}

export class Sandbox {
  private frame: HTMLIFrameElement | null = null;
  private ready: Promise<void> = Promise.resolve();
  private seq = 0;
  private pending = new Map<number, (value: unknown) => void>();
  private listeners = new Set<(event: SandboxEvent, version: string) => void>();
  private disposed = false;

  constructor() {
    window.addEventListener("message", this.onMessage);
    this.mount();
  }

  private mount() {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.title = "Code runner";
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    this.ready = new Promise(resolve => {
      const onReady = (e: MessageEvent) => { if (e.source === frame.contentWindow && isObj(e.data) && e.data.type === "ready") { window.removeEventListener("message", onReady); resolve(); } };
      window.addEventListener("message", onReady);
    });
    const source = JSON.stringify(WORKER_SOURCE).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
    frame.srcdoc = HOST.replace("SOURCE", () => source);
    document.body.appendChild(frame);
    this.frame = frame;
  }

  private onMessage = (e: MessageEvent) => {
    if (!this.frame || e.source !== this.frame.contentWindow || !isObj(e.data)) return;
    const data = e.data;
    if (data.type === "event" && isObj(data.event)) {
      const ev = data.event;
      let event: SandboxEvent | null = null;
      if (ev.kind === "render") event = { kind: "render", query: typeof ev.query === "string" ? ev.query.slice(0, 300) : null, ids: Array.isArray(ev.ids) ? ev.ids.filter((x): x is string => typeof x === "string").slice(0, 100) : [] };
      else if (ev.kind === "request") event = { kind: "request", query: str(ev.query, 300), ms: Number(ev.ms) || 0 };
      else if (ev.kind === "searchError") event = { kind: "searchError", query: str(ev.query, 300), error: str(ev.error, 2000) };
      else if (ev.kind === "post") event = { kind: "post", listingId: str(ev.listingId, 100), key: typeof ev.key === "string" ? ev.key.slice(0, 200) : null };
      if (event) for (const l of this.listeners) l(event, str(data.version, 40));
      return;
    }
    if (typeof data.id === "number") {
      const resolve = this.pending.get(data.id);
      if (resolve) { this.pending.delete(data.id); resolve(data.result); }
    }
  };

  private restart() {
    this.frame?.remove();
    for (const resolve of this.pending.values()) resolve({ error: "The code runner restarted." });
    this.pending.clear();
    if (!this.disposed) this.mount();
  }

  private send(message: Record<string, unknown>, waitMs: number): Promise<unknown> {
    const id = ++this.seq;
    return this.ready.then(() => new Promise(resolve => {
      const timer = window.setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); resolve(null); this.restart(); } }, waitMs);
      this.pending.set(id, value => { window.clearTimeout(timer); resolve(value); });
      this.frame?.contentWindow?.postMessage({ ...message, id }, "*");
    }));
  }

  version(files: Files) { return hash(files); }

  on(listener: (event: SandboxEvent, version: string) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  async test(files: Files, tests: string[], deadline = 8000): Promise<TestRun> {
    const started = performance.now();
    const raw = await this.send({ type: "test", files, tests, deadline }, deadline + 3000);
    const ms = Math.round(performance.now() - started);
    if (!isObj(raw)) return { results: [], loadErrors: [{ file: "", error: "The test runner did not answer. Try again." }], logs: [], at: Date.now(), ms };
    const results = Array.isArray(raw.results) ? raw.results.filter(isObj).slice(0, 500).map(r => ({ file: str(r.file, 200), name: str(r.name, 400), ok: r.ok === true, ms: Number(r.ms) || 0, error: r.error ? str(r.error) : undefined, where: r.where ? str(r.where, 400) : undefined })) : [];
    const loadErrors = Array.isArray(raw.loadErrors) ? raw.loadErrors.filter(isObj).slice(0, 50).map(r => ({ file: str(r.file, 200), error: str(r.error) })) : [];
    return { results, loadErrors, logs: logsOf(raw.logs), timedOut: raw.timedOut ? str(raw.timedOut, 400) : undefined, at: Date.now(), ms };
  }

  async call<T>(files: Files, op: string, args: Record<string, unknown> = {}, timeout = 4000): Promise<CallResult<T>> {
    const raw = await this.send({ type: "call", version: hash(files), files, op, args, timeout }, timeout + 3000);
    if (!isObj(raw)) return { error: "The preview did not answer. Try again.", logs: [] };
    return { value: raw.value as T, error: raw.error ? str(raw.error) : undefined, logs: logsOf(raw.logs) };
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("message", this.onMessage);
    this.frame?.remove();
    this.frame = null;
    this.pending.clear();
    this.listeners.clear();
  }
}

export const testFiles = (files: Files) => Object.keys(files).filter(p => /\.test\.js$/.test(p)).sort();
