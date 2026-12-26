import type { Files } from "../content/repo";

// Inspect in the preview: from something on screen to the function that made it, with the
// exact input it was given, and a test that starts from that input. Also the small helpers
// that put a test into a test file.

export type InspectArg = { name: string; value: unknown };
export type Inspected = {
  id: string;
  fn: string;
  file: string;
  call: string;
  args: InspectArg[];
  result?: unknown;
  error?: string;
  note?: string;
  test?: { path: string; name: string; expect: string; placeholder: string; imports: { name: string; from: string }[]; create?: string };
};

const IDENT = /^[A-Za-z_$][\w$]*$/;

// A value written as JavaScript, the way you'd type it in a test.
export function literal(value: unknown, depth = 0): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return `new Date(${JSON.stringify(isoAmman(value))})`;
  if (Array.isArray(value)) return depth > 2 ? "[...]" : `[${value.slice(0, 8).map(v => literal(v, depth + 1)).join(", ")}${value.length > 8 ? ", ..." : ""}]`;
  if (typeof value === "object") {
    if (depth > 2) return "{...}";
    const parts = Object.entries(value as Record<string, unknown>).map(([k, v]) => `${IDENT.test(k) ? k : JSON.stringify(k)}: ${literal(v, depth + 1)}`);
    return parts.length ? `{ ${parts.join(", ")} }` : "{}";
  }
  return String(value);
}

// The preview's clock is Amman time; keep the offset in what the intern sees.
export const isoAmman = (d: Date) => {
  const t = new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 19);
  return `${t}+03:00`;
};

// Where a function or constant is defined in a file, as a line number (0 when it isn't).
export function findDef(source: string | undefined, name: string): number {
  if (!source || !/^[A-Za-z_$][\w$]*$/.test(name)) return 0;
  const lines = source.split("\n");
  const def = new RegExp(`^\\s*(export\\s+)?(async\\s+)?function\\s*\\*?\\s*${name.replace(/\$/g, "\\$")}\\b|^\\s*(export\\s+)?(const|let|var)\\s+${name.replace(/\$/g, "\\$")}\\b`);
  const i = lines.findIndex(l => def.test(l));
  return i + 1;
}

export const lineOf = (source: string | undefined, name: string) => findDef(source, name) || 1;

// The file an import points at, the way the sandbox resolves it.
export function resolveImport(from: string, spec: string, files: Files): string {
  const parts = from.split("/");
  parts.pop();
  for (const seg of spec.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop(); else parts.push(seg);
  }
  const path = parts.join("/");
  return files[path] !== undefined ? path : files[`${path}.js`] !== undefined ? `${path}.js` : path;
}

export function lineContaining(source: string | undefined, text: string): number {
  if (!source) return 1;
  const i = source.split("\n").findIndex(l => l.includes(text));
  return i >= 0 ? i + 1 : 1;
}

// The test Inspect writes: the exact call, and a placeholder the intern replaces with what
// should happen. The placeholder fails on purpose, so the first run is red.
export function testCode(item: Inspected): string | null {
  const t = item.test;
  if (!t) return null;
  const today = item.error ? `threw ${item.error.split("\n")[0]}` : `returned ${literal(item.result)}`;
  return `  it(${JSON.stringify(t.name)}, () => {\n    // In the app today, this ${today}.\n    ${t.expect}(${JSON.stringify(t.placeholder)});\n  });`;
}

// Adds an import for a name, unless the file already imports it.
export function ensureImport(content: string, name: string, from: string): string {
  const imports = [...content.matchAll(/^import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?\s*$/gm)];
  if (imports.some(m => m[1].split(",").map(x => x.trim().split(/\s+as\s+/).pop()).includes(name))) return content;
  const same = imports.find(m => m[2] === from);
  if (same) {
    const names = same[1].split(",").map(x => x.trim()).filter(Boolean);
    return content.replace(same[0], `import { ${[...names, name].join(", ")} } from "${from}";`);
  }
  const last = imports[imports.length - 1];
  if (!last) return `import { ${name} } from "${from}";\n${content}`;
  const at = (last.index ?? 0) + last[0].length;
  return `${content.slice(0, at)}\nimport { ${name} } from "${from}";${content.slice(at)}`;
}

// Puts an it block at the end of the file's last describe, and says on which line it starts.
export function addTest(content: string, block: string): { content: string; line: number } {
  const first = block.split("\n")[0].trim();
  const existing = content.split("\n").findIndex(l => l.trim() === first);
  if (existing >= 0) return { content, line: existing + 1 };
  const at = content.lastIndexOf("\n});");
  if (at < 0) {
    const next = `${content.replace(/\s*$/, "")}\n\n${block}\n`;
    return { content: next, line: next.split("\n").length - block.split("\n").length };
  }
  const before = content.slice(0, at);
  const gap = before.trimEnd().endsWith("{") ? "\n" : "\n\n";
  const head = `${before}${gap}`;
  return { content: `${head}${block}${content.slice(at)}`, line: head.split("\n").length };
}

export const emptyTestFile = (describe: string, imports: { name: string; from: string }[]) => {
  const byModule = new Map<string, string[]>();
  for (const i of imports) byModule.set(i.from, [...(byModule.get(i.from) ?? []), i.name]);
  return `import { describe, it, expect } from "vitest";\n${[...byModule].map(([from, names]) => `import { ${names.join(", ")} } from "${from}";`).join("\n")}\n\ndescribe(${JSON.stringify(describe)}, () => {\n});\n`;
};

export const hasFile = (files: Files, path: string) => files[path] !== undefined;
