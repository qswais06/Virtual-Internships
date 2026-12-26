// Generates narration for the company tour: the internship as a company sees it (the COMPANY
// film in components/workplace/tech/director/script.ts) and the console guide
// (components/workplace/console/guide), with OpenAI text to speech in one voice.
//   npx tsx scripts/vi-console-guide-narration.mts            generate anything new or changed
//   npx tsx scripts/vi-console-guide-narration.mts --only=c01,c04
//   npx tsx scripts/vi-console-guide-narration.mts --dry      list what would be generated
// Writes public/workplace/console/audio/<id>.mp3 and manifest.json (durations, and a mouth
// envelope per clip so the character's mouth follows the voice).
// Reads OPENAI_API_KEY from the environment or .env.local. Never prints the key.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mouthEnvelope } from "./narration-envelope.mjs";
import { GUIDE } from "../components/workplace/console/guide/script";
import { COMPANY } from "../components/workplace/tech/director/script";

const BEATS = [...COMPANY, ...GUIDE];

const OUT = path.resolve("public/workplace/console/audio");
const MODEL = "gpt-4o-mini-tts";
const VOICE = process.env.GUIDE_VOICE || "cedar";
const INSTRUCTIONS = "Voice: a warm, confident engineering lead at a young Amman startup, giving a company partner a friendly tour of the dashboard their team will use, sitting beside them. Tone: encouraging, clear and human, smiling a little; never salesy or announcer like. Pacing: natural and unhurried, with short pauses between sentences and after a colon. Pronounce Balesh as ba LESH.";

function apiKey(): string {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const line = env.split("\n").find(l => l.startsWith("OPENAI_API_KEY="));
  const key = line?.slice("OPENAI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("OPENAI_API_KEY is not set (environment or .env.local).");
  return key;
}

const args = process.argv.slice(2);
const only = args.find(a => a.startsWith("--only="))?.slice(7).split(",");
const dry = args.includes("--dry");
mkdirSync(OUT, { recursive: true });
const manifestPath = path.join(OUT, "manifest.json");
const manifest: Record<string, { duration: number; hash: string; voice: string; mouth?: string }> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};

const hashOf = (text: string) => createHash("sha1").update([MODEL, VOICE, INSTRUCTIONS, text].join("|")).digest("hex").slice(0, 12);
const todo = BEATS.filter(b => (only ? only.includes(b.id) : manifest[b.id]?.hash !== hashOf(b.text) || !existsSync(path.join(OUT, `${b.id}.mp3`))));

function duration(file: string): number {
  try {
    const m = execFileSync("afinfo", [file], { encoding: "utf8" }).match(/estimated duration:\s*([\d.]+)/);
    if (m) return Number(m[1]);
  } catch { /* afinfo is macOS only */ }
  return 0;
}

async function speak(id: string, text: string, key: string) {
  const body = { model: MODEL, voice: VOICE, input: text, instructions: INSTRUCTIONS, response_format: "mp3" };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) {
      const file = path.join(OUT, `${id}.mp3`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      manifest[id] = { duration: duration(file), hash: hashOf(text), voice: VOICE, mouth: mouthEnvelope(file) };
      console.log(`ok   ${id}  ${manifest[id].duration.toFixed(1)}s`);
      return;
    }
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 2000 * attempt)); continue; }
    throw new Error(`${id}: HTTP ${res.status} ${detail}`);
  }
  throw new Error(`${id}: gave up after retries`);
}

if (dry) {
  console.log(`${todo.length} of ${BEATS.length} clips to generate:`);
  for (const b of todo) console.log(`  ${b.id} (${b.text.length} chars)`);
} else {
  if (todo.length) {
    const key = apiKey();
    const queue = [...todo];
    await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const b = queue.shift()!; await speak(b.id, b.text, key); } }));
  }
  // Keep only clips the scripts still use.
  const ids = new Set(BEATS.map(b => b.id));
  writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(Object.entries(manifest).filter(([id]) => ids.has(id)).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
  console.log(`Done. ${todo.length} generated, manifest has ${Object.keys(manifest).length} clips.`);
}
