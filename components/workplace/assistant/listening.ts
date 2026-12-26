// When "Hello mentor" listening should end on its own, so a forgotten microphone costs next to
// nothing and stops hearing the room. Waiting for the wake phrase is cheap (silence never leaves
// the browser), but an open conversation sends every sentence to the agent, so it gets the
// tighter limits.

export const LIMITS = {
  quietEndMs: 45_000, // an open conversation with nothing said for this long goes back to waiting
  maxTalkMs: 10 * 60_000, // and no conversation stays open longer than this
  maxTalkQuestions: 12, // or for more questions than this
  idleStopMs: 10 * 60_000, // no "Hello mentor" for this long: the microphone turns off
  noiseBudgetMs: 3 * 60_000, // this much speech not meant for them: too noisy, microphone off
};
export type Limits = typeof LIMITS;

export type ListenClock = {
  mode: "off" | "waiting" | "talking";
  now: number;
  hidden: boolean; // the intern has left the page
  busy: boolean; // the agent is answering or speaking
  listeningSince: number;
  lastWakeAt: number;
  talkStartedAt: number;
  lastActivityAt: number; // last question, or the end of the last answer
  questionsThisTalk: number;
  noiseMs: number; // speech heard while waiting that was not addressed to them
};

export type EndWhy = "quiet" | "long";
export type StopWhy = "idle" | "noise" | "hidden";
export type ListenStep = { kind: "none" } | { kind: "endTalk"; why: EndWhy } | { kind: "stop"; why: StopWhy };

const NONE: ListenStep = { kind: "none" };

export function nextStep(c: ListenClock, l: Limits = LIMITS): ListenStep {
  if (c.mode === "off") return NONE;
  if (c.hidden) return { kind: "stop", why: "hidden" };
  if (c.mode === "talking") {
    if (c.busy) return NONE; // never cut off an answer
    if (c.questionsThisTalk >= l.maxTalkQuestions || c.now - c.talkStartedAt >= l.maxTalkMs) return { kind: "endTalk", why: "long" };
    if (c.now - c.lastActivityAt >= l.quietEndMs) return { kind: "endTalk", why: "quiet" };
    return NONE;
  }
  if (c.noiseMs >= l.noiseBudgetMs) return { kind: "stop", why: "noise" };
  if (c.now - Math.max(c.listeningSince, c.lastWakeAt) >= l.idleStopMs) return { kind: "stop", why: "idle" };
  return NONE;
}

export const NOTICE: Record<EndWhy | StopWhy, string> = {
  quiet: "Conversation ended after 45 quiet seconds. Say “Hello mentor” to start again.",
  long: "That conversation reached its limit, so it ended. Say “Hello mentor” to keep going.",
  idle: "Listening turned off after 10 minutes without “Hello mentor”. Press the ear to turn it on again.",
  noise: "Listening turned off because it is noisy around you. Use Hold to talk instead.",
  hidden: "Listening turned off when you left the page.",
};

// What the transcriber hears in background noise, or a word too short to be a question. The
// Arabic ones include the lines speech models are known to invent over silence ("subscribe to the
// channel", a subtitle credit).
const FILLER = /^(thank you|thanks|thank you so much|thanks for watching|you|bye|bye bye|okay|ok|yes|no|yeah|hmm|mm|uh|um|ah|oh|hello|hi|شكرا|شكرا جزيلا|شكرا للمشاهدة|اشتركوا في القناة|ترجمة نانسي قنقر|يعطيك العافية|مع السلامة|السلام عليكم|تمام|طيب|اوكي)$/;
export function isNoise(text: string): boolean {
  const t = text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim();
  return !t || FILLER.test(t) || t.split(" ").length < 2;
}

// How long to wait after a phrase before treating the turn as finished. People pause to think in
// the middle of a sentence, so a phrase that sounds unfinished gets much longer, and any new speech
// cancels the wait altogether (see Assistant.tsx). A question mark, English or Arabic, means the
// question is complete unless it ends on a word no sentence ends with ("and", "the", "و", "لأن").
const HANGING = /\b(and|but|or|because|cause|um|uh|erm|the|a|an|if|my|your)$/i;
const HANGING_AR = /(?:^|\s)(و|او|أو|بس|لكن|ولكن|بعدين|ثم|يعني|انه|إنه|انو|إنو|عشان|علشان|لأن|لان|اذا|إذا|لو|اللي|الذي|التي)$/;
export const GRACE = { question: 400, sentence: 1600, unfinished: 3200 };
export function graceFor(text: string): number {
  const t = text.trim();
  if (!t || /([,;:،؛]|\.\.\.|…)$/.test(t)) return GRACE.unfinished;
  const bare = t.replace(/[.!?؟۔]+$/, "").trim();
  if (HANGING.test(bare) || HANGING_AR.test(bare)) return GRACE.unfinished;
  if (/[?؟]$/.test(t)) return GRACE.question;
  if (/[.!۔]$/.test(t)) return GRACE.sentence;
  return GRACE.unfinished; // no punctuation: the transcriber could not tell that it ended
}
