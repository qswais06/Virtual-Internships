// The free voice on this machine. Fetches the open Kokoro model once (92 MB, from huggingface.co),
// then records every written line that has no recording yet. npm run voice replaces those later.
// Run: npm run voice:local   (needs a Mac for the recordings)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { mouthEnvelope } from "../narration-envelope.mjs";
import { allLines } from "../../lib/sprint/narration";
import { rest, speak, wake } from "../../lib/sprint/speech";
import { clipId, evenly, type Clip } from "../../lib/sprint/voice";

await wake(); console.log("The free voice is ready.");
const LIST = "lib/sprint/voice.json", OUT = "public/voice", keep = JSON.parse(readFileSync(LIST, "utf8")) as Record<string, Clip & { local?: boolean }>, tmp = mkdtempSync(path.join(tmpdir(), "voice-"));
mkdirSync(OUT, { recursive: true });
const todo = (process.platform === "darwin" ? allLines() : []).filter(l => !keep[clipId(l)] || !existsSync(`${OUT}/${clipId(l)}.m4a`)); console.log(`${todo.length} lines to record`);
for (const l of todo) {
  const id = clipId(l), w = `${tmp}/${id}.wav`, b = await speak(l, "mentor"), secs = Math.round(((b.length - 44) / 48000) * 100) / 100; writeFileSync(w, b);
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", "-q", "127", w, `${OUT}/${id}.m4a`]);
  keep[id] = { secs, mouth: mouthEnvelope(w), words: evenly(l, secs), local: true }; writeFileSync(LIST, JSON.stringify(keep) + "\n");
}
rmSync(tmp, { recursive: true }); console.log(`${Object.keys(keep).length} of ${allLines().length} lines have a recording`); await rest();
