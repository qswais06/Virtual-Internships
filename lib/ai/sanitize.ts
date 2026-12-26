// Deterministic sanitizer for AI-GENERATED text ONLY. The model (and our deterministic mock
// fallbacks) reach for em/en dashes and hyphen "bullets" that read as machine-written and look
// unpolished in student/employer copy. This strips them down to plain, professional punctuation.
// Pure + dependency-free, so it runs server- or client-side and is unit-testable without the SDK.
//
// SCOPE — call this ONLY on model output (lib/anthropic.ts) and our mock return boundaries.
// NEVER run it on request bodies, the student's saved CV `data`, or any onChange path: text the
// user typed themselves is theirs and must pass through untouched.
//
// Non-mangle guarantee: phone numbers (079-123-4567), URLs/slugs (my-site.com/a-b), emails,
// ISO-ish dates (2024-06) and hyphenated proper names (Al-Hussein, Coca-Cola — capitalised
// after the hyphen) all survive. Hyphenated lowercase COMPOUNDS ("full-time", "evidence-based")
// are split into separate words per the founder's copy rule (2026-07-17): no hyphens in
// generated prose. Numeric and date RANGES are normalised BEFORE the clause-joiner rules run,
// so "2019-2023" keeps its hyphen and "Jun 2023 – Present" becomes "Jun 2023 to Present"
// rather than losing meaning. The one accepted tradeoff is a spaced arithmetic minus
// ("5 - 3" → "5, 3"), which is vanishingly rare in CV prose.

// True when the whitespace-delimited token around [start, end) looks like a URL, email, path,
// or code-ish identifier — the R7 compound splitter must never touch those.
function tokenIsTechnical(s: string, start: number, end: number): boolean {
  let lo = start;
  while (lo > 0 && !/\s/.test(s[lo - 1])) lo--;
  let hi = end;
  while (hi < s.length && !/\s/.test(s[hi])) hi++;
  return /[./@:_\\]|www|http/i.test(s.slice(lo, hi));
}

export function sanitizeAiText(s: string): string {
  if (typeof s !== "string" || !s) return s;
  if (!/[-–—•·]/.test(s)) return s; // fast path: no dash or list-marker character to touch

  return (
    s
      // R1 — numeric ranges keep a plain hyphen: "2019–2023" / "2019 - 2023" / "3 – 5" → "N-N".
      .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2")
      .replace(/(\d)\s+-\s+(\d)/g, "$1-$2")
      // R2a — a month(-year) range becomes "to": "Jun 2023 – Present", "May 2022 - May 2023".
      .replace(
        /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(?:\s+(?:19|20)\d{2})?)\s*[–—-]\s*(?=(?:19|20)\d{2}\b|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|present\b|now\b|current\b|today\b)/gi,
        "$1 to ",
      )
      // R2b — "year → Present/Now/Current/Today" (a year range like 2019-2023 stays a hyphen).
      .replace(/((?:19|20)\d{2})\s*[–—-]\s*(?=present\b|now\b|current\b|today\b)/gi, "$1 to ")
      // R5 — leading list markers at the start of the string or any line (before the joiner rules
      // so a marker after a newline isn't swallowed by R4's whitespace match).
      .replace(/(^|\n)[ \t]*[-–—•·]\s+/g, "$1")
      // R3 — any remaining em/en dash is a clause joiner → comma.
      .replace(/\s*[–—]\s*/g, ", ")
      // R4 — an ASCII hyphen with whitespace on BOTH sides is a joiner → comma.
      .replace(/\s+-\s+/g, ", ")
      // R7 — lowercase compound words lose their hyphen ("evidence-based" → "evidence based").
      // Guards: proper names keep theirs (Al-Hussein — uppercase after the hyphen never matches),
      // numbers/dates/phones keep theirs (digits never match), and URL/email/path/identifier
      // tokens are skipped entirely.
      .replace(/([a-z])-([a-z])/g, (m, a: string, b: string, offset: number, whole: string) =>
        tokenIsTechnical(whole, offset, offset + m.length) ? m : `${a} ${b}`)
      // R6 — tidy the artefacts the rules above can produce.
      .replace(/\s+,/g, ",")
      .replace(/,\s*,/g, ",")
      .replace(/,\s*\./g, ".")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
  );
}

// Deep-walk a parsed JSON value and sanitize STRING LEAVES only — numbers, booleans, null, and
// object keys are left exactly as-is. Used on every model JSON response (parseJson) and on our
// mock returns so structure (grades, scores, ids) can never be corrupted, only prose cleaned.
export function sanitizeAiJson<T>(value: T): T {
  if (typeof value === "string") return sanitizeAiText(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => sanitizeAiJson(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = sanitizeAiJson(v);
    return out as T;
  }
  return value;
}
