import { TICKET_BY_ID, type TicketId } from "../tech/content/tickets";
import { DOC_SPECS, type DocKind } from "../tech/content/program";
import type { WorkItem, WorkKind } from "./types";

// The engineering internship, as the company sees it: the twelve pieces of work an intern
// delivers over ten days, each with the day it is due and who reviews it. Everything else in
// the internship (films, cards, saying hello) is preparation and is left out of the numbers.

export type Rule = { kind: "merged"; ticket: TicketId } | { kind: "reviewed"; pr: number; ticket: TicketId } | { kind: "doc"; doc: DocKind; state: "approved" | "signed" | "submitted" };
export type ProgramItem = { id: string; day: number; kind: WorkKind; title?: string; reviewer: string; rule: Rule };

// Teammates in the internship map onto the company's own console members by id.
export const MEMBER_FOR_PERSON: Record<string, string> = { qubti: "m-qubti", swais: "m-swais", nsour: "m-nsour" };

export const PLAN: ProgramItem[] = [
  { id: "BAL-141", day: 1, kind: "bug", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-141" } },
  { id: "BAL-152", day: 2, kind: "bug", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-152" } },
  { id: "PR-57", day: 3, kind: "review", reviewer: "m-swais", rule: { kind: "reviewed", pr: 57, ticket: "PR-57" } },
  { id: "DOC-design", day: 4, kind: "document", title: "Design doc for Arabic search", reviewer: "mentor", rule: { kind: "doc", doc: "design", state: "approved" } },
  { id: "BAL-160", day: 5, kind: "feature", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-160" } },
  { id: "BAL-170", day: 6, kind: "feature", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-170" } },
  { id: "INC-7", day: 7, kind: "incident", reviewer: "mentor", rule: { kind: "merged", ticket: "INC-7" } },
  { id: "DOC-postmortem", day: 7, kind: "document", title: "Postmortem for INC-7", reviewer: "m-swais", rule: { kind: "doc", doc: "postmortem", state: "signed" } },
  { id: "BAL-181", day: 8, kind: "bug", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-181" } },
  { id: "BAL-188", day: 9, kind: "bug", reviewer: "mentor", rule: { kind: "merged", ticket: "BAL-188" } },
  { id: "DOC-release", day: 10, kind: "document", title: "Release notes", reviewer: "m-qubti", rule: { kind: "doc", doc: "release", state: "submitted" } },
  { id: "DOC-demo", day: 10, kind: "document", title: "Demo write up", reviewer: "m-swais", rule: { kind: "doc", doc: "demo", state: "submitted" } },
];

export const PROGRAM_DAYS = 10;
export const PROGRAM_NAME = "Engineering virtual internship";
export const INTERNSHIP_URL = "/dev/tech-internship";

const ticketReviewer = (t: TicketId) => MEMBER_FOR_PERSON[TICKET_BY_ID[t].from] ?? "mentor";

export const PROGRAM_ITEMS: WorkItem[] = PLAN.map(p => {
  if (p.rule.kind === "doc") {
    const spec = DOC_SPECS[p.rule.doc];
    return { id: p.id, title: p.title ?? spec.title, kind: p.kind, day: p.day, reviewer: p.reviewer, brief: `${spec.owner}. Sections: ${spec.sections.map(s => s.label.toLowerCase()).join(", ")}.`, acceptance: [], source: "program", assigned: "all" };
  }
  const t = TICKET_BY_ID[p.rule.ticket];
  return {
    id: p.id, title: t.title, kind: p.kind, day: p.day,
    reviewer: p.kind === "review" ? p.reviewer : ticketReviewer(p.rule.ticket),
    brief: t.report.join(" "), acceptance: t.acceptance ?? [], source: "program", assigned: "all",
  };
});
