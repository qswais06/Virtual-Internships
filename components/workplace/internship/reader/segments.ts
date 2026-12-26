import type { HighlightColor } from "../types";

// Pure text segmentation for highlights and exhibit links, kept separate so it can be unit tested.

export type Mark = { id: string; start: number; end: number; color: HighlightColor; quote: string };
export type Segment = { start: number; end: number; text: string; marks: Mark[]; exhibit?: string };

const EXHIBIT_REF = /Exhibits? (\d+|R\d+)/g;

// Re-anchors a mark whose stored offsets no longer match its quote (for example after an
// authoring edit). Returns null when the quote cannot be found, so the note stays orphaned
// in the notebook instead of highlighting the wrong words.
export function resolveMark(text: string, mark: Mark): Mark | null {
  if (mark.start >= 0 && mark.end <= text.length && text.slice(mark.start, mark.end) === mark.quote) return mark;
  if (!mark.quote) return null;
  const at = text.indexOf(mark.quote);
  return at === -1 ? null : { ...mark, start: at, end: at + mark.quote.length };
}

export function segmentText(text: string, marks: Mark[], linkExhibits = true): Segment[] {
  const resolved = marks.map(m => resolveMark(text, m)).filter((m): m is Mark => Boolean(m) && m!.end > m!.start);
  const links: { start: number; end: number; number: string }[] = [];
  if (linkExhibits) {
    for (const match of text.matchAll(EXHIBIT_REF)) links.push({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, number: match[1] });
  }
  const cuts = new Set<number>([0, text.length]);
  for (const m of resolved) { cuts.add(m.start); cuts.add(m.end); }
  for (const l of links) { cuts.add(l.start); cuts.add(l.end); }
  const points = [...cuts].sort((a, b) => a - b);
  const segments: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i], end = points[i + 1];
    if (end <= start) continue;
    const covering = resolved.filter(m => m.start <= start && m.end >= end);
    const link = links.find(l => l.start <= start && l.end >= end);
    segments.push({ start, end, text: text.slice(start, end), marks: covering, exhibit: link?.number });
  }
  return segments;
}

// Character offset of a DOM position inside a block element: the length of the text between
// the block's start and the position. Works across nested highlight spans.
export function offsetWithin(block: Element, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(block);
  range.setEnd(node, offset);
  return range.toString().length;
}

// Rectangle of a character range inside a block, used by the walkthrough cursor.
export function rangeRect(block: Element, start: number, end: number): DOMRect | null {
  return textRange(block, start, end)?.getBoundingClientRect() ?? null;
}

// First and last line boxes of a character range, so the cursor can sweep along wrapped text.
export function rangeEnds(block: Element, start: number, end: number): { first: DOMRect; last: DOMRect } | null {
  const rects = textRange(block, start, end)?.getClientRects();
  if (!rects?.length) return null;
  return { first: rects[0], last: rects[rects.length - 1] };
}

function textRange(block: Element, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let pos = 0, startNode: Text | null = null, startOffset = 0, endNode: Text | null = null, endOffset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const len = node.data.length;
    if (!startNode && start <= pos + len) { startNode = node; startOffset = start - pos; }
    if (startNode && end <= pos + len) { endNode = node; endOffset = end - pos; break; }
    pos += len;
  }
  if (!startNode || !endNode) return null;
  const range = document.createRange();
  range.setStart(startNode, Math.max(0, startOffset));
  range.setEnd(endNode, Math.max(0, endOffset));
  return range;
}
