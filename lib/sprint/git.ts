// A small git that behaves like the real one for what a team needs on its first day: branch, add,
// commit, push, pull, merge, and a conflict now and then. No files on disk and nothing to install:
// the team's repository is one document, every student has a desk (their own clone) on top of it.
export type Files = Record<string, string>;
export type Commit = { id: string; parents: string[]; who: string; name: string; text: string; at: number; files: Record<string, string> }; // files: name to blob
export type Repo = { blobs: Record<string, string>; commits: Record<string, Commit>; heads: Record<string, string> }; // heads: what is pushed
export type Desk = { on: string; heads: Record<string, string>; seen: Record<string, string>; files: Files; index: Files; merging?: string; from?: string }; // seen: origin/... since the last fetch
export type Out = { t: string; k?: "good" | "bad" | "dim" | "tip" };
export type Me = { id: string; name: string };
export type Ran = { repo: Repo; desk: Desk; out: Out[]; did?: "branch" | "add" | "commit" | "push" | "pull" | "merge" | "conflict" | "status"; branch?: string };

const hash = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, "0"); };
export const short = (id: string) => id.slice(0, 7);
export const filesAt = (r: Repo, id?: string): Files => (id && r.commits[id] ? Object.fromEntries(Object.entries(r.commits[id].files).map(([f, b]) => [f, r.blobs[b] ?? ""])) : {});
const same = (a: Files, b: Files) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every(f => a[f] === b[f]); };
export const changedFiles = (a: Files, b: Files) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(f => a[f] !== b[f]).sort();
export const clash = (code: string) => /^(<{7}|={7}|>{7})( |$)/m.test(code);

function put(r: Repo, files: Files, parents: string[], me: Me, text: string, at: number): [Repo, string] {
  const blobs = { ...r.blobs }, map: Record<string, string> = {};
  for (const [f, c] of Object.entries(files)) { const b = hash(c); blobs[b] = c; map[f] = b; }
  const id = hash(JSON.stringify([map, parents, me.id, text, at, Object.keys(r.commits).length]));
  return [{ blobs, commits: { ...r.commits, [id]: { id, parents, who: me.id, name: me.name, text, at, files: map } }, heads: r.heads }, id];
}
export function newRepo(files: Files, me: Me, text: string, at = Date.now()): Repo { const [r, id] = put({ blobs: {}, commits: {}, heads: {} }, files, [], me, text, at); return { ...r, heads: { main: id } }; }
// a branch that arrives from somebody else, for example the practice teammate
export function pushBranch(r: Repo, name: string, change: Files, me: Me, text: string, at = Date.now()): Repo { const base = r.heads.main, [n, id] = put(r, { ...filesAt(r, base), ...change }, [base], me, text, at); return { ...n, heads: { ...r.heads, [name]: id } }; }
export function clone(r: Repo): Desk { const files = filesAt(r, r.heads.main); return { on: "main", heads: { main: r.heads.main }, seen: { ...r.heads }, files, index: files }; }

export function history(r: Repo, id?: string): Commit[] { const seen = new Set<string>(), out: Commit[] = [], todo = id ? [id] : []; while (todo.length) { const x = todo.shift()!; if (seen.has(x) || !r.commits[x]) continue; seen.add(x); out.push(r.commits[x]); todo.push(...r.commits[x].parents); } return out.sort((a, b) => b.at - a.at); }
export const contains = (r: Repo, head: string | undefined, id: string | undefined) => Boolean(id) && history(r, head).some(c => c.id === id);
function meet(r: Repo, a: string, b: string) { const mine = new Set(history(r, a).map(c => c.id)); return history(r, b).find(c => mine.has(c.id))?.id; }

// which lines two texts share, in order
function shared(a: string[], b: string[]) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out: [number, number][] = []; for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) out.push([i++, j++]); else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++;
  return out;
}
export type DiffLine = { k: "same" | "plus" | "minus"; t: string };
export function diff(a: string, b: string): DiffLine[] {
  const x = a.split("\n"), y = b.split("\n"), out: DiffLine[] = []; let i = 0, j = 0;
  for (const [p, q] of [...shared(x, y), [x.length, y.length] as [number, number]]) { while (i < p) out.push({ k: "minus", t: x[i++] }); while (j < q) out.push({ k: "plus", t: y[j++] }); if (p < x.length) { out.push({ k: "same", t: x[p] }); i++; j++; } }
  return out;
}
export function merge3(base: string, ours: string, theirs: string, name: string): { text: string; clash: boolean } {
  if (ours === theirs || theirs === base) return { text: ours, clash: false }; if (ours === base) return { text: theirs, clash: false };
  const B = base.split("\n"), O = ours.split("\n"), T = theirs.split("\n"), o = new Map(shared(B, O)), t = new Map(shared(B, T)), out: string[] = []; let b = 0, i = 0, j = 0, bad = false;
  const eq = (x: string[], y: string[]) => x.length === y.length && x.every((v, k) => v === y[k]);
  for (let k = 0; k <= B.length; k++) {
    if (k < B.length && !(o.has(k) && t.has(k))) continue;
    const oi = k < B.length ? o.get(k)! : O.length, ti = k < B.length ? t.get(k)! : T.length, x = B.slice(b, k), y = O.slice(i, oi), z = T.slice(j, ti);
    if (eq(y, x)) out.push(...z); else if (eq(z, x) || eq(y, z)) out.push(...y); else { bad = true; out.push("<<<<<<< yours", ...y, "=======", ...z, `>>>>>>> ${name}`); }
    if (k < B.length) { out.push(B[k]); b = k + 1; i = oi + 1; j = ti + 1; }
  }
  return { text: out.join("\n"), clash: bad };
}

const words = (s: string) => [...s.matchAll(/"([^"]*)"|“([^”]*)”|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3] ?? m[4]);
const KNOWN = ["status", "switch", "checkout", "branch", "add", "commit", "push", "pull", "fetch", "merge", "log", "diff", "restore", "help", "clone", "init"];
const near = (w: string) => KNOWN.find(k => k !== w && (k.startsWith(w) || w.startsWith(k) || (Math.abs(k.length - w.length) < 2 && shared([...k], [...w]).length >= Math.max(3, k.length - 1))));
const files = (l: string[]) => l.map(f => `  ${f}`);
const count = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function git(repo: Repo, desk: Desk, line: string, me: Me, at = Date.now()): Ran {
  const w = words(line.trim()), say = (out: Out[], more: Partial<Ran> = {}): Ran => ({ repo, desk, out, ...more }), no = (t: string, tip?: string): Ran => say([{ t, k: "bad" }, ...(tip ? [{ t: tip, k: "tip" as const }] : [])]);
  if (!w.length) return say([]);
  if (w[0] === "ls") return say([{ t: Object.keys(desk.files).sort().join("   ") }]);
  if (w[0] === "cat") return desk.files[w[1]] === undefined ? no(`There is no file called ${w[1] ?? "that"}.`) : say(desk.files[w[1]].split("\n").map(t => ({ t })));
  if (w[0] !== "git") return no(`This terminal only knows git, ls and cat.`, KNOWN.includes(w[0]) ? `Start with the word git: git ${line.trim()}` : "Try: git status");
  const cmd = w[1], args = w.slice(2), flags = args.filter(a => a.startsWith("-")), rest = args.filter(a => !a.startsWith("-")), head = desk.heads[desk.on], now = filesAt(repo, head);
  const staged = changedFiles(now, desk.index), loose = changedFiles(desk.index, desk.files), fresh = Object.fromEntries(Object.entries(desk.files).filter(([f]) => now[f] === undefined && desk.index[f] === undefined)), dirty = staged.length > 0 || !same({ ...now, ...fresh }, desk.files), broken = Object.keys(desk.files).filter(f => clash(desk.files[f]));
  const land = (id: string): Desk => { const f = filesAt(repo, id); return { ...desk, heads: { ...desk.heads, [desk.on]: id }, files: f, index: f, merging: undefined, from: undefined }; };

  // new files that git does not know yet travel along, unless the other side has one with that name
  const inWay = (f: Files) => Object.keys(fresh).filter(x => f[x] !== undefined && f[x] !== fresh[x]);
  const stop = (x: string[]): Out[] => [{ t: `You have your own ${x.join(" and ")}, and git does not know it yet. It would get lost.`, k: "bad" }, { t: "Commit it first: git add . and then git commit", k: "tip" }];
  const join = (their: string, name: string, r: Repo, d: Desk): Ran => {
    const mine = d.heads[d.on], back = (out: Out[], more: Partial<Ran> = {}): Ran => ({ repo: r, desk: d, out, ...more });
    if (contains(r, mine, their)) return back([{ t: "Already up to date." }], { did: "pull" });
    if (dirty) return back([{ t: "You have changes that are not committed. Merging now could lose them.", k: "bad" }, { t: "Commit them first: git add . and then git commit", k: "tip" }]);
    const f = filesAt(r, their), stuck = inWay(f); if (stuck.length) return back(stop(stuck));
    if (contains(r, their, mine)) return { repo: r, desk: { ...d, heads: { ...d.heads, [d.on]: their }, files: { ...fresh, ...f }, index: f }, out: [{ t: `Updating ${short(mine)} to ${short(their)}` }, ...files(changedFiles(filesAt(r, mine), f)).map(t => ({ t, k: "dim" as const })), { t: `${d.on} now has everything from ${name}.`, k: "good" }], did: "merge", branch: name };
    const b = filesAt(r, meet(r, mine, their)), o = filesAt(r, mine), out: Files = {}, bad: string[] = [];
    for (const x of new Set([...Object.keys(b), ...Object.keys(o), ...Object.keys(f)])) {
      if (o[x] === undefined && f[x] === undefined) continue;
      if (o[x] === undefined || f[x] === undefined) { const only = o[x] ?? f[x], was = b[x]; if (was !== undefined && was === only) continue; out[x] = only; continue; }
      const m = merge3(b[x] ?? "", o[x], f[x], name); out[x] = m.text; if (m.clash) bad.push(x);
    }
    const moved = changedFiles(o, out);
    if (bad.length) return { repo: r, desk: { ...d, files: { ...fresh, ...out }, index: Object.fromEntries(Object.entries(out).filter(([x]) => !bad.includes(x)).concat(bad.filter(x => o[x] !== undefined).map(x => [x, o[x]]))), merging: their, from: name }, out: [...bad.map(x => ({ t: `CONFLICT in ${x}: both of you changed the same lines.`, k: "bad" as const })), { t: "Nothing is broken. Open the file and decide together which lines stay.", k: "tip" }, { t: "Then: git add . and git commit", k: "tip" }], did: "conflict", branch: name };
    const [n, id] = put(r, out, [mine, their], me, `Merge ${name} into ${d.on}`, at);
    return { repo: n, desk: { ...d, heads: { ...d.heads, [d.on]: id }, files: { ...fresh, ...out }, index: out }, out: [{ t: `Merged ${name} into ${d.on}.`, k: "good" }, ...files(moved).map(t => ({ t, k: "dim" as const }))], did: "merge", branch: name };
  };
  const fetched: Desk = { ...desk, seen: { ...repo.heads } };
  const go = (name: string, make: boolean): Ran => {
    if (!name) return no("Which branch?", make ? "For example: git switch -c payments" : "For example: git switch main");
    if (desk.merging) return no("You are in the middle of a merge. Finish it with a commit, or stop it: git merge --abort");
    if (make) {
      if (!/^[A-Za-z0-9][\w./-]{0,40}$/.test(name)) return no("A branch name is one word. Letters, numbers and small lines are fine.");
      if (desk.heads[name]) return no(`You already have a branch called ${name}.`, `Go there with: git switch ${name}`);
      return { repo, desk: { ...desk, on: name, heads: { ...desk.heads, [name]: head } }, out: [{ t: `Switched to a new branch '${name}'`, k: "good" }], did: "branch", branch: name };
    }
    if (name === desk.on) return say([{ t: `Already on '${name}'` }]);
    const local = desk.heads[name], id = local ?? desk.seen[name]; if (!id) return no(`There is no branch called ${name}.`, repo.heads[name] ? "Somebody pushed it just now. Get it with: git fetch" : `Make it with: git switch -c ${name}`);
    if (dirty) return no("You have changes that are not committed. They would get lost.", "Commit them first: git add . and then git commit");
    const f = filesAt(repo, id), stuck = inWay(f); if (stuck.length) return { repo, desk, out: stop(stuck) }; return { repo, desk: { ...desk, on: name, heads: { ...desk.heads, [name]: id }, files: { ...fresh, ...f }, index: f }, out: [{ t: `Switched to branch '${name}'`, k: "good" }, ...(repo.heads[name] && !contains(repo, id, repo.heads[name]) ? [{ t: `Others pushed to ${name} since you looked. Get it with: git pull`, k: "tip" as const }] : [])], did: "branch", branch: name };
  };

  switch (cmd) {
    case undefined: case "help": return say([["git status", "what did I change?"], ["git switch -c name", "make a branch and go there"], ["git switch name", "go to a branch"], ["git add file", "pick what goes into the next commit"], ["git commit -m \"text\"", "save it, with a reason"], ["git push", "show it to the team"], ["git pull", "get what the others pushed"], ["git merge name", "bring a branch into the one you are on"], ["git diff", "the lines that changed"], ["git log", "what happened so far"]].map(([a, b]) => ({ t: `${a.padEnd(24)}${b}` })));
    case "clone": case "init": return no("You already have the shop's repository on your desk.", "Look around with: ls");
    case "status": {
      const out: Out[] = [{ t: `On branch ${desk.on}` }];
      if (desk.merging) out.push({ t: `You are merging ${desk.from}.${broken.length ? " Some lines are still undecided:" : ""}`, k: "bad" }, ...files(broken).map(t => ({ t, k: "bad" as const })));
      if (staged.length) out.push({ t: "Goes into the next commit:" }, ...files(staged).map(t => ({ t, k: "good" as const })));
      const l = loose.filter(f => !broken.includes(f)); if (l.length) out.push({ t: "Changed, not picked yet:" }, ...files(l).map(t => ({ t, k: "bad" as const })), { t: `Pick it with: git add ${l[0]}`, k: "tip" });
      if (!staged.length && !loose.length && !desk.merging) { const up = desk.seen[desk.on]; out.push({ t: "Nothing to commit, everything is saved." }); if (head !== up && (desk.on !== "main" || up) && head !== desk.heads.main) out.push({ t: "Your team can't see your last commit yet: git push", k: "tip" }); }
      return say(out, { did: "status" });
    }
    case "switch": return go(rest[0], flags.includes("-c") || flags.includes("--create"));
    case "checkout": return desk.files[rest[0]] !== undefined ? git(repo, desk, `git restore ${rest[0]}`, me, at) : go(rest[0], flags.includes("-b"));
    case "branch": {
      if (rest[0]) return desk.heads[rest[0]] ? no(`You already have a branch called ${rest[0]}.`) : { repo, desk: { ...desk, heads: { ...desk.heads, [rest[0]]: head } }, out: [{ t: `Made ${rest[0]}. You are still on ${desk.on}.` }, { t: `Go there with: git switch ${rest[0]}`, k: "tip" }] };
      const far = Object.keys(desk.seen).filter(b => !desk.heads[b]); return say([...Object.keys(desk.heads).sort().map(b => ({ t: `${b === desk.on ? "*" : " "} ${b}`, k: b === desk.on ? "good" as const : undefined })), ...far.map(b => ({ t: `  origin/${b}`, k: "dim" as const }))]);
    }
    case "add": {
      const all = rest.includes(".") || flags.includes("-A") || flags.includes("--all"); if (!all && !rest.length) return no("Add what?", `For example: git add ${loose[0] ?? "."}`);
      const want = all ? loose : rest.map(f => f.replace(/^\.\//, "")), odd = want.find(f => desk.files[f] === undefined && now[f] === undefined); if (odd) return no(`There is no file called ${odd}.`, `Your files: ${Object.keys(desk.files).sort().join(", ")}`);
      const bad = want.find(f => desk.files[f] !== undefined && clash(desk.files[f])); if (bad) return no(`${bad} still has the lines with <<<<<<< in it.`, "Decide which version stays and delete those three marker lines.");
      const index = { ...desk.index }; for (const f of want) if (desk.files[f] === undefined) delete index[f]; else index[f] = desk.files[f];
      const n = changedFiles(now, index); return { repo, desk: { ...desk, index }, out: n.length || desk.merging ? [{ t: `Picked for the next commit: ${n.join(", ") || "everything"}`, k: "good" }] : [{ t: "Nothing has changed since your last commit." }], did: "add" };
    }
    case "commit": {
      const m = args.findIndex(a => /^-a?m$/.test(a)), all = flags.some(f => f === "-a" || f === "-am"), text = (m >= 0 ? args.slice(m + 1).join(" ") : desk.merging ? `Merge ${desk.from} into ${desk.on}` : "").trim();
      const d = all ? { ...desk, index: { ...desk.files } } : desk, s = changedFiles(now, d.index);
      if (Object.values(d.index).some(clash) || (desk.merging && broken.length)) return no(`${broken[0] ?? "A file"} still has the lines with <<<<<<< in it.`, "Decide which version stays, delete the marker lines, then: git add .");
      if (desk.merging && loose.length && !all) return no("The files you just fixed are not picked yet.", "Pick them with: git add .");
      if (!desk.merging && desk.on === "main") return no("Nobody commits straight to main. That is this team's rule, and most teams have it.", "Make a branch first: git switch -c your-branch");
      if (!s.length && !desk.merging) return no(loose.length ? "Nothing is picked for this commit." : "There is nothing new to commit.", loose.length ? `Pick your file first: git add ${loose[0]}` : undefined);
      if (!text) return no("A commit needs a message.", 'For example: git commit -m "Charge every order once"');
      const [r, id] = put(repo, d.index, desk.merging ? [head, desk.merging] : [head], me, text.slice(0, 200), at);
      return { repo: r, desk: { ...d, heads: { ...desk.heads, [desk.on]: id }, merging: undefined, from: undefined }, out: [{ t: `[${desk.on} ${short(id)}] ${text.slice(0, 200)}`, k: "good" }, { t: ` ${count(s.length, "file")} changed: ${s.join(", ")}`, k: "dim" }], did: "commit", branch: desk.on };
    }
    case "push": {
      const name = rest[1] ?? (rest[0] && rest[0] !== "origin" ? rest[0] : desk.on), id = desk.heads[name]; if (!id) return no(`You have no branch called ${name}.`);
      if (flags.some(f => /force|-f$/.test(f))) return no("Force would throw away what the others pushed. We don't do that here.", "Get their work first: git pull");
      const far = repo.heads[name]; if (far === id) return say([{ t: "Everything up to date. The others already have it." }]);
      if (far && !contains(repo, id, far)) return no(`Rejected. Somebody pushed to ${name} before you.`, "Get their work first: git pull");
      if (name !== "main" && id === desk.heads.main && !far) return no("There is no commit on this branch yet, so there is nothing to show.", 'First: git add and git commit -m "what you did"');
      const r = { ...repo, heads: { ...repo.heads, [name]: id } }; return { repo: r, desk: { ...desk, seen: { ...r.heads } }, out: [{ t: `${far ? `${short(far)}..${short(id)}` : "* [new branch]"}  ${name} -> ${name}` }, { t: name === "main" ? "main is updated for the whole team." : "Your team can see your branch now.", k: "good" }, ...(loose.length || staged.length ? [{ t: "You have changes that are not in a commit, so they stayed here.", k: "tip" as const }] : [])], did: "push", branch: name };
    }
    case "fetch": { const fresh = Object.keys(repo.heads).filter(b => repo.heads[b] !== desk.seen[b]); return { repo, desk: fetched, out: fresh.length ? fresh.map(b => ({ t: `new on origin/${b}` })) : [{ t: "Nothing new." }] }; }
    case "pull": {
      if (desk.merging) return no("You are in the middle of a merge. Finish it first, or stop it: git merge --abort");
      const name = rest[1] ?? (rest[0] && rest[0] !== "origin" ? rest[0] : desk.on), their = repo.heads[name], fresh = Object.keys(repo.heads).filter(b => b !== name && repo.heads[b] !== desk.seen[b]).map(b => ({ t: `new on origin/${b}`, k: "dim" as const }));
      if (!their) return { ...no(`Nobody has pushed ${name} yet, so there is nothing to pull.`, name === desk.on ? "To get the newest main into your branch: git pull origin main" : undefined), desk: fetched };
      const r = join(their, name, repo, fetched); return { ...r, out: [...fresh, ...r.out], did: r.did === "conflict" ? "conflict" : "pull" };
    }
    case "merge": {
      if (flags.includes("--abort")) { if (!desk.merging) return no("There is no merge to stop."); return { repo, desk: { ...land(head) }, out: [{ t: "Stopped. Everything is as it was before the merge." }] }; }
      if (desk.merging) return no("You are already merging. Finish it with a commit, or stop it: git merge --abort");
      const name = (rest[0] ?? "").replace(/^origin\//, ""); if (!name) return no("Merge which branch?", "For example: git merge payments");
      if (name === desk.on) return no(`You are on ${name}. Go to the branch that should receive the work first.`, "For example: git switch main");
      const id = rest[0].startsWith("origin/") ? desk.seen[name] : desk.heads[name] && (!desk.seen[name] || contains(repo, desk.heads[name], desk.seen[name])) ? desk.heads[name] : desk.seen[name] ?? desk.heads[name];
      if (!id) return no(`There is no branch called ${name} on your desk.`, repo.heads[name] ? "Somebody pushed it. Get it with: git pull" : `Branches you can see: ${[...new Set([...Object.keys(desk.heads), ...Object.keys(desk.seen)])].filter(b => b !== desk.on).join(", ")}`);
      const r = join(id, name, repo, desk); return r.desk.on === "main" && r.did === "merge" ? { ...r, out: [...r.out, { t: "Only on your desk so far. Share it with: git push", k: "tip" }] } : r;
    }
    case "log": return say(history(repo, head).slice(0, 12).flatMap(c => [{ t: `${short(c.id)}  ${c.text}`, k: undefined }, { t: `         ${c.name}`, k: "dim" as const }]));
    case "diff": { const l = rest[0] ? [rest[0]] : changedFiles(desk.index, desk.files); if (!l.length) return say([{ t: staged.length ? "Everything you changed is already picked for the commit." : "Nothing has changed." }]); return say(l.flatMap(f => [{ t: f }, ...diff(desk.index[f] ?? "", desk.files[f] ?? "").filter(x => x.k !== "same").slice(0, 40).map(x => ({ t: `${x.k === "plus" ? "+" : "-"} ${x.t}`, k: x.k === "plus" ? "good" as const : "bad" as const }))])); }
    case "restore": { const f = rest[0]; if (!f || desk.files[f] === undefined) return no("Restore which file?"); if (flags.includes("--staged")) return { repo, desk: { ...desk, index: { ...desk.index, [f]: now[f] } }, out: [{ t: `${f} is not picked any more.` }] }; const was = desk.index[f] ?? now[f]; return was === undefined ? no(`${f} was never committed, so there is nothing to go back to.`) : { repo, desk: { ...desk, files: { ...desk.files, [f]: was } }, out: [{ t: `${f} is back to how it was.` }] }; }
    default: { const n = near(cmd); return no(`git has no command called ${cmd}.`, n ? `Did you mean: git ${n}` : "See the ones you need today: git help"); }
  }
}
export function workingOn(repo: Repo, desk: Desk) { const now = filesAt(repo, desk.heads[desk.on]); return { staged: changedFiles(now, desk.index), loose: changedFiles(desk.index, desk.files), clash: Object.keys(desk.files).filter(f => clash(desk.files[f])) }; }
// where a branch began: back along its own commits until somebody else's, or a merge
export function fork(r: Repo, id: string) { const head = r.commits[id]; let c = head; while (c && c.parents.length === 1 && c.who === head.who) c = r.commits[c.parents[0]]; return c?.id === id ? undefined : c?.id; }
// What a beginner could type next, and why. build: from a new branch to pushed. merge: from there to main.
export function nextStep(r: Repo, d: Desk, mine: string, goal: "build" | "merge", waiting: string[] = []): { cmd: string; why: string } | null {
  const w = workingOn(r, d), file = w.loose[0], save = (): { cmd: string; why: string } | null =>
    w.clash.length ? { cmd: "git add .", why: `First open ${w.clash[0]} and decide which lines stay. Delete the three marker lines. Then say that it is solved.` }
      : d.merging ? w.loose.length ? { cmd: "git add .", why: "Say that the conflict is solved." } : { cmd: "git commit", why: "Finish the merge." }
        : w.staged.length ? { cmd: 'git commit -m "..."', why: "Save it, with a sentence your team understands. What did you do, and why?" } : file ? { cmd: `git add ${w.loose.length > 1 ? "." : file}`, why: `Pick what goes into the next save. You changed ${w.loose.join(" and ")}.` } : null;
  if (goal === "build") {
    if (d.on !== mine && !d.merging) return d.heads[mine] ? { cmd: `git switch ${mine}`, why: "Go back to your own branch." } : { cmd: `git switch -c ${mine}`, why: "Make your own branch. It is a copy of the shop where nothing you do can break the others." };
    return save() ?? (d.heads[mine] !== d.heads.main && r.heads[mine] !== d.heads[mine] ? { cmd: "git push", why: "Send your branch to the team, so they can read it." } : null);
  }
  if (d.merging) return save();
  if (d.on !== "main") { const s = d.heads[d.on] ? save() : null; if (s) return s; if (r.heads[d.on] !== d.heads[d.on] && d.heads[d.on] !== d.heads.main) return { cmd: "git push", why: "First show your branch to the team." }; return { cmd: "git switch main", why: "Go to main. That is the version of the whole team." }; }
  if (!contains(r, d.heads.main, r.heads.main)) return { cmd: "git pull", why: "Get what the others already merged." };
  if (d.heads.main !== r.heads.main) return { cmd: "git push", why: "Your main has something new. Share it with everybody." };
  const next = waiting.find(b => r.heads[b] && !contains(r, r.heads.main, r.heads[b])); if (!next) return null;
  return d.seen[next] === r.heads[next] ? { cmd: `git merge ${next}`, why: next === mine ? "Bring your own branch into main." : `Bring ${next} into main. Read it first.` } : { cmd: "git pull", why: `${next} is new. Get it on your desk.` };
}
