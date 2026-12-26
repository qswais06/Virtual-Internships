import type { Block, CaseId, DocId, Exhibit } from "../types";
import { CASE_BY_ID, docById } from "../content/program";

// Every highlightable block of a document (narrative and exhibits), keyed by block id.

function blocks(list: Block[], into: Map<string, string>) { for (const b of list) into.set(b.id, b.text); }

export function exhibitTexts(e: Exhibit, into: Map<string, string>) {
  if (e.kind === "text") blocks(e.blocks, into);
  if (e.kind === "reviews") e.items.forEach(i => into.set(i.id, i.text));
  if (e.kind === "chat") e.messages.forEach(m => into.set(m.id, m.text));
  if (e.kind === "flow" && e.note) into.set(`${e.id}.note`, e.note);
  if (e.kind === "table" && e.intro) into.set(`${e.id}.intro`, e.intro);
}

export function receivedExhibits(doc: DocId, received: string[]): Exhibit[] {
  if (doc === "brief") return [];
  return CASE_BY_ID[doc as CaseId].requestables.filter(r => r.exhibit && received.includes(r.id)).map(r => r.exhibit!);
}

export function docTexts(doc: DocId, received: string[] = []): Map<string, string> {
  const d = docById(doc);
  const map = new Map<string, string>();
  d.sections.forEach(s => blocks(s.blocks, map));
  [...d.exhibits, ...receivedExhibits(doc, received)].forEach(e => exhibitTexts(e, map));
  return map;
}
