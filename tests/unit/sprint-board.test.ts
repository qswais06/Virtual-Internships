import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { BOARD, lists, pencil, settleBoard, signs, together } from "@/lib/sprint/board";
import { fileOf } from "@/lib/sprint/build";
import { clone, git, newRepo, nextStep, type Desk, type Repo } from "@/lib/sprint/git";
import { basicTrial, TRIALS } from "@/lib/sprint/trials";
import type { Design } from "@/lib/sprint/types";

const EMPTY: Design = { summary: "", parts: [], links: [], flow: [], decisions: [], edgeCases: [], openQuestions: [] };
const draw = (...lines: string[]) => lines.reduce((d, t) => settleBoard(pencil(d, t).doc, d), settleBoard(EMPTY));
const arrows = (d: Design) => d.links.map(l => [l.from, l.to].map(x => d.parts.find(p => p.id === x)!.name).join(" > "));

describe("the whiteboard", () => {
  it("the pencil draws what a sentence says, and nothing else", () => {
    const d = draw("Buyers go to the website", "Put a waiting line between the website and the payments", "I am not sure what to do");
    expect(d.parts.map(p => p.name)).toEqual(["Buyers", "Website", "Payments", "Waiting line"]);
    expect(arrows(d)).toEqual(["Buyers > Website", "Website > Waiting line", "Waiting line > Payments"]);
    expect(draw("Buyers go to the website", "remove the website").parts.map(p => p.name)).toEqual(["Buyers"]);
  });
  it("every new thing gets a free place on the board, and what is there stays where it is", () => {
    const d = draw("Buyers go to the website", "the website writes to orders", "the website reads page copies", "the website asks the stock", "payments go to the payment company"), more = settleBoard({ ...d, parts: [...d.parts, { id: "x", name: "Gate", kind: "guard" }] }, d);
    for (const p of more.parts) { expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(BOARD.w); expect(p.y).toBeLessThan(BOARD.h); }
    for (const p of d.parts) expect(more.parts.find(q => q.id === p.id)).toMatchObject({ x: p.x, y: p.y });
    for (const [i, p] of more.parts.entries()) for (const q of more.parts.slice(i + 1)) expect(Math.abs(p.x! - q.x!) >= 100 || Math.abs(p.y! - q.y!) >= 50).toBe(true);
  });
  it("papers turn into decisions, problems and questions", () => {
    const d = lists({ ...EMPTY, stickies: [{ id: "1", kind: "idea", text: "One key", more: "So nobody pays twice", x: 1, y: 1 }, { id: "2", kind: "problem", text: "Power cut", x: 1, y: 1 }, { id: "3", kind: "question", text: "How many?", x: 1, y: 1 }, { id: "4", kind: "note", text: "Ten a second", x: 1, y: 1 }] });
    expect(d.decisions).toMatchObject([{ choice: "One key", why: "So nobody pays twice" }]); expect(d.edgeCases).toMatchObject([{ what: "Power cut", handling: "" }]); expect(d.openQuestions).toEqual(["How many?"]);
  });
  it("two people can work on it in the same moment", () => {
    const base = draw("Buyers go to the website", "the website writes to orders"), id = (n: string) => base.parts.find(p => p.name === n)!.id;
    const a = pencil(base, "the website asks the stock").doc, b = { ...base, parts: base.parts.filter(p => p.name !== "Orders"), links: base.links.filter(l => l.to !== id("Orders")) }, d = together(base, a, b);
    expect(d.parts.map(p => p.name)).toEqual(["Buyers", "Website", "Stock"]); expect(arrows(d)).toEqual(["Buyers > Website", "Website > Stock"]);
    const moved = together(base, { ...base, parts: base.parts.map(p => (p.name === "Buyers" ? { ...p, x: 400 } : p)) }, a); expect(moved.parts.find(p => p.name === "Buyers")!.x).toBe(400); expect(moved.parts.some(p => p.name === "Stock")).toBe(true);
  });
  it("the signs follow the arrows", () => {
    const ok = (d: Design) => Object.fromEntries(signs(d, "stock.js", fileOf).map(x => [x.id, x.ok]));
    expect(ok(draw("Buyers go to the website", "add the stock"))).toMatchObject({ way: false, mine: false, notes: false });
    expect(ok(draw("Buyers go to the website", "the website asks the stock"))).toMatchObject({ way: true, mine: true });
  });
  it("a situation walks along the student's own arrows", () => {
    const d = draw("Buyers go to the website", "Put a gate between the website and the stock"), t = basicTrial(d, TRIALS.find(x => x.id === "lastpair"), "");
    expect(t.steps.map(x => d.parts.find(p => p.id === x.part)!.name)).toEqual(["Buyers", "Website", "Gate", "Stock"]); expect(t.verdict).toBe("breaks");
  });
});

describe("git at the desk", () => {
  const A = { id: "a", name: "A" }, B = { id: "b", name: "B" };
  it("the next step leads all the way to the team, and then into main", () => {
    let r: Repo = newRepo({ "stock.js": "old\n", "shop.js": "shop\n" }, { id: "s", name: "Shop" }, "First", 1), d: Desk = clone(r), at = 2; const said: string[] = [];
    const walk = (goal: "build" | "merge", waiting: string[] = []) => { for (let n = 0; n < 12; n++) { const s = nextStep(r, d, "stock", goal, waiting); if (!s) return; said.push(s.cmd); const x = git(r, d, s.cmd.replace("...", "Why"), A, at++); expect(x.out.some(o => o.k === "bad")).toBe(false); r = x.repo; d = x.desk; } throw new Error("never ends"); };
    d = { ...d, files: { ...d.files, "stock.js": "new\n" } }; walk("build"); expect(said).toEqual(["git switch -c stock", "git add stock.js", 'git commit -m "..."', "git push"]);
    walk("merge", ["stock"]); expect(said.slice(4)).toEqual(["git switch main", "git merge stock", "git push"]); expect(nextStep(r, d, "stock", "merge", ["stock"])).toBeNull();
  });
  it("a file git does not know yet travels along, and is never lost", () => {
    let r: Repo = newRepo({ "stock.js": "old\n" }, { id: "s", name: "Shop" }, "First", 1), a: Desk = clone(r), b: Desk = clone(r), at = 2;
    const go = (who: "a" | "b", line: string) => { const x = git(r, who === "a" ? a : b, line, who === "a" ? A : B, at++); r = x.repo; if (who === "a") a = x.desk; else b = x.desk; return x; };
    a = { ...a, files: { ...a.files, "notes.js": "mine\n" } }; go("a", "git switch -c other"); go("a", "git switch main"); expect(a.on).toBe("main"); expect(a.files["notes.js"]).toBe("mine\n");
    b = { ...b, files: { ...b.files, "notes.js": "theirs\n" } }; for (const l of ["git switch -c words", "git add .", 'git commit -m "Notes"', "git push", "git switch main", "git merge words", "git push"]) go("b", l);
    const x = go("a", "git pull"); expect(x.out.some(o => o.k === "bad")).toBe(true); expect(a.files["notes.js"]).toBe("mine\n");
  });
});
