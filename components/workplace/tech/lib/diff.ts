import type { Files } from "../content/repo";

// Line diffs for pull requests and history, and a three way merge for "pull main".
// Files here are small (under a few hundred lines), so a plain LCS table is fast enough.

export type DiffLine = { kind: "same" | "add" | "del"; old?: number; new?: number; text: string };
export type Hunk = { oldStart: number; newStart: number; lines: DiffLine[] };

const split = (text: string | null | undefined) => {
  if (!text) return [];
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
};

// Pairs of matching line indexes (a, b), in order, from a longest common subsequence.
function matches(a: string[], b: string[]): [number, number][] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const n = endA - start, m = endB - start;
  const pairs: [number, number][] = [];
  for (let i = 0; i < start; i++) pairs.push([i, i]);
  if (n > 0 && m > 0) {
    const table = new Uint32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      table[i * (m + 1) + j] = a[start + i] === b[start + j] ? table[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(table[(i + 1) * (m + 1) + j], table[i * (m + 1) + j + 1]);
    }
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[start + i] === b[start + j]) { pairs.push([start + i, start + j]); i++; j++; }
      else if (table[(i + 1) * (m + 1) + j] >= table[i * (m + 1) + j + 1]) i++;
      else j++;
    }
  }
  for (let k = 0; k < a.length - endA; k++) pairs.push([endA + k, endB + k]);
  return pairs;
}

export function diffLines(before: string | null | undefined, after: string | null | undefined): DiffLine[] {
  const a = split(before), b = split(after);
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  for (const [mi, mj] of [...matches(a, b), [a.length, b.length] as [number, number]]) {
    while (i < mi) { out.push({ kind: "del", old: i + 1, text: a[i] }); i++; }
    while (j < mj) { out.push({ kind: "add", new: j + 1, text: b[j] }); j++; }
    if (mi < a.length && mj < b.length) { out.push({ kind: "same", old: mi + 1, new: mj + 1, text: a[mi] }); i = mi + 1; j = mj + 1; }
  }
  return out;
}

export function hunks(lines: DiffLine[], context = 3): Hunk[] {
  const changed = lines.map((l, i) => (l.kind !== "same" ? i : -1)).filter(i => i >= 0);
  if (!changed.length) return [];
  const ranges: [number, number][] = [];
  for (const i of changed) {
    const lo = Math.max(0, i - context), hi = Math.min(lines.length - 1, i + context);
    const last = ranges[ranges.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi); else ranges.push([lo, hi]);
  }
  return ranges.map(([lo, hi]) => {
    const slice = lines.slice(lo, hi + 1);
    const first = slice.find(l => l.old !== undefined), firstNew = slice.find(l => l.new !== undefined);
    return { oldStart: first?.old ?? 0, newStart: firstNew?.new ?? 0, lines: slice };
  });
}

export function stats(before: string | null | undefined, after: string | null | undefined) {
  const lines = diffLines(before, after);
  return { add: lines.filter(l => l.kind === "add").length, del: lines.filter(l => l.kind === "del").length };
}

export function changedPaths(base: Files, work: Files): string[] {
  const paths = new Set([...Object.keys(base), ...Object.keys(work)]);
  return [...paths].filter(p => base[p] !== work[p]).sort();
}

// Three way merge of one file. Returns the merged text and how many conflicts it marked.
export function merge3(base: string, ours: string, theirs: string, labels = { ours: "your branch", theirs: "main" }): { text: string; conflicts: number } {
  if (ours === theirs) return { text: ours, conflicts: 0 };
  if (ours === base) return { text: theirs, conflicts: 0 };
  if (theirs === base) return { text: ours, conflicts: 0 };
  const b = split(base), o = split(ours), t = split(theirs);
  const mo = new Array<number>(b.length).fill(-1), mt = new Array<number>(b.length).fill(-1);
  for (const [i, j] of matches(b, o)) mo[i] = j;
  for (const [i, j] of matches(b, t)) mt[i] = j;
  const out: string[] = [];
  let conflicts = 0, i = 0, oi = 0, ti = 0;
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((v, k) => v === y[k]);
  while (true) {
    let k = i;
    while (k < b.length && !(mo[k] >= oi && mt[k] >= ti)) k++;
    const ko = k < b.length ? mo[k] : o.length, kt = k < b.length ? mt[k] : t.length;
    const baseChunk = b.slice(i, k), ourChunk = o.slice(oi, ko), theirChunk = t.slice(ti, kt);
    if (baseChunk.length || ourChunk.length || theirChunk.length) {
      const oursChanged = !same(baseChunk, ourChunk), theirsChanged = !same(baseChunk, theirChunk);
      if (!oursChanged) out.push(...theirChunk);
      else if (!theirsChanged || same(ourChunk, theirChunk)) out.push(...ourChunk);
      else { conflicts++; out.push(`<<<<<<< ${labels.ours}`, ...ourChunk, "=======", ...theirChunk, `>>>>>>> ${labels.theirs}`); }
    }
    if (k >= b.length) break;
    out.push(b[k]);
    i = k + 1; oi = ko + 1; ti = kt + 1;
  }
  return { text: out.join("\n") + "\n", conflicts };
}

export const hasConflictMarkers = (text: string) => /^(<<<<<<<|=======|>>>>>>>)( |$)/m.test(text);
