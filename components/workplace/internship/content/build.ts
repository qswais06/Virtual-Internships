import type { Block, Column, Exhibit, Section } from "../types";

// Small authoring helpers. Block ids are positional ("story.3"), so editing a section's
// order invalidates saved highlights in that section; highlights also keep their quote,
// which lets the reader re-anchor them when an id still exists but offsets have shifted.

type Draft = string | { quote: string; by: string } | { sub: string };

export function section(id: string, title: string, parts: Draft[]): Section {
  return {
    id,
    title,
    blocks: parts.map((part, i): Block => {
      const blockId = `${id}.${i + 1}`;
      if (typeof part === "string") return { id: blockId, type: "p", text: part };
      if ("sub" in part) return { id: blockId, type: "sub", text: part.sub };
      return { id: blockId, type: "quote", text: part.quote, by: part.by };
    }),
  };
}

export function textBlocks(prefix: string, parts: Draft[]): Block[] {
  return section(prefix, "", parts).blocks;
}

export const q = (quote: string, by: string) => ({ quote, by });
export const sub = (text: string) => ({ sub: text });

export function col(key: string, label: string, format: Column["format"] = "int", wide = false): Column {
  return { key, label, format, wide };
}

export function exhibitNumbering(exhibits: Exhibit[]): Exhibit[] {
  return exhibits.map((e, i) => ({ ...e, number: e.number || String(i + 1) }));
}
