import { CASES, CASE_BY_ID, DAYS, caseArrived, type View } from "./content/program";
import type { CaseId } from "./types";

// Pages of the SWAT internship the help agent can open, as short route strings. Shared by the
// browser (to navigate) and the server (to check the agent only names pages that exist).

const isCase = (v: string): v is CaseId => v in CASE_BY_ID;

export function swatRoutes(day: number): string {
  const cases = CASES.filter(c => caseArrived(c.id, day)).map(c => `${c.id} = ${c.name} (exhibits ${c.exhibits.map(e => `${e.number} ${e.title}`).join("; ")})`);
  return [
    "today: the day's tasks, the brief and the end of day update",
    "library: all case files",
    "brief: the program brief as cards; doc:brief opens it as a document",
    "doc:<case id> opens a case; doc:<case id>#<exhibit number> opens it on that exhibit",
    "messages, messages:qubti, messages:manager, messages:owner-<case id>",
    "shortlist, squads, squads:<case id>, leads, kickoff, kickoff:<case id>, final, mywork",
    `Cases available so far: ${cases.join(" | ")}`,
  ].join("\n");
}

export function parseSwatRoute(route: string): View | null {
  const [name, arg = ""] = route.trim().split(/:([^]*)/);
  switch (name) {
    case "today": case "library": case "brief": case "shortlist": case "leads": case "final": case "mywork":
      return arg ? null : { name };
    case "doc": {
      const [doc, ex] = arg.split("#");
      if (doc === "brief") return { name: "doc", doc: "brief" };
      if (!isCase(doc)) return null;
      if (!ex) return { name: "doc", doc };
      const exhibit = CASE_BY_ID[doc].exhibits.find(e => e.number === ex || e.id === ex);
      return exhibit ? { name: "doc", doc, exhibit: exhibit.id } : { name: "doc", doc };
    }
    case "messages":
      if (!arg) return { name: "messages" };
      return arg === "qubti" || arg === "manager" || (arg.startsWith("owner-") && isCase(arg.slice(6))) ? { name: "messages", thread: arg } : null;
    case "squads": case "kickoff":
      if (!arg) return { name };
      return isCase(arg) ? { name, host: arg } : null;
    default:
      return null;
  }
}

export const swatDay = (day: number) => DAYS.find(d => d.day === day) ?? DAYS[0];
