import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { CASES, CHAPTERS, DAY1_STEPS, DRILLS, LAB, MORE_ASK, TASKS, TEST_HELPERS, labGood, plain, runLab } from "@/lib/sprint/content";
import { COURSE, DAY2_INTRO, courseLines } from "@/lib/sprint/course";
import { basicTrial, TRIALS } from "@/lib/sprint/trials";
import { sceneOf } from "@/components/sprint/pen";
import { liveOn, sketchOf, startCall } from "@/lib/sprint/live";
import { tail } from "@/components/sprint/talk";
import { FIGURES } from "@/lib/sprint/figures";
import { pieces } from "@/lib/sprint/pieces";
import { OPENING } from "@/lib/sprint/story";
import clips from "@/lib/sprint/voice.json";
import { LESSONS } from "@/lib/sprint/coding";
import { PRACTICE } from "@/lib/sprint/practice";
import { SOLUTIONS, STEPS } from "@/scripts/sprint/solutions";

// runs code the way the closed frame does (components/sprint/runner.ts). Gives back what went wrong.
const Go = Object.getPrototypeOf(async function () {}).constructor as new (code: string) => () => Promise<unknown>;
const run = async (code: string, body: string) => new Go(`${TEST_HELPERS}\n${PRACTICE}\n${code}\n;${body}`)().then(() => "", (e: Error) => String(e.message));
const lines = (code: string) => code.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("//"));
describe("launch night", () => {
  for (const t of [...DRILLS, ...TASKS]) {
    it(`${t.id} can be solved`, async () => { for (const x of t.tests) expect([x.name, await run(SOLUTIONS[t.id], x.body)]).toEqual([x.name, ""]); });
    it(`${t.id} is not already solved`, async () => { const bad = await Promise.all(t.tests.map(x => run(t.starter, x.body))); expect(bad.some(Boolean)).toBe(true); });
  }
  for (const [id, steps] of Object.entries(LESSONS)) {
    const t = DRILLS.find(d => d.id === id)!;
    it(`${id} can be written step by step`, async () => {
      expect([id, STEPS[id].length, Math.max(...t.tests.map(x => x.step ?? 0)) + 1]).toEqual([id, steps.length, steps.length]);
      for (let n = 0; n < steps.length; n++) {
        const mine = t.tests.filter(x => x.step === n), before = n ? STEPS[id][n - 1] : t.starter, now = STEPS[id][n]; expect([id, n, mine.length > 0]).toEqual([id, n, true]);
        for (const l of lines(steps[n].show)) expect([id, n, l, lines(now).includes(l)]).toEqual([id, n, l, true]); // what the mentor shows is what works
        for (const x of t.tests.filter(x => x.step !== undefined && x.step <= n)) expect([id, n, x.name, await run(now, x.body)]).toEqual([id, n, x.name, ""]);
        expect([id, n, (await Promise.all(mine.map(x => run(before, x.body)))).some(Boolean)]).toEqual([id, n, true]); // and it did not work before this step
      }
    });
    it(`${id} never gives the answer away`, () => { const flat = (x: string) => x.replace(/\s+/g, " "); for (const s of steps) for (const l of [lines(s.show).join(" "), ...lines(s.show).filter(x => x.length > 30)]) expect([s.title, l, flat(`${s.example?.code} ${s.hint} ${s.say}`).includes(l)]).toEqual([s.title, l, false]); });
  }
  it("a beginner reads what went wrong, in plain words", async () => {
    const first = async (id: string, code: string) => { for (const x of DRILLS.find(d => d.id === id)!.tests) { const e = await run(code, x.body); if (e) return plain(e); } return ""; };
    const pay = (key: string) => `async function pay(bank, order) { for (let n = 1; n <= 3; n++) { try { return await bank.charge({ amount: order.total${key} }); } catch (err) {} } return null; }`;
    for (const [id, code, says] of [
      ["road.code", "async function slowest(steps, now) { for (const step of steps) step.run(); }", /did not wait/],
      ["slow.code", STEPS["slow.code"][3].replace("await ", ""), /not a function.*missing await/],
      ["slow.code", STEPS["slow.code"][3].replace("[ids]", "ids"), /its own brackets/],
      ["slow.code", STEPS["slow.code"][0].replace("return orders", "return orders.slice(0, 50)"), /the database sent 120/],
      ["lastpair.code", STEPS["lastpair.code"][3].replace("await ", ""), /Put await in front/],
      ["lastpair.code", "async function reserve(db, size) { const [row] = await db.query('SELECT stock FROM sizes WHERE size = $1', [size]); if (row.stock > 0) { await db.query('UPDATE sizes SET stock = $1 WHERE size = $2 RETURNING stock', [row.stock - 1, size]); return true; } return false; }", /one pair, and 50 people/],
      ["twice.code", pay(""), /paid 190/], ["twice.code", pay(", key: Math.random()"), /paid 190/], ["twice.code", pay(', key: "order"'), /two different keys/],
      ["lab.code", STEPS["lab.code"][2].replace("start = now", ""), /new count started/], ["lab.code", STEPS["lab.code"][0].replace("let count = 0;", "").replace("count = count", "let count = 0; count = count"), /still know about the first two/],
      ["line.cache", STEPS["line.cache"][2].replace(", at: now", ""), /asked 100 times/], ["line.code", STEPS["line.code"][0], /last one leaves after 39 seconds/],
    ] as const) expect([id, await first(id, code)]).toEqual([id, expect.stringMatching(says)]);
    for (const [e, says] of [["rows is not defined", /name rows/], ["Cannot read properties of undefined (reading 'stock')", /\.stock/], ["Cannot read properties of undefined (reading '0')", /number 0/], ["The computer cannot read this yet: Unexpected end of input. Look for a missing bracket, quote or comma.", /closing bracket/], ["There is no table called shoes.", /^There is no table called shoes\.$/]] as const) expect(plain(e)).toMatch(says);
  });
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
  it("copy has no long dashes", () => { expect(JSON.stringify([CASES, TASKS, DRILLS, LESSONS, CHAPTERS, LAB, MORE_ASK, COURSE, DAY2_INTRO, TRIALS])).not.toMatch(/[–—]/); });
  it("what the mentor draws while talking becomes boxes and arrows", () => {
    const x = sketchOf({ wrong: "New code > Bigger server > Page", right: "Buyer A: reads > Database: says 1 left > Buyer A", note: "one trip" })!;
    expect(x.rows.map(r => r.mark)).toEqual(["wrong", "right"]); expect(x.rows[1].boxes).toEqual(["Buyer A", "Database", "Buyer A"]); expect(x.rows[1].arrows).toEqual(["reads", "says 1 left"]);
    expect(sketchOf({ right: "one thing only" })).toBeNull();
  });
  it("captions show the end of a long sentence, never half of one", () => {
    expect(tail("One. Two is here. Three is last.", 20)).toBe("Three is last."); expect(tail("Short.")).toBe("Short.");
  });
  it("when the voice service refuses a call, everything goes on in writing", async () => {
    vi.stubEnv("RETELL_API_KEY", "test"); vi.stubEnv("RETELL_AGENT_ID", "test"); vi.stubGlobal("fetch", vi.fn(async () => new Response("no credit", { status: 402 }))); const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(liveOn()).toBe(true); expect(await startCall({ id: "a", team_id: "b", name: "c" }, "mentor", "road.talk", "", { opening: null, secs: 60 })).toBeNull(); expect(liveOn()).toBe(false);
    quiet.mockRestore(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
  });
  it("speaks a reply in pieces without losing a word, and never changes a piece that was already said", () => {
    for (const t of [OPENING, "Yes, that holds. The payment company is slow, so we wait. Why? Because nobody answers.", "One long sentence that goes on for a while before the first comma, and then goes on some more until it ends."]) {
      const all = pieces(t); expect(all.join(" ")).toBe(t); expect(all.length).toBeGreaterThan(1);
      for (let n = 1; n < t.length; n++) { const p = pieces(t.slice(0, n)); for (let k = 0; k + 1 < p.length && p[k + 1].length >= 14; k++) expect([t.slice(0, n), p[k]]).toEqual([t.slice(0, n), all[k]]); }
    }
  });
  it("every drawing belongs to a text on its page, and every arrow ends somewhere", () => {
    for (const [k, fig] of Object.entries(FIGURES)) {
      const [c, b] = k.split("."); expect([k, COURSE[c].blocks.some(x => x.id === b)]).toEqual([k, true]);
      const ids = new Set(fig.draw.flatMap(s => ("id" in s && s.id ? [s.id] : []))), w = (t: string, z: number) => t.length * z * 0.54;
      for (const s of fig.draw) { if (s.k === "arrow") expect([k, ids.has(s.a) && ids.has(s.b)]).toEqual([k, true]); if (s.k === "text") expect([k, s.t, s.x - w(s.t, s.size ?? 27) / 2 > -10 && s.x + w(s.t, s.size ?? 27) / 2 < 970]).toEqual([k, s.t, true]); }
    }
    expect(JSON.stringify(FIGURES)).not.toMatch(/[\u2013\u2014]/);
  });
});
