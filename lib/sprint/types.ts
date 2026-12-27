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
  role: "student" | "mentor" | "client" | "builder" | "scribe" | "human" | "test" | "mate"; author: string; text: string;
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

// ── The Day 1 lesson. A chapter is a page to read (blocks) and what the mentor says about it (beats).
export type Block = { id: string; k: "h" | "p" | "like" | "case" | "code"; t: string; file?: string; section?: string };
export type Ink = "ink" | "teal" | "red" | "green" | "amber" | "soft";
// Things the pen draws on the board, 960 by 600. x and y are the middle. t is what it says.
export type Shape = { at?: string | number; d?: number; ink?: Ink } & (
  | { k: "box" | "db" | "phone"; id: string; x: number; y: number; w: number; h: number; t?: string; s?: string; fill?: Ink }
  | { k: "person"; id: string; x: number; y: number; t?: string }
  | { k: "text"; id?: string; x: number; y: number; t: string; size?: number; left?: boolean }
  | { k: "arrow"; a: string; b: string; t?: string; bend?: number; dash?: boolean; id?: string }
  | { k: "line"; pts: [number, number][]; dash?: boolean }
  | { k: "ring" | "cross" | "tick"; on: string }
  | { k: "dots"; id: string; x: number; y: number; cols: number; n: number; gap?: number }
  | { k: "go"; path: string[]; t?: string }
  | { k: "count"; x: number; y: number; from: number; to: number; t?: string });
export type Mark = { on: string; text?: string; lines?: [number, number]; at?: string | number };
export type Script = { say: string; on?: string; marks?: Mark[]; scene?: string; draw?: Shape[]; ask?: { q: string; then: string } };
// a beat as the browser gets it: every "at" is a second, and words says when each word starts
export type Beat = Omit<Script, "ask" | "marks" | "draw"> & { secs: number; clip?: string; mouth?: string; words: number[]; ask?: string; marks: (Mark & { at: number })[]; draw: (Shape & { at: number; d: number })[] };
export type Chapter = { id: string; blocks: Block[]; beats: Beat[] };
export type Note = { topic: string; text: string; q: number };
export type Trial = { id: string; name: string; verdict: "holds" | "breaks" | "unclear"; headline: string; steps: { part: string; text: string }[]; ask: string; doc?: Design; what?: string };
export type Stroke = [number, number][];

// One thing the mentor says: the words, the recording, and when the mouth is open.
export type Line = { say: string; clip?: string; secs: number; mouth?: string };
export type Sketch = { boxes: string[]; arrows: string[] };

export type StudentState = {
  me: { id: string; name: string; human: boolean };
  team: { id: string; name: string; day: number };
  mates: { id: string; name: string; online: boolean; designDone: boolean }[];
  ai: boolean;
  answers: Answer[];
  messages: Msg[];
  notes: string; pad: Note[]; tests: { id: string; name: string }[];
  questionsLeft: number;
  design: Design; designDone: boolean; designWhy: string;
  mateDesigns: { id: string; name: string; doc: Design; why: string; notes: string; pad: Note[] }[];
  solution: Solution | null;
  report: Report | null;
  offer: Offer | null;
  place: { chapter: string; beat: number; t: number; board: boolean } | null;
  draftParts: number; // how far the quiet first draft has come
  finds: { id: string; name: string; by: string[] }[]; mate: boolean;
};
