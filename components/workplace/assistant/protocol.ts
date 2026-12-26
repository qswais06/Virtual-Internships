// The help agent's contract, shared by the browser and the server. The agent sees the screen
// as a numbered list of what is on it, plus the intern's progress, and answers with something
// to say and a few moves from a fixed set. Nothing here is specific to one case or ticket:
// each internship only supplies its routes (pages it can open) and a summary of progress.

export type Vi = "swat" | "tech";
export type Speaker = "mentor" | "manager";

export type AgentAction =
  | { do: "point"; ref: string; note: string }
  | { do: "find"; text: string; note: string }
  | { do: "go"; route: string }
  | { do: "open"; ref: string }
  | { do: "fill"; ref: string; text: string }
  | { do: "code"; file: string; from: number; to: number; note: string };

// An answer is said in steps: each step is a sentence or two and the moves that happen while it is
// spoken, so the highlight is always on the thing being talked about. say and actions are the
// whole answer flattened, for the record. continue: the agent opened a page and wants to look at
// it before finishing the request.
export type AgentStep = { say: string; actions: AgentAction[] };
export type AgentReply = { speaker: Speaker; say: string; steps: AgentStep[]; actions: AgentAction[]; continue: boolean };

export type Turn = { role: "intern" | "agent"; text: string; speaker?: Speaker };

export const MAX_ACTIONS = 6;
export const MAX_STEPS = 4;

// Buttons the agent may point at but never press for the intern: anything that sends, signs,
// merges, submits or ends something is the intern's decision.
export const RISKY = /\b(send|submit|sign|merge|delete|remove|discard|clock out|end (my |the )?day|reset|approve|request changes|lock in|withdraw|publish|pay|buy|purchase|close|resolve|open pull request|finish|confirm|start next|next day)\b/i;

// Structured output schema. Every field is present; unused ones are null.
const ACTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["do", "ref", "text", "route", "note", "file", "from", "to"],
  properties: {
    do: { type: "string", enum: ["point", "find", "go", "open", "fill", "code"] },
    ref: { type: ["string", "null"] },
    text: { type: ["string", "null"] },
    route: { type: ["string", "null"] },
    note: { type: ["string", "null"] },
    file: { type: ["string", "null"] },
    from: { type: ["integer", "null"] },
    to: { type: ["integer", "null"] },
  },
} as const;

export const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["speaker", "steps", "continue"],
  properties: {
    speaker: { type: "string", enum: ["mentor", "manager"] },
    continue: { type: "boolean" },
    steps: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["say", "actions"],
        properties: { say: { type: "string" }, actions: { type: "array", items: ACTION_SCHEMA } },
      },
    },
  },
} as const;

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const n = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 100_000 ? v : null);

type Check = { refs: Set<string>; fillable: Set<string>; route: (r: string) => boolean; file: (f: string) => boolean };

function movesIn(list: unknown, room: number, check: Check): AgentAction[] {
  const actions: AgentAction[] = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (actions.length >= room || !item || typeof item !== "object") break;
    const a = item as Record<string, unknown>;
    const ref = s(a.ref, 12), note = s(a.note, 120);
    switch (a.do) {
      case "point": if (check.refs.has(ref)) actions.push({ do: "point", ref, note }); break;
      case "open": if (check.refs.has(ref)) actions.push({ do: "open", ref }); break;
      case "fill": { const text = s(a.text, 2400); if (check.fillable.has(ref) && text) actions.push({ do: "fill", ref, text }); break; }
      case "go": { const route = s(a.route, 200); if (route && check.route(route)) actions.push({ do: "go", route }); break; }
      case "find": { const text = s(a.text, 120); if (text) actions.push({ do: "find", text, note }); break; }
      case "code": {
        const file = s(a.file, 200), from = n(a.from), to = n(a.to) ?? from;
        if (file && from && to && to >= from && check.file(file)) actions.push({ do: "code", file, from, to: Math.min(to, from + 40), note });
        break;
      }
    }
  }
  return actions;
}

// Keeps only moves that refer to things that exist: refs from the screen the agent was shown,
// routes the internship knows, and files it has. Everything else is dropped, not guessed at.
// An answer without steps (one say and its actions) is read as a single step.
export function normalizeReply(raw: unknown, check: Check): AgentReply | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const speaker: Speaker = o.speaker === "manager" ? "manager" : "mentor";
  const given = Array.isArray(o.steps) ? o.steps : [{ say: o.say, actions: o.actions }];
  const steps: AgentStep[] = [];
  let room = MAX_ACTIONS;
  for (const item of given.slice(0, MAX_STEPS)) {
    if (!item || typeof item !== "object") continue;
    const st = item as Record<string, unknown>;
    const say = s(st.say, 600);
    const actions = movesIn(st.actions, room, check);
    room -= actions.length;
    if (!say && !actions.length) continue;
    steps.push({ say, actions });
  }
  const say = steps.map(st => st.say).filter(Boolean).join(" ");
  if (!say) return null;
  const actions = steps.flatMap(st => st.actions);
  return { speaker, say, steps, actions, continue: o.continue === true && actions.some(a => a.do === "go") };
}

// Refs and fillable refs, read back from the screen text the browser sent (see snapshot.ts).
export function refsIn(screen: string) {
  const refs = new Set<string>(), fillable = new Set<string>();
  for (const m of screen.matchAll(/^\[(r\d{1,4})\] (\S+)/gm)) {
    refs.add(m[1]);
    if (m[2] === "textbox" || m[2] === "field") fillable.add(m[1]);
  }
  return { refs, fillable };
}
