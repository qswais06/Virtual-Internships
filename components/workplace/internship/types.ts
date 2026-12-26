// Shared types for the SWAT operations internship (local preview at /dev/workplace).
// Content files under ./content are authored fiction; nothing here is a real business record.

export type CaseId = "olive" | "cedar" | "saleh" | "sitti" | "sukkar" | "layali";
export type DocId = CaseId | "brief";

export type HighlightColor = "problem" | "strength" | "number" | "question";
export type Category = "operations" | "finance" | "marketing" | "customer" | "people";

export type Block =
  | { id: string; type: "p"; text: string }
  | { id: string; type: "quote"; text: string; by: string }
  | { id: string; type: "sub"; text: string };

export type Section = { id: string; title: string; blocks: Block[] };

export type CellFormat = "int" | "dec1" | "dec2" | "jod" | "jod2" | "pct" | "text";
export type Column = { key: string; label: string; format: CellFormat; wide?: boolean };
export type Cell = string | number | null;

export type ChartSpec = { type: "line" | "bar"; x: string; series: string[]; label?: string; stacked?: boolean };

type ExhibitBase = { id: string; number: string; title: string; source: string; intro?: string };
export type TableExhibit = ExhibitBase & { kind: "table"; columns: Column[]; rows: Cell[][]; notes?: string[]; chart?: ChartSpec };
export type TextExhibit = ExhibitBase & { kind: "text"; blocks: Block[] };
export type ReviewsExhibit = ExhibitBase & { kind: "reviews"; items: { id: string; author: string; rating: number; when: string; text: string }[] };
export type ChatExhibit = ExhibitBase & { kind: "chat"; people: string[]; right?: string[]; messages: { id: string; from: string; time: string; text: string }[] };
export type FlowExhibit = ExhibitBase & { kind: "flow"; steps: { id: string; label: string; who: string; time?: string }[]; gap?: { from: number; to: number; label: string }; note?: string };
export type Exhibit = TableExhibit | TextExhibit | ReviewsExhibit | ChatExhibit | FlowExhibit;

export type Requestable = {
  id: string;
  title: string;
  from: "owner" | "ops";
  describe: string;
  keywords: string[];
  reply: string;
  delay: "minutes" | "nextDay";
  exhibit?: Exhibit;
};

export type TeachingNote = {
  coreIssue: string;
  primary: Category;
  secondary: Category[];
  evidence: string[];
  traps: string[];
  unknowns: string[];
  kpis: string[];
  readiness: string;
  conflicts?: string;
  recommendation: "nominate" | "conditional" | "hold";
};

export type Person = { name: string; role: string; voice: string };

export type CaseStudy = {
  id: CaseId;
  number: string;
  name: string;
  title: string;
  kind: string;
  area: string;
  teaser: string;
  arrivesDay: number;
  readingMinutes: number;
  owner: Person;
  facts: { label: string; value: string }[];
  cover: { scene: "bakery" | "cafe" | "falafel" | "kitchen" | "knafeh" | "guesthouse"; tint: string; accent: string };
  sections: Section[];
  exhibits: Exhibit[];
  requestables: Requestable[];
  teaching: TeachingNote;
};

export type ReadingDoc = {
  id: DocId;
  number: string;
  title: string;
  subtitle: string;
  sections: Section[];
  exhibits: Exhibit[];
};

// ── Applicants and leads (week two)
export type Family = "numbers" | "content" | "tech" | "ops" | "people";
export type Slot = "SunAM" | "SunPM" | "MonAM" | "MonPM" | "TueAM" | "TuePM" | "WedAM" | "WedPM" | "ThuAM" | "ThuPM";

export type Applicant = {
  id: string;
  name: string;
  gender: "F" | "M";
  university: string;
  uniShort: string;
  major: string;
  year: string;
  lives: string;
  family: Family;
  second: Family;
  skills: string[];
  headline: string;
  slots: Slot[];
  hours: number;
  filming: boolean;
  team?: string;
  answers: { role: string; fixed: string; availability: string; experience: string };
  microTask: { place: string; count: string; busiest: string; lines: string[] };
  cv: {
    education: string[];
    experience: { title: string; org: string; when: string; points: string[] }[];
    projects: { title: string; points: string[] }[];
    languages: string;
    tools: string;
  };
  screenNote: string;
};

export type Lead = {
  id: string;
  name: string;
  title: string;
  headline: string;
  background: string;
  strengths: string[];
  audience: string;
  touchpoints: string;
  styleNote: string;
  interview: { q: string; a: string }[];
  reference: string;
  disclosures: string;
};

export type SquadRole = "coordinator" | "data" | "liaison" | "build" | "story";
