// Shared by the browser and the server.
export type CaseId = "slow" | "lastpair" | "twice";
export type PartKind = "people" | "guard" | "app" | "data" | "outside";
export type Design = {
  summary: string;
  parts: { id: string; name: string; kind: PartKind }[];
  links: { from: string; to: string; label: string }[];
  flow: string[];
  decisions: { choice: string; why: string }[];
  edgeCases: { what: string; handling: string }[];
  openQuestions: string[];
};
export const EMPTY_DESIGN: Design = { summary: "", parts: [], links: [], flow: [], decisions: [], edgeCases: [], openQuestions: [] };

export type PromptKind = "edge_case" | "architecture" | "question" | "delegate";
export type Msg = {
  id: number; personId: string | null; thread: "mentor" | "client" | "builder" | "team";
  role: "student" | "mentor" | "client" | "builder" | "scribe" | "human"; author: string; text: string;
  replyTo: number | null; meta: Record<string, unknown>; at: number;
};
export type Answer = { step: string; attempt: number; data: Record<string, unknown>; level: number | null; note: string; seconds: number; at: number };
export type Report = {
  headline: string;
  strengths: { title: string; evidence: string }[];
  improve: { title: string; evidence: string }[];
  missed: string[];
  next: string[];
  source: "ai" | "basic";
};
export type LabConfig = { perAccount: number; perAddress: number; shared: boolean };
export type Offer = { title: string; what: string; contact: string };
export type Solution = { doc: Design; version: number; approvals: string[]; sentAt: number | null; clientReply: string | null };
export type Idea = { id: string; title: string; status: "proposed" | "adopted" | "dropped"; steps: { person: string; message: number; did: "raised" | "built_on" | "challenged" }[] };

// One drawing in the mentor's story, on a 640 by 400 board. "at" is the second it appears.
export type Tone = "plain" | "teal" | "good" | "warn" | "bad" | "ghost" | "text";
export type FrameNode = { id: string; x: number; y: number; w: number; h: number; t: string; s?: string; icon?: string; tone?: Tone; at?: number };
export type FrameWire = { a: string; b: string; t?: string; tone?: Tone; run?: boolean; both?: boolean; cut?: boolean; bend?: number; at?: number };
export type Frame = {
  nodes: FrameNode[]; wires?: FrameWire[];
  dots?: { id: string; x: number; y: number; cols: number; n: number; tone: Tone; at?: number }[];
  tally?: { x: number; y: number; from?: number; to: number; t: string; tone?: Tone; at?: number };
};
// One thing the mentor says: the words, the recording, and when the mouth is open.
export type Line = { say: string; clip?: string; secs: number; mouth?: string; frame?: Frame };
export type Told = { before: Line[]; after: Line[] };
export type Sketch = { boxes: string[]; arrows: string[] };

export type StudentState = {
  me: { id: string; name: string; human: boolean };
  team: { id: string; name: string; day: number };
  mates: { id: string; name: string; online: boolean; designDone: boolean }[];
  ai: boolean;
  answers: Answer[];
  messages: Msg[];
  notes: string;
  questionsLeft: number;
  design: Design; designDone: boolean; designWhy: string;
  mateDesigns: { id: string; name: string; doc: Design; why: string; notes: string }[];
  solution: Solution | null;
  report: Report | null;
  offer: Offer | null;
};
