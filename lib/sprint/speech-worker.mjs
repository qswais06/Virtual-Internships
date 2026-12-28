// The free voice, on a thread of its own. Making sound takes seconds of hard work, and on the main
// thread nobody else would get an answer in that time. speech.ts starts it and sends one text at a time.
import { parentPort, workerData } from "node:worker_threads";
import { AutoTokenizer, StyleTextToSpeech2Model, env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";

env.cacheDir = workerData.dir;
const tts = (async () => {
  const [model, tokenizer] = await Promise.all([StyleTextToSpeech2Model.from_pretrained(workerData.repo, { dtype: "q8", device: "cpu", session_options: { intraOpNumThreads: workerData.threads } }), AutoTokenizer.from_pretrained(workerData.repo)]);
  return new KokoroTTS(model, tokenizer);
})();
tts.then(() => parentPort.postMessage({ ready: true }), e => { parentPort.postMessage({ failed: String(e) }); parentPort.close(); });
parentPort.on("message", async m => {
  if (m.end) { await (await tts).model.dispose(); parentPort.postMessage({ ended: true }); parentPort.close(); return; }
  try { const { audio, sampling_rate: rate } = await (await tts).generate(m.text, { voice: m.voice, speed: m.speed ?? 1 }); parentPort.postMessage({ id: m.id, audio, rate }, [audio.buffer]); }
  catch (e) { parentPort.postMessage({ id: m.id, error: String(e) }); }
});
