import { describe, expect, it } from "vitest";
import { CASES, TASKS, TEST_HELPERS, labGood, runLab } from "@/lib/sprint/content";
import { SOLUTIONS } from "@/scripts/sprint/solutions";

const run = (code: string, body: string) => { try { new Function(`${TEST_HELPERS}\n${code}\n;${body}`)(); return true; } catch { return false; } };
describe("launch night", () => {
  for (const t of TASKS) {
    it(`${t.id} can be solved`, () => { for (const x of t.tests) expect([x.name, run(SOLUTIONS[t.id], x.body)]).toEqual([x.name, true]); });
    it(`${t.id} is not already solved`, () => { expect(t.tests.some(x => !run(t.starter, x.body))).toBe(true); });
  }
  it("the gate has a good answer, and the tempting ones fail", () => {
    expect(labGood(runLab({ perAccount: 5, perAddress: 1000, shared: true }))).toBe(true);
    expect(labGood(runLab({ perAccount: 5, perAddress: 20, shared: true }))).toBe(false); // locks out the campus
    expect(labGood(runLab({ perAccount: 0, perAddress: 0, shared: true }))).toBe(false);
  });
  it("copy has no long dashes", () => { expect(JSON.stringify([CASES, TASKS])).not.toMatch(/[–—]/); });
});
