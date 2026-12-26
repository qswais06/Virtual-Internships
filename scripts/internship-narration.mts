// Generates narration for the SWAT internship preview with OpenAI text to speech.
//   npx tsx scripts/internship-narration.mts            generate anything new or changed
//   npx tsx scripts/internship-narration.mts --only=k01,w03
//   npx tsx scripts/internship-narration.mts --dry      list what would be generated
// Writes public/workplace/internship/audio/<id>.mp3 and manifest.json (durations for syncing,
// and a mouth envelope per clip so the character's mouth follows the voice).
// Reads OPENAI_API_KEY from the environment or .env.local. Never prints the key.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mouthEnvelope } from "./narration-envelope.mjs";
import { FILMS } from "../components/workplace/internship/director/script";
import { DAYS } from "../components/workplace/internship/content/program";
import { BRIEF_CARDS } from "../components/workplace/internship/content/brief-cards";

const OUT = path.resolve("public/workplace/internship/audio");
const MODEL = "gpt-4o-mini-tts";
const VOICE = { manager: process.env.MANAGER_VOICE || "cedar", mentor: process.env.MENTOR_VOICE || "ash" } as const;
const NAMES = "Pronounce names naturally: Balesh as ba LESH, ka'ak as KAH ak, manaeesh as ma NA eesh, Jabal Al Hussein, Weibdeh as WEIB deh, Zarqa, Suhail as su HAIL, Salma as SAL ma, Qais as KAYS, the head baker as ee MAD, the morning seller as HOO da, a regular.";
const INSTRUCTIONS = {
  manager: `Voice: a warm, confident program lead at a young Amman startup, welcoming a new intern on their first morning. Tone: encouraging, clear and human, never salesy or announcer like. Pacing: natural and unhurried, with short pauses between sentences. ${NAMES}`,
  mentor: `Voice: a friendly senior analyst in his late twenties, thinking out loud while he works through a business case with a new intern. Tone: relaxed, curious and encouraging, a little playful. Pacing: conversational, with small natural pauses when he looks at numbers. ${NAMES}`,
} as const;

function apiKey(): string {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const line = env.split("\n").find(l => l.startsWith("OPENAI_API_KEY="));
  const key = line?.slice("OPENAI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("OPENAI_API_KEY is not set (environment or .env.local).");
  return key;
}

type Job = { id: string; voice: keyof typeof VOICE; text: string };
const jobs: Job[] = [
  ...Object.values(FILMS).flat().map(b => ({ id: b.id, voice: b.voice, text: b.text })),
  ...DAYS.map(d => ({ id: `brief-day${d.day}`, voice: "manager" as const, text: d.brief.join(" ") })),
  ...BRIEF_CARDS.map(c => ({ id: `card-${c.id}`, voice: "manager" as const, text: c.voice })),
];

const args = process.argv.slice(2);
const only = args.find(a => a.startsWith("--only="))?.slice(7).split(",");
const dry = args.includes("--dry");
mkdirSync(OUT, { recursive: true });
const manifestPath = path.join(OUT, "manifest.json");
const manifest: Record<string, { duration: number; hash: string; voice: string; mouth?: string }> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};

const hashOf = (j: Job) => createHash("sha1").update([MODEL, VOICE[j.voice], INSTRUCTIONS[j.voice], j.text].join("|")).digest("hex").slice(0, 12);
const todo = jobs.filter(j => (only ? only.includes(j.id) : true) && (only || manifest[j.id]?.hash !== hashOf(j) || !existsSync(path.join(OUT, `${j.id}.mp3`))));

function duration(file: string): number {
  try {
    const out = execFileSync("afinfo", [file], { encoding: "utf8" });
    const m = out.match(/estimated duration:\s*([\d.]+)/);
    if (m) return Number(m[1]);
  } catch { /* afinfo is macOS only */ }
  return 0;
}

async function speak(job: Job, key: string) {
  const body = { model: MODEL, voice: VOICE[job.voice], input: job.text, instructions: INSTRUCTIONS[job.voice], response_format: "mp3" };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) {
      const file = path.join(OUT, `${job.id}.mp3`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      manifest[job.id] = { duration: duration(file), hash: hashOf(job), voice: VOICE[job.voice], mouth: mouthEnvelope(file) };
      console.log(`ok   ${job.id.padEnd(12)} ${manifest[job.id].duration.toFixed(1)}s  ${VOICE[job.voice]}`);
      return;
    }
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 2000 * attempt)); continue; }
    throw new Error(`${job.id}: HTTP ${res.status} ${detail}`);
  }
  throw new Error(`${job.id}: gave up after retries`);
}

if (dry) {
  console.log(`${todo.length} of ${jobs.length} clips to generate:`);
  for (const j of todo) console.log(`  ${j.id} (${j.voice}, ${j.text.length} chars)`);
} else {
  if (todo.length) {
    const key = apiKey();
    const queue = [...todo];
    const workers = Array.from({ length: 4 }, async () => { while (queue.length) await speak(queue.shift()!, key); });
    await Promise.all(workers);
  }
  // Clips made before envelopes existed get one without being regenerated.
  for (const j of jobs) {
    const file = path.join(OUT, `${j.id}.mp3`);
    if (manifest[j.id] && !manifest[j.id].mouth && existsSync(file)) manifest[j.id].mouth = mouthEnvelope(file);
  }
  writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
  console.log(`Done. ${todo.length} generated, manifest has ${Object.keys(manifest).length} clips.`);
}
