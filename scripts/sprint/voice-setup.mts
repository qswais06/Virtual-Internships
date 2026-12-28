// Makes the two voice agents this project uses on Retell, once, and writes their ids to .env.local.
// They only belong to this project: nothing else in the account is read or changed.
// Run: npm run voice:setup   (needs RETELL_API_KEY in .env.local)
import { appendFileSync, readFileSync } from "node:fs";

const key = process.env.RETELL_API_KEY; if (!key) { console.error("Set RETELL_API_KEY in .env.local first."); process.exit(1); }
const post = async (path: string, body: object) => { const r = await fetch(`https://api.retellai.com/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`); return r.json() as Promise<Record<string, string>>; };
const make = async (name: string, llm: object, agent: object) => { const l = await post("create-retell-llm", { general_tools: [], ...llm }); return (await post("create-agent", { agent_name: name, response_engine: { type: "retell-llm", llm_id: l.llm_id }, voice_id: "11labs-Nico", language: "en-US", reminder_max_count: 0, ...agent })).agent_id; };
const have = readFileSync(".env.local", "utf8"), add = (k: string, v: string) => appendFileSync(".env.local", `\n${k}=${v}`);

// Live conversations. What the voice knows and how it opens come with every call, and the audio
// and the words are not kept there.
if (!/^RETELL_AGENT_ID=.+/m.test(have)) add("RETELL_AGENT_ID", await make("Launch night, live conversations",
  { model: "claude-5.6-sonnet", model_temperature: 0.4, start_speaker: "user", begin_message: "", general_prompt: "{{brief}}" },
  { data_storage_setting: "basic_attributes_only", interruption_sensitivity: 0.8, responsiveness: 0.7, enable_backchannel: false, end_call_after_silence_ms: 240_000, max_call_duration_ms: 900_000, denoising_mode: "noise-cancellation" }));
// The recorder reads the written lines for npm run voice. Its recordings are fetched and cut here.
if (!/^RETELL_RECORDER_ID=.+/m.test(have)) add("RETELL_RECORDER_ID", await make("Launch night, lesson recorder",
  { model: "gpt-4.1-mini", start_speaker: "agent", begin_message: "{{script}}", general_prompt: "You read a prepared text aloud. After it, say nothing." },
  { data_storage_setting: "everything", interruption_sensitivity: 0, end_call_after_silence_ms: 10_000, max_call_duration_ms: 900_000 }));
console.log("The voice agents are ready.");
