// Records everything the mentor says that was written ahead, with the voice in lib/sprint/voices.ts.
// Only new or changed lines are recorded, old clips are removed at the end. A few lines are spoken
// in one go, the way a person would, and then cut apart in the pauses.
// Run: npm run voice   (needs RETELL_API_KEY, RETELL_RECORDER_ID, Chrome and a Mac; -- --dry lists what is missing)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { mouthEnvelope } from "../narration-envelope.mjs";
import { allLines } from "../../lib/sprint/narration";
import { bare, clipId, evenly } from "../../lib/sprint/voice";
import { VOICES } from "../../lib/sprint/voices";

const OUT = "public/voice", LIST = "lib/sprint/voice.json", AT_ONCE = 4, KEY = process.env.RETELL_API_KEY, AGENT = process.env.RETELL_RECORDER_ID;
type Clip = { secs: number; mouth?: string; words: number[] };
type Word = { word: string; start: number; end: number };
mkdirSync(OUT, { recursive: true });
const had = JSON.parse(readFileSync(LIST, "utf8")) as Record<string, Clip>, file = (id: string) => `${OUT}/${id}.m4a`, keep: Record<string, Clip> = {};
const todo = allLines().filter(t => { const id = clipId(t); if (had[id] && existsSync(file(id))) { keep[id] = had[id]; return Boolean((had[id] as { local?: boolean }).local); } /* the free voice only stood in */ return true; });
console.log(`${allLines().length} lines, ${todo.length} to record`);
if (process.argv.includes("--dry")) { for (const t of todo) console.log("-", t); process.exit(); }
if (!KEY || !AGENT) { console.log("RETELL_API_KEY and RETELL_RECORDER_ID are missing. Run npm run voice:setup first."); process.exit(1); }

const api = async <T,>(p: string, body?: object) => { const r = await fetch(`https://api.retellai.com/${p}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${p.split("/").slice(0, 2).join("/")} ${r.status} ${(await r.text()).slice(0, 160)}`); return r.json() as Promise<T>; };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const RATE = 24000, tmp = mkdtempSync(path.join(tmpdir(), "voice-"));
const wav = (pcm: Int16Array, rate = RATE) => { const h = Buffer.alloc(44); h.write("RIFF"); h.writeUInt32LE(36 + pcm.length * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length * 2, 40); return Buffer.concat([h, Buffer.from(pcm.buffer, pcm.byteOffset, pcm.length * 2)]); };
// the voice is the louder of the two channels, the other one is our silent microphone
function voiceOf(b: Buffer) {
  let at = 12, ch = 1, rate = RATE, data = b.subarray(0, 0);
  while (at + 8 <= b.length) { const id = b.toString("ascii", at, at + 4), n = b.readUInt32LE(at + 4); if (id === "fmt ") { ch = b.readUInt16LE(at + 10); rate = b.readUInt32LE(at + 12); } if (id === "data") data = b.subarray(at + 8, Math.min(b.length, at + 8 + n)); at += 8 + n + (n % 2); }
  const n = Math.floor(data.length / 2 / ch), all = Array.from({ length: ch }, () => new Int16Array(n)), sum = new Array(ch).fill(0) as number[];
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = data.readInt16LE((i * ch + c) * 2); all[c][i] = v; sum[c] += Math.abs(v); }
  return { pcm: all[sum.indexOf(Math.max(...sum))], rate };
}
const quietest = (pcm: Int16Array, rate: number, a: number, b: number) => { const w = Math.round(rate * 0.03); let best = (a + b) / 2, low = Infinity; for (let s = Math.floor(a * rate); s + w < b * rate; s += Math.round(w / 3)) { let e = 0; for (let i = s; i < s + w; i++) e += Math.abs(pcm[i] ?? 0); if (e < low) { low = e; best = (s + w / 2) / rate; } } return best; };

const page = (await build({ stdin: { resolveDir: process.cwd(), loader: "ts", contents: `import { RetellWebClient } from "retell-client-js-sdk";
  window.record = (join, most) => new Promise(done => { const c = new RetellWebClient(); let heard = 0, last = Date.now(), over = false; const end = w => { if (over) return; over = true; try { c.stopCall(); } catch {} done(w); };
    c.on("call_ended", () => end("ended")); c.on("error", e => end("error " + e)); c.startCall({ callId: join.call_id, accessToken: join.access_token, transport: join.transport, iceServers: join.ice_servers }).catch(e => end("start " + e.message));
    const t0 = Date.now(), t = setInterval(() => { const v = c.analyzerComponent ? c.analyzerComponent.calculateVolume() : 0; if (v > 0.02) { heard += 100; last = Date.now(); } if (heard > 1500 && Date.now() - last > 6000 || Date.now() - t0 > most) { clearInterval(t); end("done " + heard); } }, 100); });` }, bundle: true, write: false, format: "iife", platform: "browser" })).outputFiles[0].text;
writeFileSync(`${tmp}/quiet.wav`, wav(new Int16Array(RATE * 2)));
const chrome = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${tmp}/quiet.wav`] });
const save = () => writeFileSync(LIST, JSON.stringify(keep) + "\n");

// a call nobody joins still takes one of the few lines we have, so never open one without a browser
for (const sig of ["SIGTERM", "SIGINT"] as const) process.on(sig, () => process.exit(1));
chrome.on("disconnected", () => { if (!finished) process.exit(1); });
let finished = false;

async function record(lines: string[]) {
  while (Number((await api<{ current_concurrency: number }>("get-concurrency")).current_concurrency) > 12) await wait(5000);
  const join = await api<{ call_id: string }>("v3/create-web-call", { agent_id: AGENT, retell_llm_dynamic_variables: { script: lines.join("\n\n") }, agent_override: { agent: VOICES.mentor.lesson } });
  const cx = await chrome.newContext({ permissions: ["microphone"] }), tab = await cx.newPage();
  await tab.route("http://localhost/**", r => r.fulfill({ contentType: "text/html", body: "<title>Recording</title>" })); await tab.goto("http://localhost/"); await tab.evaluate(page);
  const how = await tab.evaluate(`window.record(${JSON.stringify(join)}, ${(lines.join(" ").split(/\s+/).length / 2 + 40) * 1000})`); await cx.close();
  type Got = { recording_multi_channel_url?: string; recording_url?: string; transcript_object?: { role: string; words?: Word[] }[] }; let got: Got = {};
  for (let i = 0; i < 40 && !(got.recording_multi_channel_url ?? got.recording_url); i++) { await wait(2000); got = await api<Got>(`v2/get-call/${join.call_id}`); }
  const url = got.recording_multi_channel_url ?? got.recording_url; if (!url) throw new Error(`no recording, ${how}`);
  const { pcm, rate } = voiceOf(Buffer.from(await (await fetch(url)).arrayBuffer())), said = (got.transcript_object ?? []).filter(t => t.role === "agent").flatMap(t => t.words ?? []).filter(w => bare(w.word));
  // every line's own words, found in what was said
  let k = 0; const spans = lines.map(l => { const want = l.split(/\s+/).map(bare), hits: (Word | null)[] = want.map(w => { if (!w) return null; for (let j = k; j < Math.min(k + 4, said.length); j++) if (bare(said[j].word) === w) { k = j + 1; return said[j]; } return null; }); return hits; });
  const ends = spans.map(h => h.filter(x => x !== null)).map(h => (h.length ? { a: h[0].start, b: h.at(-1)!.end, n: h.length } : null)), total = pcm.length / rate;
  if (ends.some((e, i) => !e || e.n < lines[i].split(/\s+/).filter(bare).length * 0.8)) throw new Error(`the words do not line up, ${how}, ${said.length} words heard`);
  lines.forEach((l, i) => {
    const e = ends[i]!, from = i ? quietest(pcm, rate, ends[i - 1]!.b, e.a) : Math.max(0, e.a - 0.12), to = i + 1 < lines.length ? quietest(pcm, rate, e.b, ends[i + 1]!.a) : Math.min(total, e.b + 0.35);
    // no more than a breath of silence at either side
    const a = Math.max(from, e.a - 0.12), b = Math.min(to, e.b + 0.35), cut = pcm.slice(Math.round(a * rate), Math.round(b * rate)), edge = Math.round(rate * 0.008); for (let j = 0; j < edge; j++) { cut[j] = (cut[j] * j) / edge; cut[cut.length - 1 - j] = (cut[cut.length - 1 - j] * j) / edge; }
    const id = clipId(l), secs = Math.round((cut.length / rate) * 100) / 100, flat = evenly(l, secs), w = `${tmp}/${id}.wav`; writeFileSync(w, wav(cut, rate));
    execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", "-q", "127", w, file(id)]);
    let last = 0; const words = spans[i].map((x, n) => (last = Math.max(last, x ? x.start - a : Math.max(last, Math.min(flat[n], last + 0.3))))).map(x => Math.round(x * 100) / 100);
    keep[id] = { secs, mouth: mouthEnvelope(w), words };
  });
  save(); console.log(`${Object.keys(keep).length} of ${allLines().length}`);
}
// about 45 seconds in one go
const groups: string[][] = []; let n = 999; for (const t of todo) { const w = t.split(/\s+/).length; if (n + w > 115) { groups.push([]); n = 0; } groups.at(-1)!.push(t); n += w; }
let failed = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let g = groups.shift(); g; g = groups.shift()) for (let t = 1; ; t++) { try { await record(g); break; } catch (e) { console.log("again:", (e as Error).message); if (t === 3) { failed += g.length; for (const l of g) console.log("FAILED", l.slice(0, 80)); break; } await wait(3000); } } }));
finished = true; await chrome.close(); save(); rmSync(tmp, { recursive: true });
if (!failed) for (const f of readdirSync(OUT)) if (/\.(mp3|m4a)$/.test(f) && !keep[f.slice(0, -4)]) rmSync(`${OUT}/${f}`);
console.log(`${Object.keys(keep).length} clips, ${Math.round(Object.values(keep).reduce((s, c) => s + c.secs, 0))} seconds, ${failed} failed`);
process.exit(failed ? 1 : 0);
