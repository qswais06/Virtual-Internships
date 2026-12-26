// A small imperative bridge so the narrated walkthroughs can drive the code workspace and
// the preview exactly as a person would: open a file, select lines, run tests, type.

export type RightTab = "preview" | "tests" | "docs" | "mentor";

export type CodeHandle = {
  open: (path: string, line?: number) => void;
  select: (path: string, from: number, to: number) => void;
  tab: (tab: RightTab) => void;
  search: (query: string) => void;
  run: () => Promise<void>;
  current: () => string;
};

export type PreviewDrive = { query?: string; clock?: string; network?: "fast" | "slow"; page?: "internships" | "premium"; inspect?: string; share?: boolean };

export type PreviewHandle = {
  page: (page: "internships" | "premium") => void;
  openApply: (listingId: string) => void;
  phone: (text: string) => void;
  submit: () => void;
  query: (text: string) => void;
  drive: (d: PreviewDrive) => void;
};

export const codeHandle: { current: CodeHandle | null } = { current: null };
export const previewHandle: { current: PreviewHandle | null } = { current: null };
