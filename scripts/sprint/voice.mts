// Records everything the mentor and the owner say that was written ahead. Only new or changed
// lines are recorded, old clips are removed at the end.
// Run: npm run voice   (needs OPENAI_API_KEY and a Mac; add -- --dry to list what is missing)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { mouthEnvelope } from "../narration-envelope.mjs";
import { allLines } from "../../lib/sprint/narration";
import { clipId, perform, speak, wordTimes } from "../../lib/sprint/voice";

const OUT = "public/voice", LIST = "lib/sprint/voice.json";
mkdirSync(OUT, { recursive: true });
type Clip = { secs: number; mouth?: string; words: number[] };
const had = JSON.parse(readFileSync(LIST, "utf8")) as Record<string, Clip>;
const lines = allLines(), file = (id: string) => `${OUT}/${id}.mp3`, keep: Record<string, Clip> = {};
const todo = lines.filter(l => { const id = clipId(l.text, l.who); if (had[id] && existsSync(file(id))) { keep[id] = had[id]; return false; } return true; });
console.log(`${lines.length} lines, ${todo.length} to record`);
if (process.argv.includes("--dry")) { for (const t of todo) console.log("-", t.text); process.exit(); }
let failed = 0, spare = 0;
const save = () => writeFileSync(LIST, JSON.stringify(keep) + "\n");
const work = async () => {
  for (let l = todo.shift(); l; l = todo.shift()) {
    const id = clipId(l.text, l.who);
    let r = (await perform(l.text, l.who)) ?? (await perform(l.text, l.who)) ?? (await perform(l.text, l.who));
    if (!r) { r = await speak(l.text, l.who); spare++; }
    if (!r) { failed++; console.log("FAILED", l.text); continue; }
    writeFileSync(file(id), r);
    const secs = Math.round(Number(execFileSync("afinfo", [file(id)], { encoding: "utf8" }).match(/estimated duration:\s*([\d.]+)/)?.[1] ?? 0) * 10) / 10;
    keep[id] = { secs, mouth: mouthEnvelope(file(id)), words: await wordTimes(r, l.text, secs) };
    save();
  }
};
await Promise.all(Array.from({ length: 8 }, work));
save();
if (!failed) for (const f of readdirSync(OUT)) if (f.endsWith(".mp3") && !keep[f.slice(0, -4)]) rmSync(`${OUT}/${f}`);
console.log(`${Object.keys(keep).length} clips, ${Math.round(Object.values(keep).reduce((n, c) => n + c.secs, 0))} seconds, ${spare} with the spare voice, ${failed} failed`);
process.exit(failed ? 1 : 0);
