// A tiny imperative bridge so the narrated walkthrough can drive interactive pieces
// (select table cells, sort a column, open a note) exactly as a person would.

export type TableHandle = {
  sortBy: (columnKey: string | null, direction?: "asc" | "desc") => void;
  selectRows: (predicate: (row: (string | number | null)[]) => boolean, columnKeys: string[]) => void;
  clear: () => void;
  cellRect: (rowIndex: number, columnKey: string) => DOMRect | null;
  pin: () => void;
};

export const tables = new Map<string, TableHandle>();

export type ReaderHandle = {
  openExhibit: (exhibitId: string) => void;
  closeDrawer: () => void;
  openMentor: () => void;
  setTab: (tab: "case" | "board" | "debrief") => void;
  scrollToBlock: (blockId: string) => void;
  flash: (evidenceId: string) => void;
};

export const readers = new Map<string, ReaderHandle>();
