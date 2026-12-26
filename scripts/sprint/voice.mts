// Records the mentor's story. Only new or changed lines are recorded, old clips are removed.
// Run: npm run voice   (needs OPENAI_API_KEY; add -- --dry to list what is missing)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { mouthEnvelope } from "../narration-envelope.mjs";
import { allLines } from "../../lib/sprint/narration";
import { clipId, speak } from "../../lib/sprint/voice";

const OUT = "public/voice", LIST = "lib/sprint/voice.json";
mkdirSync(OUT, { recursive: true });
const had = JSON.parse(readFileSync(LIST, "utf8")) as Record<string, { secs: number; mouth?: string }>;
const lines = allLines(), file = (id: string) => `${OUT}/${id}.mp3`, keep: typeof had = {};
const todo = lines.filter(t => { const id = clipId(t); if (had[id] && existsSync(file(id))) { keep[id] = had[id]; return false; } return true; });
console.log(`${lines.length} lines, ${todo.length} to record`);
if (process.argv.includes("--dry")) { for (const t of todo) console.log("-", t); process.exit(); }
let failed = 0;
const work = async () => {
  for (let t = todo.shift(); t; t = todo.shift()) {
    const id = clipId(t), r = (await speak(t)) ?? (await speak(t));
    if (!r) { failed++; console.log("FAILED", t); continue; }
    writeFileSync(file(id), Buffer.from(await r.arrayBuffer()));
    const secs = Number(execFileSync("afinfo", [file(id)], { encoding: "utf8" }).match(/estimated duration:\s*([\d.]+)/)?.[1] ?? 0);
    keep[id] = { secs: Math.round(secs * 10) / 10, mouth: mouthEnvelope(file(id)) };
  }
};
await Promise.all(Array.from({ length: 6 }, work));
writeFileSync(LIST, JSON.stringify(keep, null, 1) + "\n");
if (!failed) for (const f of readdirSync(OUT)) if (f.endsWith(".mp3") && !keep[f.slice(0, -4)]) rmSync(`${OUT}/${f}`);
console.log(`${Object.keys(keep).length} clips, ${Math.round(Object.values(keep).reduce((n, c) => n + c.secs, 0))} seconds, ${failed} failed`);
process.exit(failed ? 1 : 0);
