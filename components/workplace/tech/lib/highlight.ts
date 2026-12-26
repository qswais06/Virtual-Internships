// A small syntax highlighter for the editor and diffs: JavaScript, JSON and Markdown.
// Line based, with block comments and template strings carried across lines.

export type TokenKind = "kw" | "str" | "num" | "com" | "fn" | "lit" | "regex" | "head" | "code" | "bullet" | "plain";
export type Token = { k: TokenKind; s: string };

const KEYWORDS = new Set(["import", "export", "from", "const", "let", "var", "function", "return", "if", "else", "for", "while", "do", "switch", "case", "break", "continue", "new", "class", "extends", "async", "await", "try", "catch", "finally", "throw", "typeof", "instanceof", "in", "of", "default", "delete", "void", "yield", "this", "super", "as"]);
const LITERALS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"]);
const REGEX_BEFORE = /[(,=:[!&|?{};+\-*%<>~^]$|^$|\breturn$|\btypeof$/;

export function langOf(path: string): "js" | "json" | "md" | "text" {
  if (/\.(m?js|ts)$/.test(path)) return "js";
  if (/\.json$/.test(path)) return "json";
  if (/\.md$/.test(path)) return "md";
  return "text";
}

function markdownLine(line: string): Token[] {
  if (/^#{1,6}\s/.test(line)) return [{ k: "head", s: line }];
  const out: Token[] = [];
  const bullet = line.match(/^(\s*)([-*]|\d+\.)(\s)/);
  let rest = line;
  if (bullet) { out.push({ k: "plain", s: bullet[1] }, { k: "bullet", s: bullet[2] }, { k: "plain", s: bullet[3] }); rest = line.slice(bullet[0].length); }
  const parts = rest.split(/(`[^`]*`)/);
  for (const p of parts) if (p) out.push({ k: p.startsWith("`") && p.endsWith("`") && p.length > 1 ? "code" : "plain", s: p });
  return out;
}

export function highlight(code: string, lang: "js" | "json" | "md" | "text"): Token[][] {
  const lines = code.split("\n");
  if (lang === "md") return lines.map(markdownLine);
  if (lang === "text") return lines.map(l => [{ k: "plain", s: l }]);
  const out: Token[][] = [];
  let state: null | "block" | "template" = null;
  for (const line of lines) {
    const toks: Token[] = [];
    let i = 0;
    const push = (k: TokenKind, s: string) => { if (!s) return; const last = toks[toks.length - 1]; if (last && last.k === k) last.s += s; else toks.push({ k, s }); };
    const prevSignificant = () => { for (let t = toks.length - 1; t >= 0; t--) { const s = toks[t].s.trimEnd(); if (s) return toks[t].k === "kw" ? s.split(/\s+/).pop() ?? "" : s.slice(-1); } return ""; };
    while (i < line.length) {
      if (state === "block") {
        const end = line.indexOf("*/", i);
        if (end < 0) { push("com", line.slice(i)); i = line.length; } else { push("com", line.slice(i, end + 2)); i = end + 2; state = null; }
        continue;
      }
      if (state === "template") {
        let j = i;
        while (j < line.length && line[j] !== "`") j += line[j] === "\\" ? 2 : 1;
        if (j >= line.length) { push("str", line.slice(i)); i = line.length; } else { push("str", line.slice(i, j + 1)); i = j + 1; state = null; }
        continue;
      }
      const c = line[i], rest = line.slice(i);
      if (rest.startsWith("//")) { push("com", rest); break; }
      if (rest.startsWith("/*")) { state = "block"; push("com", "/*"); i += 2; continue; }
      if (c === "\"" || c === "'") {
        let j = i + 1;
        while (j < line.length && line[j] !== c) j += line[j] === "\\" ? 2 : 1;
        push("str", line.slice(i, j + 1)); i = j + 1; continue;
      }
      if (c === "`") { state = "template"; push("str", "`"); i += 1; continue; }
      if (c === "/" && lang === "js" && REGEX_BEFORE.test(prevSignificant())) {
        let j = i + 1, inClass = false;
        while (j < line.length && (line[j] !== "/" || inClass)) { if (line[j] === "\\") j++; else if (line[j] === "[") inClass = true; else if (line[j] === "]") inClass = false; j++; }
        if (j < line.length) { j++; while (j < line.length && /[a-z]/.test(line[j])) j++; push("regex", line.slice(i, j)); i = j; continue; }
      }
      const num = rest.match(/^(0x[0-9a-fA-F]+|\d[\d_]*(\.\d+)?(e[+-]?\d+)?)/);
      if (num && !/[\w$]/.test(line[i - 1] ?? "")) { push("num", num[0]); i += num[0].length; continue; }
      const word = rest.match(/^[A-Za-z_$][\w$]*/);
      if (word) {
        const w = word[0];
        const next = line.slice(i + w.length).trimStart();
        push(KEYWORDS.has(w) ? "kw" : LITERALS.has(w) ? "lit" : next.startsWith("(") ? "fn" : "plain", w);
        i += w.length; continue;
      }
      push("plain", c); i++;
    }
    out.push(toks);
  }
  return out;
}
