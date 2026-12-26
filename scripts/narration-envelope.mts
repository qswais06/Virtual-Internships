// Mouth envelope for a narration clip: one character per 40 ms, "1" while the voice is sounding.
// The walkthrough players use it so the illustrated character's mouth follows the real audio
// (see mouthAt in components/workplace/Character.tsx). Decodes with afconvert (macOS).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const RATE = 16000;
const FPS = 25; // keep in step with MOUTH_FPS in Character.tsx
const HOLD = 2; // frames: no open or closed run shorter than this, so the mouth never flickers
const MAX_OPEN = 6; // frames: the longest the mouth stays open without a close

export function mouthEnvelope(mp3: string): string | undefined {
  const dir = mkdtempSync(path.join(tmpdir(), "mouth-"));
  try {
    const wav = path.join(dir, "clip.wav");
    execFileSync("afconvert", ["-f", "WAVE", "-d", `LEI16@${RATE}`, "-c", "1", mp3, wav], { stdio: "ignore" });
    const buf = readFileSync(wav);
    let at = 12, data: Buffer | null = null;
    while (at + 8 <= buf.length) {
      const id = buf.toString("ascii", at, at + 4), size = buf.readUInt32LE(at + 4);
      if (id === "data") { data = buf.subarray(at + 8, Math.min(buf.length, at + 8 + size)); break; }
      at += 8 + size + (size % 2);
    }
    if (!data) return undefined;
    const per = RATE / FPS;
    const frames = Math.floor(data.length / 2 / per);
    const rms: number[] = [];
    for (let f = 0; f < frames; f++) {
      let sum = 0;
      for (let i = 0; i < per; i++) { const s = data.readInt16LE((f * per + i) * 2) / 32768; sum += s * s; }
      rms.push(Math.sqrt(sum / per));
    }
    const loud = [...rms].sort((a, b) => a - b)[Math.floor(frames * 0.95)] || 0;
    if (!loud) return "0".repeat(frames);
    // Open on syllables, not whole words: inside speech, the mouth opens where the level rises
    // above its own neighbourhood (about a quarter second), and closes between those peaks.
    const smooth = rms.map((_, i) => (rms[Math.max(0, i - 1)] + rms[i] + rms[Math.min(frames - 1, i + 1)]) / 3);
    const open = smooth.map((v, i) => {
      if (v < loud * 0.18) return false;
      let sum = 0, n = 0;
      for (let k = Math.max(0, i - 3); k <= Math.min(frames - 1, i + 3); k++) { sum += smooth[k]; n++; }
      return v >= (sum / n) * 0.92;
    });
    // Drop runs shorter than HOLD frames, open or closed, by joining them to the run before.
    for (let i = 1; i < open.length; i++) {
      let j = i;
      while (j < open.length && open[j] === open[i]) j++;
      if (j - i < HOLD && j < open.length) for (let k = i; k < j; k++) open[k] = open[i - 1];
      i = j - 1;
    }
    // A held vowel still moves: close briefly after MAX_OPEN frames.
    for (let i = 0, run = 0; i < open.length; i++) {
      run = open[i] ? run + 1 : 0;
      if (run > MAX_OPEN) { open[i] = false; if (i + 1 < open.length) open[i + 1] = false; run = 0; i++; }
    }
    return open.map(o => (o ? "1" : "0")).join("");
  } catch {
    return undefined;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
