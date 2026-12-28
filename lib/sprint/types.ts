// Shared by the browser and the server.
export type CaseId = "slow" | "lastpair" | "twice";
export type PartKind = "people" | "guard" | "app" | "data" | "outside";
// Paper on the whiteboard. more: why (idea) or what we do then (problem). on: the part it sticks to.
export type Sticky = { id: string; kind: "note" | "idea" | "problem" | "question"; text: string; more?: string; x: number; y: number; on?: string };
// Everything in a design is short on purpose: it is read on a drawing, not as a document.
export type Design = {
  summary: string;
  parts: { id: string; name: string; kind: PartKind; x?: number; y?: number }[]; // x and y: the middle, on a board of 960 by 640
  stickies?: Sticky[]; // when there are any, decisions, edgeCases and openQuestions are made from them
  links: { from: string; to: string; label: string }[];
  flow: string[];
  decisions: { choice: string; why: string }[];
  edgeCases: { what: string; handling: string; part?: string }[]; // part: where on the drawing it happens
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
export type Block = { id: string; k: "h" | "p" | "like" | "case" | "code"; t: string; file?: string; section?: string; from?: number; fig?: Fig }; // from: only shown once the mentor reaches this beat, when it holds the answer to a question
export type Ink = "ink" | "teal" | "red" | "green" | "amber" | "soft";
// Things the pen draws on the board, 960 by 600. x and y are the middle. t is what it says.
export type Shape = { at?: string | number; d?: number; ink?: Ink } & (
  | { k: "box" | "db" | "phone"; id: string; x: number; y: number; w: number; h: number; t?: string; s?: string; fill?: Ink }
  | { k: "person"; id: string; x: number; y: number; t?: string }
  | { k: "text"; id?: string; x: number; y: number; t: string; size?: number; left?: boolean }
  | { k: "arrow"; a: string; b: string; t?: string; bend?: number; dash?: boolean; id?: string; size?: number }
  | { k: "line"; pts: [number, number][]; dash?: boolean }
  | { k: "ring" | "cross" | "tick"; on: string }
  | { k: "dots"; id: string; x: number; y: number; cols: number; n: number; gap?: number }
  | { k: "go"; path: string[]; t?: string }
  | { k: "count"; x: number; y: number; from: number; to: number; t?: string });
// A small drawing that belongs to a piece of text on the page. h: its height, when it is not 300.
export type Fig = { t: string; h?: number; draw: Shape[] };
// What a student marked on a page, from letter a to letter z of block "on". msg: an answer of the
// mentor about it that they decided to keep there.
export type Margin = { id: string; ch: string; on: string; a: number; z: number; text: string; note: string; msg?: number };
export type Mark = { on: string; text?: string; lines?: [number, number]; at?: string | number };
export type Script = { say: string; on?: string; marks?: Mark[]; scene?: string; draw?: Shape[]; ask?: { q: string; then: string } };
// a beat as the browser gets it: every "at" is a second, and words says when each word starts
export type Beat = Omit<Script, "ask" | "marks" | "draw"> & { secs: number; clip?: string; mouth?: string; words: number[]; ask?: string; marks: (Mark & { at: number })[]; draw: (Shape & { at: number; d: number })[] };
export type Chapter = { id: string; blocks: Block[]; beats: Beat[]; guide?: Reading };
// One line in the student's notebook. help: the student asked for it to be completed. topic is from
// notebooks that were written before the student held the pen.
export type Note = { text: string; head?: boolean; help?: boolean; topic?: string };
export type Trial = { id: string; name: string; verdict: "holds" | "breaks" | "unclear"; headline: string; steps: { part: string; text: string }[]; ask: string; doc?: Design; what?: string };
export type Stroke = [number, number][];

// One thing the mentor says: the words, the recording, and when the mouth is open.
export type Line = { say: string; clip?: string; secs: number; mouth?: string };
// What the mentor draws while talking: one or two rows of boxes, for example what the student
// described and what really happens.
export type SketchRow = { title: string; boxes: string[]; arrows: string[]; mark: "wrong" | "right" | "note" | ""; note: string };
// map: a picture with several things in up to four columns, for when the student asks for a drawing.
export type SketchMap = { items: { id: string; name: string; col: number; kind: "thing" | "person" | "store"; tone: "plain" | "good" | "bad" }[]; links: { from: string; to: string; label: string; tone: "plain" | "good" | "bad" }[]; note: string };
export type Sketch = { rows: SketchRow[]; map?: SketchMap };
// One small step of writing code with the mentor. example: the same idea somewhere else, so they still think.
export type CodeStep = { title: string; say: string; example?: { code: string; note: string }; hint: string };
export type CodeLesson = (Omit<CodeStep, "say"> & { line: Line })[];
// How the mentor walks through a piece of code before the student looks for the problem in it.
export type Reading = { read: { lines: [number, number]; line: Line }[]; look: Line; q: string; compare: { old?: [number, number]; fresh?: [number, number]; line: Line }[] };

// A paper note the mentor slides over the table in the meeting. ask: a question they can use as it is.
export type Slip = { id: string; topic: string; level: number; kind: "nudge" | "deeper" | "well"; text: string; doodle: string; ask?: string; at: number };
export type Meeting = {
  about: string; dig: string[]; line: Line; // their own part
  topics: { id: string; name: string | null; doodle: string; mine: boolean; from: "you" | "mentor" | null }[]; // the six things. name is null until they know it
  more: string[]; // what they dug up on top
  slips: Slip[]; page: string[]; left: boolean; // page: what the mentor wrote down for them at the end
};
export type BranchView = { name: string; by: string; who: string; track: string | null; text: string; at: number; merged: boolean; files: { file: string; before: string; after: string }[] };
export type GitView = {
  on: string; mine: string; made: boolean; files: Record<string, string>; staged: string[]; loose: string[]; clash: string[]; merging: string | null; heads: string[]; pushed: boolean; next: { build: GitStep; merge: GitStep };
  branches: BranchView[]; main: { id: string; files: Record<string, string>; log: { id: string; name: string; text: string; at: number }[]; night: Record<string, number> | null };
};
export type GitStep = { cmd: string; why: string } | null;
export type Lane = { id: string; by: string | null; name: string }; // who has which specialisation. by null: the practice teammate

export type StudentState = {
  track: string | null; lanes: Lane[]; meeting: Meeting | null; git: GitView | null;
  me: { id: string; name: string; human: boolean };
  team: { id: string; name: string; day: number };
  mates: { id: string; name: string; online: boolean; designDone: boolean }[];
  ai: boolean; live: boolean; speaks: boolean; callLeft: number; // live: they can talk over Retell. speaks: the free voice on this machine can answer. callLeft: seconds the owner still has
  answers: Answer[];
  messages: Msg[];
  notes: string; pad: Note[]; marks: Margin[]; tests: { id: string; name: string }[];
  questionsLeft: number;
  design: Design; designDone: boolean; designWhy: string;
  mateDesigns: { id: string; name: string; doc: Design; why: string; notes: string; pad: Note[] }[];
  solution: Solution | null;
  report: Report | null;
  offer: Offer | null;
  place: { chapter: string; beat: number; t: number; board: boolean } | null;
  finds: { id: string; name: string; by: string[] }[]; mate: boolean;
};
