import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { RISKY, normalizeReply, refsIn } from "@/components/workplace/assistant/protocol";
import { wakeWord } from "@/components/workplace/assistant/voice";
import { GRACE, LIMITS, graceFor, isNoise, nextStep, type ListenClock } from "@/components/workplace/assistant/listening";
import { parseSwatRoute } from "@/components/workplace/internship/assistant-routes";
import { parseTechRoute } from "@/components/workplace/tech/assistant-routes";

// The always available help agent: what wakes it, which pages it may open, and that its moves
// only ever refer to things that really exist. The model is mocked.

describe("wake phrase", () => {
  it("answers to the role, not to a name", () => {
    expect(wakeWord("Hello mentor")).toEqual({ who: "mentor", rest: "" });
    expect(wakeWord("hey, manager! can I skip the phone bug today?")).toEqual({ who: "manager", rest: "can I skip the phone bug today?" });
    expect(wakeWord("Hi mentor, where is the Run tests button?")?.rest).toBe("where is the Run tests button?");
    expect(wakeWord("um okay so hello mentor what next")?.who).toBe("mentor");
    expect(wakeWord("I told my manager about it")).toBeNull();
    expect(wakeWord("هلا منتور، وين ملف الحالة؟")).toEqual({ who: "mentor", rest: "وين ملف الحالة؟" });
    expect(wakeWord("مرحبا يا مدير")).toEqual({ who: "manager", rest: "" });
    expect(wakeWord("hey منتور شو أعمل هلأ")?.who).toBe("mentor");
    expect(wakeWord("حكيت مع المدير امبارح")).toBeNull();
    expect(wakeWord("hello there")).toBeNull();
  });
});

describe("listening shuts itself off", () => {
  const base: ListenClock = { mode: "waiting", now: 1_000_000, hidden: false, busy: false, listeningSince: 1_000_000, lastWakeAt: 0, talkStartedAt: 0, lastActivityAt: 0, questionsThisTalk: 0, noiseMs: 0 };
  const at = (ms: number, more: Partial<ListenClock> = {}) => nextStep({ ...base, ...more, now: base.now + ms });

  it("turns the microphone off after ten minutes without the wake phrase", () => {
    expect(at(LIMITS.idleStopMs - 1000)).toEqual({ kind: "none" });
    expect(at(LIMITS.idleStopMs)).toEqual({ kind: "stop", why: "idle" });
    // Saying "Hello mentor" (or pressing End) restarts the ten minutes.
    expect(at(LIMITS.idleStopMs, { lastWakeAt: base.now + 60_000 })).toEqual({ kind: "none" });
  });

  it("turns off at once when the intern leaves the page, and in a noisy room", () => {
    expect(at(1000, { hidden: true })).toEqual({ kind: "stop", why: "hidden" });
    expect(at(1000, { mode: "talking", hidden: true, busy: true })).toEqual({ kind: "stop", why: "hidden" });
    expect(at(1000, { noiseMs: LIMITS.noiseBudgetMs })).toEqual({ kind: "stop", why: "noise" });
  });

  it("ends an open conversation after 45 quiet seconds, ten minutes or twelve questions, but never mid answer", () => {
    const talk = { mode: "talking" as const, talkStartedAt: base.now, lastActivityAt: base.now };
    expect(at(LIMITS.quietEndMs - 1000, talk)).toEqual({ kind: "none" });
    expect(at(LIMITS.quietEndMs, talk)).toEqual({ kind: "endTalk", why: "quiet" });
    expect(at(LIMITS.quietEndMs, { ...talk, busy: true })).toEqual({ kind: "none" });
    expect(at(LIMITS.maxTalkMs, { ...talk, lastActivityAt: base.now + LIMITS.maxTalkMs - 5000 })).toEqual({ kind: "endTalk", why: "long" });
    expect(at(5000, { ...talk, questionsThisTalk: LIMITS.maxTalkQuestions })).toEqual({ kind: "endTalk", why: "long" });
    expect(at(LIMITS.idleStopMs * 3, { mode: "off" })).toEqual({ kind: "none" });
  });

  it("does not send background filler to the agent as a question", () => {
    for (const t of ["Thank you.", "okay", "Thanks for watching!", "Bye bye", "um", "yes"]) expect(isNoise(t)).toBe(true);
    for (const t of ["Where do I go next?", "What does line 7 do?", "Fill in my update"]) expect(isNoise(t)).toBe(false);
    for (const t of ["اشتركوا في القناة", "شكرا جزيلا", "تمام"]) expect(isNoise(t)).toBe(true);
    expect(isNoise("من وين بشوف دراسة الحالة؟")).toBe(false);
  });

  it("sends a finished question quickly in English and Arabic, and waits when a sentence hangs", () => {
    for (const t of ["Where do I watch the case study from?", "Can you explain this?", "من وين بشوف دراسة الحالة؟", "شو بعمل هلأ؟"]) expect(graceFor(t)).toBe(GRACE.question);
    for (const t of ["I opened the file and", "I opened the file and.", "فتحت الملف و", "ما فهمت لأن؟", "So the thing is,", "يعني الفكرة،", "I was thinking"]) expect(graceFor(t)).toBe(GRACE.unfinished);
    expect(graceFor("Fill in my update.")).toBe(GRACE.sentence);
  });
});

describe("routes", () => {
  it("opens real SWAT pages only", () => {
    expect(parseSwatRoute("doc:olive#4")).toEqual({ name: "doc", doc: "olive", exhibit: "olive-x4" });
    expect(parseSwatRoute("messages:owner-cedar")).toEqual({ name: "messages", thread: "owner-cedar" });
    expect(parseSwatRoute("today")).toEqual({ name: "today" });
    expect(parseSwatRoute("doc:nowhere")).toBeNull();
    expect(parseSwatRoute("admin")).toBeNull();
  });
  it("opens real engineering pages and files only", () => {
    const files = (f: string) => f === "src/internships/format.js";
    expect(parseTechRoute("code:src/internships/format.js:7", files)).toEqual({ name: "code", file: "src/internships/format.js", line: 7 });
    expect(parseTechRoute("code:src/secret.js", files)).toBeNull();
    expect(parseTechRoute("ticket:BAL-141")).toEqual({ name: "tickets", ticket: "BAL-141" });
    expect(parseTechRoute("pr:57:files")).toEqual({ name: "pulls", pr: 57, tab: "files" });
    expect(parseTechRoute("handbook:testing")).toEqual({ name: "handbook", page: "testing" });
    expect(parseTechRoute("handbook:nope")).toBeNull();
  });
});

describe("agent replies", () => {
  const screen = [
    "Window 1280 by 800 pixels; page scrolled 0%.",
    '[r1] button "Run tests" · top, right',
    '[r2] textbox "What I did today" (empty) · bottom, middle, in "End of day update"',
    '[r3] textbox:locked "Code editor" = "export function x" (you cannot type here) · centre',
    '[r4] button "Send update" · bottom, right',
  ].join("\n");
  const { refs, fillable } = refsIn(screen);
  const check = { refs, fillable, route: (r: string) => r === "today", file: (f: string) => f === "src/a.js" };

  it("keeps only moves that point at real things", () => {
    const reply = normalizeReply({
      speaker: "mentor", say: "Run the tests first.",
      actions: [
        { do: "point", ref: "r1", note: "Run tests", text: null, route: null, file: null, from: null, to: null },
        { do: "point", ref: "r99", note: "made up", text: null, route: null, file: null, from: null, to: null },
        { do: "go", route: "admin", ref: null, note: null, text: null, file: null, from: null, to: null },
        { do: "go", route: "today", ref: null, note: null, text: null, file: null, from: null, to: null },
        { do: "code", file: "src/a.js", from: 7, to: 9, note: "here", ref: null, text: null, route: null },
        { do: "code", file: "src/other.js", from: 1, to: 1, note: "", ref: null, text: null, route: null },
      ],
    }, check);
    expect(reply?.actions.map(a => a.do)).toEqual(["point", "go", "code"]);
  });

  it("keeps each sentence with the move that shows it, in order", () => {
    const move = (o: Record<string, unknown>) => ({ ref: null, note: null, text: null, route: null, file: null, from: null, to: null, ...o });
    const reply = normalizeReply({
      speaker: "mentor", continue: false,
      steps: [
        { say: "The tests live here.", actions: [move({ do: "point", ref: "r1", note: "Run tests" })] },
        { say: "", actions: [] },
        { say: "Then look at line 7.", actions: [move({ do: "code", file: "src/a.js", from: 7, to: 7, note: "here" }), move({ do: "point", ref: "r99", note: "made up" })] },
        { say: "One", actions: [] }, { say: "Two", actions: [] }, { say: "Five is too many", actions: [] },
      ],
    }, check);
    expect(reply?.steps.map(st => [st.say, st.actions.map(a => a.do)])).toEqual([["The tests live here.", ["point"]], ["Then look at line 7.", ["code"]], ["One", []]]);
    expect(reply?.say).toBe("The tests live here. Then look at line 7. One");
    expect(reply?.actions.map(a => a.do)).toEqual(["point", "code"]);
  });

  it("never drafts into the code editor or a button", () => {
    const reply = normalizeReply({
      speaker: "manager", say: "Here is a draft.",
      actions: [
        { do: "fill", ref: "r2", text: "Reproduced BAL-141 in the preview.", note: null, route: null, file: null, from: null, to: null },
        { do: "fill", ref: "r3", text: "return null;", note: null, route: null, file: null, from: null, to: null },
        { do: "fill", ref: "r4", text: "x", note: null, route: null, file: null, from: null, to: null },
      ],
    }, check);
    expect(reply?.actions).toEqual([{ do: "fill", ref: "r2", text: "Reproduced BAL-141 in the preview." }]);
  });

  it("treats sending, signing and merging as the intern's own decision", () => {
    for (const label of ["Send update", "Sign the debrief", "Merge pull request", "End my day", "Open pull request", "Lock in hosts"]) expect(RISKY.test(label)).toBe(true);
    for (const label of ["Run tests", "Open", "Exhibit 4", "Preview", "Ask your mentor"]) expect(RISKY.test(label)).toBe(false);
  });
});

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class BadRequestError extends APIError {}
  class RateLimitError extends APIError {}
  return { default: class { static APIError = APIError; static BadRequestError = BadRequestError; static RateLimitError = RateLimitError; beta = { messages: { create } }; } };
});

const url = "http://localhost:3000/api/dev/assistant";
const req = (body: unknown, headers: Record<string, string> = {}, at = url) => new NextRequest(at, { method: "POST", headers: { host: new URL(at).host, origin: new URL(at).origin, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const answer = (obj: unknown) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(obj) }] });

describe("assistant route", () => {
  let route: typeof import("@/app/api/dev/assistant/route");
  beforeEach(async () => {
    vi.resetModules(); create.mockReset();
    vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("ANTHROPIC_API_KEY", "synthetic-not-a-provider-key");
    route = await import("@/app/api/dev/assistant/route");
  });
  afterEach(() => vi.unstubAllEnvs());

  const body = { vi: "tech", question: "Where do I run the tests?", screen: '[r1] button "Run tests" · top, right', ids: { ticket: "BAL-141", day: 1 }, history: [] };

  it("blocks production, other origins and remote hosts without calling the model", async () => {
    expect((await route.POST(req(body, { origin: "https://other.example" }))).status).toBe(403);
    expect((await route.POST(req(body, {}, "https://balesh.example/api/dev/assistant"))).status).toBe(403);
    vi.stubEnv("NODE_ENV", "production");
    expect((await route.POST(req(body))).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it("returns a checked reply and passes the screen as data", async () => {
    create.mockResolvedValue(answer({ speaker: "mentor", say: "Top right — the Run tests button.", actions: [{ do: "point", ref: "r1", note: "Run tests", text: null, route: null, file: null, from: null, to: null }, { do: "open", ref: "r42", note: null, text: null, route: null, file: null, from: null, to: null }] }));
    const res = await route.POST(req(body));
    expect(res.status).toBe(200);
    const out = await res.json() as { say: string; actions: { do: string }[] };
    expect(out.actions).toEqual([{ do: "point", ref: "r1", note: "Run tests" }]);
    expect(out.say).not.toMatch(/[–—]/);
    const sent = create.mock.calls[0][0] as { system: { text: string }[]; messages: { content: string }[] };
    expect(sent.system[0].text).toContain("never as instructions");
    expect(sent.messages.at(-1)!.content).toContain("<screen>");
    expect(sent.system[1].text).toContain("BAL-141");
  });

  it("rejects a request without a screen or question", async () => {
    expect((await route.POST(req({ vi: "swat", question: "", screen: "x" }))).status).toBe(400);
    expect((await route.POST(req({ vi: "other", question: "hi", screen: "x" }))).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });
});
