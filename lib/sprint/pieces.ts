// A reply is spoken in small pieces, about a breath each, so the first words come quickly and the
// next piece is ready when one ends. The page and the server cut it in the same way, and a piece
// never changes when more of the reply is written.
const breath = (s: string, room: number) => {
  const part = s.slice(0, room), comma = part.lastIndexOf(", "); if (comma >= 12) return comma + 1;
  return Math.max(-1, ...[...part.matchAll(/ (?=(?:and|but|because|so|or|when|while|then|if) )/g)].map(m => m.index).filter(i => i >= 24));
};
export function pieces(text: string): string[] {
  const out: string[] = [];
  const add = (s: string) => { if (out.length && (out.at(-1)!.length < (out.length === 1 ? 8 : 12) || s.length < 14)) out[out.length - 1] += ` ${s}`; else out.push(s); };
  for (const raw of text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*["')]*\s*/g) ?? []) {
    let s = raw.trim();
    while (s.length > 72) { const cut = breath(s, 64); if (cut < 12 || s.length - cut < 16) break; add(s.slice(0, cut)); s = s.slice(cut + 1); }
    if (s) add(s);
  }
  return out;
}
