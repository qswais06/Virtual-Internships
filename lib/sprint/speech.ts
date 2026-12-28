import "server-only";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { pieces } from "./pieces";
import { VOICES } from "./voices";

// A free voice that runs on this machine (Kokoro, an open model). It speaks whenever Retell is not
// set up or refuses a call. Get it once with npm run voice:local. LOCAL_VOICE=off turns it off.
const REPO = "onnx-community/Kokoro-82M-v1.0-ONNX", DIR = path.join(process.cwd(), ".voice-model");
export const speaks = () => process.env.LOCAL_VOICE !== "off" && existsSync(path.join(DIR, REPO, "onnx", "model_quantized.onnx"));

type Sound = { audio: Float32Array; rate: number };
type Voice = { say(text: string, voice: string, speed?: number): Promise<Sound>; end(): Promise<void> };
type Told = { said: string[]; bells: Set<() => void> };
const g = globalThis as unknown as { sprintTts?: Promise<Voice>; sprintLine?: { urgent: boolean; run: () => Promise<unknown> }[]; sprintBusy?: boolean; sprintSaid?: Map<string, Promise<Buffer>>; sprintLive?: Map<string, Told> };

// The model lives on its own thread (speech-worker.mjs), so the server keeps answering everybody
// else while it makes sound. Half of the processor is as fast as all of it.
export const wake = (): Promise<Voice> => (g.sprintTts ??= new Promise<Voice>((done, fail) => {
  const file = path.join(process.cwd(), "lib", "sprint", "speech-worker.mjs"), w = new Worker(/* turbopackIgnore: true */ file, { workerData: { dir: `${DIR}/`, repo: REPO, threads: Math.max(2, Math.floor(availableParallelism() / 2)) } });
  const open = new Map<number, { done: (s: Sound) => void; fail: (e: Error) => void }>(); let n = 0, ended = () => {};
  const lost = (e: Error) => { g.sprintTts = undefined; fail(e); for (const o of open.values()) o.fail(e); open.clear(); ended(); };
  w.on("message", (m: { ready?: true; failed?: string; ended?: true; id: number; audio: Float32Array; rate: number; error?: string }) => {
    if (m.ready) return done({ say: (text, voice, speed) => new Promise((ok, no) => { open.set(++n, { done: ok, fail: no }); w.postMessage({ id: n, text, voice, speed }); }), end: () => new Promise(d => { ended = d; w.postMessage({ end: true }); }) });
    if (m.failed) return lost(new Error(m.failed)); if (m.ended) { g.sprintTts = undefined; return ended(); }
    const o = open.get(m.id); open.delete(m.id); if (m.error) o?.fail(new Error(m.error)); else o?.done(m);
  });
  w.on("error", lost); w.on("exit", () => lost(new Error("the voice stopped")));
}));

// letting go of the model before a script ends
export const rest = async () => { await (await g.sprintTts)?.end(); };

// One piece at a time, because two at once would make both late. The first words of a reply go
// ahead of the rest of somebody else's.
function samples(text: string, who: "mentor" | "owner", urgent: boolean) {
  const said = text.replace(/[`*_#<>]/g, " ").replace(/\s+/g, " ").trim().replace(/([a-z0-9])$/i, "$1,"), line = (g.sprintLine ??= []);
  return new Promise<Sound>((done, fail) => {
    line.push({ urgent, run: async () => { try { const v = VOICES[who].local as { voice: string; speed?: number }; done(await (await wake()).say(said, v.voice, v.speed)); } catch (e) { fail(e); } } });
    if (g.sprintBusy) return; g.sprintBusy = true;
    void (async () => { while (line.length) { const n = line.findIndex(x => x.urgent); await line.splice(Math.max(0, n), 1)[0].run(); } g.sprintBusy = false; })();
  });
}
function wav(a: Float32Array, rate: number) {
  const b = Buffer.alloc(44 + a.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(a.length * 2, 40);
  for (let i = 0; i < a.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[i])) * 32767), 44 + i * 2);
  return b;
}
export function speak(text: string, who: "mentor" | "owner", urgent = false): Promise<Buffer> {
  const all = (g.sprintSaid ??= new Map()), key = `${who} ${text}`, had = all.get(key); if (had) return had;
  const job = samples(text, who, urgent).then(r => wav(r.audio, r.rate)); all.set(key, job); job.catch(() => all.delete(key));
  if (all.size > 80) all.delete(all.keys().next().value!);
  return job;
}
// While a reply is still being written, every sentence that is finished is already turned into sound,
// and the student who waits for it (key) can hear it before the rest exists. Without a key nobody listens.
const told = (key: string) => { const all = (g.sprintLive ??= new Map()); let t = all.get(key); if (!t) { t = { said: [], bells: new Set() }; all.set(key, t); setTimeout(() => all.delete(key), 60_000).unref(); } return t; };
export function ahead(who: "mentor" | "owner", key: string) {
  let sent = key && speaks() ? 0 : 1e6; const t = sent ? null : told(key);
  return (soFar: string) => { const p = pieces(soFar); while (sent + 1 < p.length && p[sent + 1].length >= 14) { speak(p[sent], who, sent === 0).catch(() => {}); t?.said.push(p[sent]); sent++; } t?.bells.forEach((b: () => void) => b()); };
}
// piece n of a reply that is still being written, or null when it does not come
export function heard(key: string, n: number, gone: AbortSignal): Promise<string | null> {
  const t = told(key);
  return new Promise(done => { const look = () => { if (t.said[n]) end(t.said[n]); }, late = setTimeout(() => end(null), 25_000), end = (x: string | null) => { clearTimeout(late); t.bells.delete(look); done(x); }; t.bells.add(look); gone.addEventListener("abort", () => end(null)); look(); });
}
