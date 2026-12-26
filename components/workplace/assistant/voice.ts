import type { Speaker } from "./protocol";

// Microphone helpers for the help agent. Speech is only sent for transcription once someone is
// actually talking: a level meter in the browser cuts the stream into utterances, and silence
// is thrown away locally.

function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) if (MediaRecorder.isTypeSupported(m)) return m;
  return "";
}

const constraints: MediaStreamConstraints = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };

export const voiceSupported = () => typeof window !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";

// "Hello mentor", "hey manager", "hi, mentor": who was called, and anything said after it.
const WAKE = /\b(?:hello|hey|hi|hiya|ok|okay|yo|ya|marhaba|ahlan)\b[\s,!.]*(?:my |dear )?\b(mentor|mentors|menter|manager|managers|manger)\b[\s,.!?:]*/i;
// The same in Arabic, as the transcriber writes it: "هلا منتور", "مرحبا يا مدير", "hey منتور".
const WAKE_AR = /(?:^|\s)(?:مرحبا|مرحباً|هلا|هلو|اهلا|أهلا|هاي|يا|hello|hey|hi)[\s،,!.]*(?:يا\s*)?(?:ال)?(منتور|مينتور|منتر|مرشد|مرشدي|مانجر|مانيجر|مينيجر|منجر|مدير|مديري|mentor|manager)(?=[\s،,!.؟?:]|$)[\s،,!.؟?:]*/i;
const AR_MENTOR = /^(منتور|مينتور|منتر|مرشد|مرشدي|mentor)$/i;
export function wakeWord(text: string): { who: Speaker; rest: string } | null {
  const m = WAKE.exec(text);
  if (m && m.index <= 40) return { who: /^man/i.test(m[1]) ? "manager" : "mentor", rest: text.slice(m.index + m[0].length).trim() };
  const a = WAKE_AR.exec(text);
  if (a && a.index <= 40) return { who: AR_MENTOR.test(a[1]) ? "mentor" : "manager", rest: text.slice(a.index + a[0].length).trim() };
  return null;
}

// Hold to talk: record until stopped.
export class Recorder {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    const mime = pickMime();
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start();
  }

  stop(): Promise<Blob | null> {
    return new Promise(resolve => {
      const rec = this.rec;
      if (!rec) { resolve(null); return; }
      rec.onstop = () => {
        this.stream?.getTracks().forEach(t => t.stop());
        const blob = new Blob(this.chunks, { type: rec.mimeType || "audio/webm" });
        this.rec = null; this.stream = null;
        resolve(blob.size > 1500 ? blob : null);
      };
      rec.stop();
    });
  }
}

// Always listening (until stopped): calls onUtterance with each spoken phrase.
export class Listener {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer = 0;
  private mime = "";
  private talking = false;
  private talkStart = 0;
  private lastVoice = 0;
  private segmentStart = 0;
  private floor = 0.01;
  private paused = false;

  constructor(private onUtterance: (blob: Blob, ms: number) => void, private onLevel?: (talking: boolean) => void) {}

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.ctx = new AudioContext();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    source.connect(this.analyser);
    this.mime = pickMime();
    this.begin();
    const buf = new Float32Array(this.analyser.fftSize);
    const quiet: number[] = [];
    this.timer = window.setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const level = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (!this.talking) { quiet.push(level); if (quiet.length > 60) quiet.shift(); this.floor = [...quiet].sort((a, b) => a - b)[Math.floor(quiet.length / 2)] || 0.01; }
      if (this.paused) return;
      const loud = level > Math.max(0.015, this.floor * 3.2);
      if (loud) {
        if (!this.talking) { this.talking = true; this.talkStart = now; this.onLevel?.(true); }
        this.lastVoice = now;
      } else if (this.talking && now - this.lastVoice > 1000) {
        this.talking = false;
        this.onLevel?.(false);
        this.cut(this.lastVoice - this.talkStart > 280);
      }
      if (this.talking && now - this.segmentStart > 25_000) { this.talking = false; this.onLevel?.(false); this.cut(true); }
      else if (!this.talking && now - this.segmentStart > 3000) this.cut(false);
    }, 50);
  }

  // While the agent is talking, ignore the microphone so it does not hear itself.
  pause(on: boolean) {
    this.paused = on;
    if (on) { if (this.talking) this.onLevel?.(false); this.talking = false; this.cut(false); }
  }

  stop() {
    window.clearInterval(this.timer);
    const rec = this.rec;
    this.rec = null;
    if (rec && rec.state !== "inactive") { rec.onstop = null; rec.stop(); }
    this.stream?.getTracks().forEach(t => t.stop());
    void this.ctx?.close();
    this.stream = null; this.ctx = null; this.analyser = null;
  }

  private begin() {
    if (!this.stream) return;
    const rec = new MediaRecorder(this.stream, this.mime ? { mimeType: this.mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.start();
    this.rec = rec;
    this.chunks = chunks;
    this.segmentStart = performance.now();
  }

  private cut(keep: boolean) {
    const rec = this.rec, chunks = this.chunks;
    if (!rec) return;
    const ms = performance.now() - this.segmentStart; // the audio sent, silence before it included
    if (keep) rec.onstop = () => { const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" }); if (blob.size > 1500) this.onUtterance(blob, ms); };
    if (rec.state !== "inactive") rec.stop();
    this.begin();
  }
}
