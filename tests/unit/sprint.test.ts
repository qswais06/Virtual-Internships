import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { CASES, CHAPTERS, DAY1_STEPS, DRILLS, LAB, MORE_ASK, TASKS, TEST_HELPERS, labGood, runLab } from "@/lib/sprint/content";
import { COURSE, DAY2_INTRO, courseLines } from "@/lib/sprint/course";
import { basicTrial, TRIALS } from "@/lib/sprint/trials";
import { sceneOf } from "@/components/sprint/pen";
import clips from "@/lib/sprint/voice.json";
import { SOLUTIONS } from "@/scripts/sprint/solutions";

const run = (code: string, body: string) => { try { new Function(`${TEST_HELPERS}\n${code}\n;${body}`)(); return true; } catch { return false; } };
describe("launch night", () => {
  for (const t of [...DRILLS, ...TASKS]) {
    it(`${t.id} can be solved`, () => { for (const x of t.tests) expect([x.name, run(SOLUTIONS[t.id], x.body)]).toEqual([x.name, true]); });
    it(`${t.id} is not already solved`, () => { expect(t.tests.some(x => !run(t.starter, x.body))).toBe(true); });
  }
  it("the gate has a good answer, and the tempting ones fail", () => {
    expect(labGood(runLab({ perAccount: 5, perAddress: 1000, shared: true }))).toBe(true);
    expect(labGood(runLab({ perAccount: 5, perAddress: 20, shared: true }))).toBe(false); // locks out the campus
    expect(labGood(runLab({ perAccount: 0, perAddress: 0, shared: true }))).toBe(false);
  });
  it("every chapter has a page, a talk and exercises", () => {
    for (const c of CHAPTERS) { expect(COURSE[c.id].blocks.length).toBeGreaterThan(4); expect(COURSE[c.id].beats.length).toBeGreaterThan(6); expect(c.steps.length).toBeGreaterThan(1); }
    expect(new Set(DAY1_STEPS).size).toBe(DAY1_STEPS.length);
  });
  it("the mentor points at things that exist, and draws what they say", () => {
    for (const [id, c] of [...Object.entries(COURSE), ["day 2", { blocks: [], beats: DAY2_INTRO }] as const]) c.beats.forEach((b, i) => {
      if (b.on) expect([id, b.say, c.blocks.some(x => x.id === b.on)]).toEqual([id, b.say, true]);
      for (const m of b.marks ?? []) if (m.text) expect([id, m.text, c.blocks.find(x => x.id === (m.on ?? b.on))?.t.includes(m.text)]).toEqual([id, m.text, true]);
      if (b.scene) expect(sceneOf(c.beats as never, i)?.list.length).toBeGreaterThan(0);
    });
  });
  it("every line of the lesson has a recording", () => { const all = Object.keys(clips).length; expect(all).toBeGreaterThanOrEqual(courseLines().length); });
  it("a test on a design ends on one of its parts, also without AI", () => {
    const doc = { summary: "", parts: [{ id: "a", name: "Buyers", kind: "client" }, { id: "b", name: "Shop", kind: "service" }, { id: "c", name: "Stock", kind: "data" }], links: [{ from: "a", to: "b", label: "" }, { from: "b", to: "c", label: "" }], decisions: [], edgeCases: [], flow: [], openQuestions: [] } as never;
    for (const t of TRIALS) { const r = basicTrial(doc, t, t.name); expect(r.steps.length).toBeGreaterThan(0); for (const x of r.steps) expect(["a", "b", "c"]).toContain(x.part); }
  });
  it("copy has no long dashes", () => { expect(JSON.stringify([CASES, TASKS, DRILLS, CHAPTERS, LAB, MORE_ASK, COURSE, DAY2_INTRO, TRIALS])).not.toMatch(/[–—]/); });
});
