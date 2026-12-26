import type { WorkKind } from "./types";

// A task generated from a company's brief: the problem as the intern receives it, what done
// looks like, hints that open one at a time, guiding steps, and starter files that change the
// intern's codebase. The same object renders in the console preview and in the intern's
// workspace, so what the company approves is exactly what the intern sees.

export type TaskStep = { title: string; how: string };
export type TaskFile = { path: string; action: "create" | "edit"; why: string; content: string };
export type TaskSpec = {
  title: string;
  kind: WorkKind;
  summary: string;
  story: string;
  context: string;
  acceptance: string[];
  hints: string[];
  steps: TaskStep[];
  files: TaskFile[];
  skills: string[];
  minutes: number;
  difficulty: "starter" | "standard" | "stretch";
};

export type TaskQuestion = { id: string; question: string; why: string };
export type TaskAnswer = { id: string; question: string; answer: "yes" | "no" | ""; detail: string };

// One round of the conversation with the company, kept for tuning the generator.
export type TaskDraftLog = {
  brief: string;
  kind: WorkKind;
  questions: TaskQuestion[];
  answers: TaskAnswer[];
  rounds: { feedback: string; spec: TaskSpec }[];
  decision: "approved" | "discarded";
  at: number;
};

const KINDS: WorkKind[] = ["bug", "feature", "review", "incident", "document", "task"];
const str = { type: "string" } as const;

export const QUESTIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "question", "why"],
        properties: { id: str, question: str, why: str },
      },
    },
  },
} as const;

export const SPEC_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "kind", "summary", "story", "context", "acceptance", "hints", "steps", "files", "skills", "minutes", "difficulty"],
  properties: {
    title: str,
    kind: { type: "string", enum: KINDS },
    summary: str,
    story: str,
    context: str,
    acceptance: { type: "array", items: str },
    hints: { type: "array", items: str },
    steps: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "how"], properties: { title: str, how: str } } },
    files: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["path", "action", "why", "content"],
        properties: { path: str, action: { type: "string", enum: ["create", "edit"] }, why: str, content: str },
      },
    },
    skills: { type: "array", items: { type: "string", enum: ["framing", "evidence", "ai", "quality", "communication", "feedback", "ownership"] } },
    minutes: { type: "integer" },
    difficulty: { type: "string", enum: ["starter", "standard", "stretch"] },
  },
} as const;

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const text = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max) : "");

// Shapes anything that claims to be a spec into a safe one (it travels through the browser).
export function cleanSpec(v: unknown): TaskSpec | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  const title = text(s.title, 160).trim();
  if (title.length < 3) return null;
  return {
    title,
    kind: KINDS.includes(s.kind as WorkKind) ? (s.kind as WorkKind) : "task",
    summary: text(s.summary, 300),
    story: text(s.story),
    context: text(s.context),
    acceptance: arr<unknown>(s.acceptance).map(x => text(x, 400)).filter(Boolean).slice(0, 12),
    hints: arr<unknown>(s.hints).map(x => text(x, 600)).filter(Boolean).slice(0, 6),
    steps: arr<Record<string, unknown>>(s.steps).map(x => ({ title: text(x?.title, 160), how: text(x?.how, 1200) })).filter(x => x.title).slice(0, 10),
    files: arr<Record<string, unknown>>(s.files)
      .map(x => ({ path: text(x?.path, 200).replace(/^\/+/, ""), action: x?.action === "edit" ? "edit" as const : "create" as const, why: text(x?.why, 400), content: text(x?.content, 40_000) }))
      .filter(x => /^[\w./-]+$/.test(x.path) && !x.path.includes("..") && x.content)
      .slice(0, 6),
    skills: arr<unknown>(s.skills).filter((x): x is string => typeof x === "string").slice(0, 7),
    minutes: Math.max(10, Math.min(600, Number(s.minutes) || 60)),
    difficulty: s.difficulty === "starter" || s.difficulty === "stretch" ? s.difficulty : "standard",
  };
}
