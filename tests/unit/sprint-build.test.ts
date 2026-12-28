import { describe, expect, it } from "vitest";
import { CHECKS, FIRST_FILES, joined, LAUNCH, nightGood, TRACKS, type Night } from "@/lib/sprint/build";
import { TEST_HELPERS } from "@/lib/sprint/content";
import { PRACTICE } from "@/lib/sprint/practice";
import { clone, diff, filesAt, git, merge3, newRepo, workingOn, type Desk, type Repo } from "@/lib/sprint/git";
import { FILES } from "@/scripts/sprint/files";

const Go = Object.getPrototypeOf(async function () {}).constructor as new (code: string) => () => Promise<unknown>;
const run = async (code: string, body: string, help = "") => new Go(`${TEST_HELPERS}\n${PRACTICE}\n${help}\n${code}\n;${body}`)();
const why = async (code: string, body: string) => run(code, body).then(() => "", e => String(e.message));
const night = (files: Record<string, string>) => run(joined(files), "return launchNight()", LAUNCH) as Promise<Night>;

describe("day 2, the code", () => {
  for (const t of TRACKS) {
    it(`${t.file} can be solved`, async () => { for (const x of t.tests) expect([x.name, await why(FILES[t.file], x.body)]).toEqual([x.name, ""]); });
    it(`${t.file} is not solved by the old code or the empty template`, async () => { for (const c of [t.old, t.template]) { const bad = await Promise.all(t.tests.filter(x => !x.extra).map(x => why(c, x.body))); expect(bad.some(Boolean)).toBe(true); } });
  }
  it("launch night fails with the old code and gets better with every branch", async () => {
    const files = { ...FIRST_FILES }, first = await night(files);
    expect(CHECKS.filter(c => !c.ok(first)).map(c => c.id).length).toBeGreaterThanOrEqual(5);
    for (const t of TRACKS) { files[t.file] = FILES[t.file]; }
    const last = await night(files); expect(CHECKS.filter(c => !c.ok(last)).map(c => [c.id, c.say(last)])).toEqual([]); expect(nightGood(last)).toBe(true);
  });
  it("copy has no long dashes", () => { expect(JSON.stringify([TRACKS, CHECKS, FIRST_FILES])).not.toMatch(/[–—]/); });
});

describe("the small git", () => {
  const A = { id: "a", name: "A" }, B = { id: "b", name: "B" };
  const world = (files = FIRST_FILES as Record<string, string>) => {
    let repo: Repo = newRepo(files, { id: "shop", name: "The shop" }, "The shop as it runs today", 1), at = 2; const desks: Record<string, Desk> = { a: clone(repo), b: clone(repo) };
    const run = (who: "a" | "b", line: string) => { const r = git(repo, desks[who], line, who === "a" ? A : B, at++); repo = r.repo; desks[who] = r.desk; return r; };
    return { run, edit: (who: "a" | "b", f: string, t: string) => { desks[who] = { ...desks[who], files: { ...desks[who].files, [f]: t } }; }, main: () => filesAt(repo, repo.heads.main), desk: (w: "a" | "b") => desks[w], repo: () => repo };
  };
  const bad = (r: { out: { k?: string }[] }) => r.out.some(x => x.k === "bad");
  it("goes from a branch to main, the way we teach it", () => {
    const w = world();
    for (const [who, t] of [["a", TRACKS[0]], ["b", TRACKS[1]]] as const) {
      expect(w.run(who, `git switch -c ${t.branch}`).did).toBe("branch"); w.edit(who, t.file, FILES[t.file]);
      expect(bad(w.run(who, 'git commit -m "x"'))).toBe(true); // nothing picked yet
      for (const l of [`git add ${t.file}`, `git commit -m "Do it right"`, "git push"]) expect([l, bad(w.run(who, l))]).toEqual([l, false]);
    }
    for (const l of ["git switch main", "git pull", "git merge stock", "git push"]) expect([l, bad(w.run("a", l))]).toEqual([l, false]);
    w.run("b", "git switch main"); w.run("b", "git merge payments"); expect(bad(w.run("b", "git push"))).toBe(true); // somebody was faster
    expect(bad(w.run("b", "git pull"))).toBe(false); expect(bad(w.run("b", "git push"))).toBe(false);
    expect(w.main()["stock.js"]).toBe(FILES["stock.js"]); expect(w.main()["payments.js"]).toBe(FILES["payments.js"]);
  });
  it("two people change the same line, and they decide", () => {
    const w = world(), set = (n: number) => FIRST_FILES["shop.js"].replace("limit: 5,", `limit: ${n},`);
    for (const [who, n] of [["a", 3], ["b", 9]] as const) { w.run(who, `git switch -c try${n}`); w.edit(who, "shop.js", set(n)); w.run(who, "git add ."); w.run(who, `git commit -m "limit ${n}"`); w.run(who, "git push"); }
    for (const l of ["git switch main", "git merge try3", "git push"]) w.run("a", l);
    for (const l of ["git switch main", "git pull"]) w.run("b", l);
    expect(w.run("b", "git merge try9").did).toBe("conflict"); expect(w.desk("b").files["shop.js"]).toContain("<<<<<<< yours"); expect(workingOn(w.repo(), w.desk("b")).clash).toEqual(["shop.js"]);
    expect(bad(w.run("b", "git add ."))).toBe(true); expect(bad(w.run("b", "git switch try9"))).toBe(true);
    w.edit("b", "shop.js", set(6)); expect(bad(w.run("b", "git commit"))).toBe(true); w.run("b", "git add ."); expect(w.run("b", "git commit").did).toBe("commit"); expect(w.run("b", "git push").did).toBe("push"); expect(w.main()["shop.js"]).toBe(set(6));
  });
  it("keeps people from losing work", () => {
    const w = world(); w.edit("a", "stock.js", "x"); expect(bad(w.run("a", "git add ."))).toBe(false); expect(bad(w.run("a", 'git commit -m "straight to main"'))).toBe(true);
    w.run("a", "git switch -c stock"); expect(w.desk("a").files["stock.js"]).toBe("x"); expect(bad(w.run("a", "git switch main"))).toBe(true); expect(bad(w.run("a", "git push"))).toBe(true); expect(bad(w.run("a", "git push --force"))).toBe(true);
    expect(w.run("a", "git comit -m hi").out.at(-1)!.t).toContain("git commit"); expect(w.run("a", "commit").out.at(-1)!.t).toContain("git commit");
  });
  it("merges two changes in different places, and shows a difference line by line", () => {
    const base = "a\nb\nc\nd\ne"; expect(merge3(base, "a\nB\nc\nd\ne", "a\nb\nc\nd\nE", "x")).toEqual({ text: "a\nB\nc\nd\nE", clash: false }); expect(merge3(base, "a\nb\nc\nd\ne\nf", "z\na\nb\nc\nd\ne", "x").text).toBe("z\na\nb\nc\nd\ne\nf");
    expect(diff("a\nb", "a\nc").map(x => x.k)).toEqual(["same", "minus", "plus"]);
  });
});
