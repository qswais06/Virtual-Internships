import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { initialState, reducer as techReducer } from "@/components/workplace/tech/store";
import { PROGRAM_ITEMS } from "@/components/workplace/console/program";
import { internFromState } from "@/components/workplace/console/live";
import { seedState, SAMPLE_TODAY } from "@/components/workplace/console/seed";
import { reducer } from "@/components/workplace/console/store";
import { can, cohortStats, helpStyle, internStats, itemStatus, skillEvidence, summaryLine } from "@/components/workplace/console/metrics";
import type { ConsoleState, Intern, WorkItem } from "@/components/workplace/console/types";

const NOW = Date.UTC(2026, 11, 3, 12);
const seed = () => seedState(NOW);
const byName = (s: ConsoleState, letter: string) => s.interns.find(i => i.name === `Intern ${letter}`)!;
const item = (id: string) => PROGRAM_ITEMS.find(i => i.id === id)!;

describe("company console: program", () => {
  it("lists the twelve graded pieces of work, each due on a program day", () => {
    expect(PROGRAM_ITEMS).toHaveLength(12);
    for (const i of PROGRAM_ITEMS) {
      expect(i.day).toBeGreaterThanOrEqual(1);
      expect(i.day).toBeLessThanOrEqual(10);
      expect(i.title.length).toBeGreaterThan(5);
    }
  });

  it("reads a fresh internship as day one with nothing delivered", () => {
    const intern = internFromState(initialState(NOW));
    expect(intern.source).toBe("browser");
    expect(intern.day).toBe(1);
    const s = seed();
    const stats = internStats(s, intern, NOW);
    expect(stats.delivered).toBe(0);
    expect(itemStatus(s, intern, item("BAL-141"))).toBe("today");
    expect(itemStatus(s, intern, item("BAL-152"))).toBe("upcoming");
  });

  it("measures the live intern against their own day, so unfinished earlier work is overdue", () => {
    let state = initialState(NOW);
    state = techReducer(state, { type: "eod", day: 1, entry: { fields: { did: "Read the code" }, at: NOW } });
    state = techReducer(state, { type: "advance", now: NOW + 1000 });
    const intern = internFromState(state);
    expect(intern.day).toBe(2);
    expect(intern.standups).toHaveLength(1);
    expect(itemStatus(seed(), intern, item("BAL-141"))).toBe("overdue");
  });
});

describe("company console: measures", () => {
  it("separates on time, late, overdue, missed, due today and not yet due", () => {
    const s = seed();
    const kareem = byName(s, "B"), faris = byName(s, "D");
    expect(itemStatus(s, kareem, item("BAL-141"))).toBe("on_time");
    expect(itemStatus(s, kareem, item("BAL-160"))).toBe("late");
    expect(itemStatus(s, kareem, item("BAL-170"))).toBe("overdue");
    expect(itemStatus(s, kareem, item("INC-7"))).toBe("today");
    expect(itemStatus(s, kareem, item("BAL-181"))).toBe("upcoming");
    expect(itemStatus(s, faris, item("PR-57"))).toBe("missed");
  });

  it("flags quiet and overdue interns and leaves steady ones alone", () => {
    const s = seed();
    const faris = internStats(s, byName(s, "D"), NOW);
    expect(faris.state).toBe("attention");
    expect(faris.reasons.join(" ")).toMatch(/Overdue/);
    expect(faris.reasons.join(" ")).toMatch(/No activity for 2 days/);
    expect(internStats(s, byName(s, "A"), NOW).state).toBe("on_track");
    expect(internStats(s, byName(s, "F"), NOW).reasons.join(" ")).toMatch(/Missed 3 daily updates/);
  });

  it("calls out heavy reliance on shown steps without failing anyone for using help", () => {
    const s = seed();
    const tala = byName(s, "C");
    expect(helpStyle(tala, 7)).toBe("shown");
    expect(helpStyle(byName(s, "E"), 8)).toBe("asks");
    expect(helpStyle(byName(s, "F"), 6)).toBe("independent");
  });

  it("counts first time approvals only for reviewed pull requests", () => {
    const s = seed();
    const lana = internStats(s, byName(s, "A"), NOW);
    expect(lana.prs).toBe(5);
    expect(lana.firstTime).toBe(4);
  });

  it("gives evidence for all seven skills and a summary with no dashes", () => {
    const s = seed();
    for (const intern of s.interns.filter(i => i.status === "active")) {
      const stats = internStats(s, intern, NOW);
      const ev = skillEvidence(intern, stats);
      expect(Object.keys(ev)).toHaveLength(7);
      for (const line of [...Object.values(ev), summaryLine(intern, stats)]) expect(line).not.toMatch(/[–—]/);
    }
  });

  it("adds up the cohort", () => {
    const s = seed();
    const c = cohortStats(s, s.interns, NOW);
    expect(c.total).toBe(9);
    expect(c.invited).toBe(1);
    expect(c.working).toBe(8);
    expect(c.attention.map(r => r.intern.name)).toEqual(expect.arrayContaining(["Intern D", "Intern B", "Intern C", "Intern F", "Intern I"]));
    expect(s.today).toBe(SAMPLE_TODAY);
  });
});

describe("company console: actions and roles", () => {
  it("keeps one owner and never removes the owner", () => {
    let s = seed();
    s = reducer(s, { type: "role", id: "m-swais", role: "viewer" });
    expect(s.members.find(m => m.id === "m-swais")!.role).toBe("owner");
    s = reducer(s, { type: "viewer", id: "m-qubti" });
    s = reducer(s, { type: "removeMember", id: "m-swais" });
    expect(s.members.some(m => m.id === "m-swais")).toBe(true);
  });

  it("gives viewers read access only", () => {
    let s = seed();
    s = reducer(s, { type: "invite", member: { name: "Test Viewer", email: "viewer@company.example", title: "", role: "viewer" }, now: NOW });
    const id = s.members.at(-1)!.id;
    s = { ...s, members: s.members.map(m => (m.id === id ? { ...m, status: "active" as const } : m)), viewer: id };
    expect(can(s, "message")).toBe(false);
    expect(can(s, "interns")).toBe(false);
    s = { ...s, viewer: "m-nsour" };
    expect(can(s, "message")).toBe(true);
    expect(can(s, "tasks")).toBe(false);
  });

  it("tracks a custom task from overdue to done when a reviewer marks it", () => {
    let s = seed();
    const task: WorkItem = { id: "t-plan", title: "Write a test plan", kind: "task", day: 6, reviewer: "m-nsour", brief: "", acceptance: [], source: "custom", assigned: ["i-intern-a"] };
    s = reducer(s, { type: "addTask", task });
    const lana = byName(s, "A") as Intern;
    expect(itemStatus(s, lana, task)).toBe("overdue");
    expect(internStats(s, byName(s, "B"), NOW).items.some(x => x.item.id === "t-plan")).toBe(false);
    s = reducer(s, { type: "markDone", task: "t-plan", intern: "i-intern-a", day: 7 });
    expect(itemStatus(s, lana, task)).toBe("late");
    s = reducer(s, { type: "removeTask", id: "t-plan" });
    expect(s.done["t-plan"]).toBeUndefined();
  });
});

describe("company console: copy", () => {
  it("uses no em or en dashes in its source", () => {
    const root = path.resolve(__dirname, "../../components/workplace/console");
    const files = (dir: string): string[] => readdirSync(dir).flatMap(f => { const p = path.join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
    for (const f of files(root)) expect(readFileSync(f, "utf8"), f).not.toMatch(/[–—]/);
  });
});
