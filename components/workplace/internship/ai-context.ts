import type { CaseId, Exhibit } from "./types";
import { CASE_BY_ID, CASES, CATEGORIES, HOST_CRITERIA } from "./content/program";
import { APPLICANTS, FAMILIES, LEADS } from "./content/people";
import { programBrief } from "./content/brief";

// Server side prompt context for the internship characters. Everything here is authored
// fiction from ./content; student text is added separately and always labelled as data.

function exhibitText(e: Exhibit, maxRows = 40): string {
  const head = `Exhibit ${e.number}: ${e.title} (source: ${e.source})`;
  switch (e.kind) {
    case "table": {
      const rows = e.rows.slice(0, maxRows).map(r => r.map(v => (v === null ? "" : String(v))).join(" | "));
      const more = e.rows.length > maxRows ? `\n(${e.rows.length - maxRows} more rows not shown)` : "";
      return `${head}\n${e.intro ? e.intro + "\n" : ""}${e.columns.map(c => c.label).join(" | ")}\n${rows.join("\n")}${more}${e.notes?.length ? "\nNotes: " + e.notes.join(" ") : ""}`;
    }
    case "text": return `${head}\n${e.blocks.map(b => b.text).join("\n")}`;
    case "reviews": return `${head}\n${e.items.map(r => `${r.rating} stars, ${r.author}: ${r.text}`).join("\n")}`;
    case "chat": return `${head}\n${e.messages.map(m => `${m.from} (${m.time}): ${m.text}`).join("\n")}`;
    case "flow": return `${head}\n${e.steps.map((s, i) => `${i + 1}. ${s.label} (${s.who}${s.time ? ", " + s.time : ""})`).join("\n")}${e.gap ? `\nGap: ${e.gap.label}` : ""}${e.note ? "\n" + e.note : ""}`;
  }
}

export function caseText(id: CaseId, received: string[] = []): string {
  const c = CASE_BY_ID[id];
  const narrative = c.sections.map(s => `## ${s.title}\n${s.blocks.map(b => b.type === "quote" ? `"${b.text}" (${b.by})` : b.text).join("\n")}`).join("\n\n");
  const exhibits = c.exhibits.map(e => exhibitText(e)).join("\n\n");
  const requested = c.requestables.filter(r => received.includes(r.id) && r.exhibit).map(r => exhibitText(r.exhibit!)).join("\n\n");
  return `# ${c.number}: ${c.name}, ${c.title} (${c.kind}, ${c.area})\n\n${narrative}\n\n# Exhibits\n${exhibits}${requested ? `\n\n# Documents the intern has received on request\n${requested}` : ""}`;
}

export function teachingText(id: CaseId): string {
  const t = CASE_BY_ID[id].teaching;
  return [
    `Core issue: ${t.coreIssue}`,
    `Most likely category: ${CATEGORIES[t.primary].label}; also ${t.secondary.map(s => CATEGORIES[s].label).join(", ")}`,
    `Strongest evidence: ${t.evidence.join(" ")}`,
    `Common misreadings: ${t.traps.join(" ")}`,
    `Unknowns: ${t.unknowns.join(" ")}`,
    `Possible targets: ${t.kpis.join("; ")}`,
    `Host readiness: ${t.readiness} Suggested stance: ${t.recommendation}.`,
  ].join("\n");
}

export function requestableList(id: CaseId): string {
  return CASE_BY_ID[id].requestables.map(r => `- id "${r.id}": ${r.title}. ${r.describe} Answered by ${r.from === "owner" ? CASE_BY_ID[id].owner.name : "Suhail"}. ${r.delay === "nextDay" ? "Takes until tomorrow to prepare." : "Can be sent today."}`).join("\n");
}

export function briefText(): string {
  return programBrief.sections.map(s => `## ${s.title}\n${s.blocks.map(b => b.text).join("\n")}`).join("\n\n");
}

export function hostCriteriaText() { return HOST_CRITERIA.map(c => `${c.label}: ${c.hint}`).join("\n"); }

export function peopleText(): string {
  const students = APPLICANTS.map(a => `${a.id}: ${a.name} (${a.gender}), ${a.major}, ${a.uniShort}, lives ${a.lives}; primary ${FAMILIES[a.family].short}, also ${FAMILIES[a.second].short}; slots ${a.slots.join(" ")}; ${a.hours}h/week; filming ${a.filming ? "yes" : "no"}${a.team ? `; applied with team ${a.team}` : ""}. Screening note: ${a.screenNote} Experience: ${a.answers.experience}`).join("\n");
  const leads = LEADS.map(l => `${l.id}: ${l.name}, ${l.title}. ${l.background} Touchpoints: ${l.touchpoints} Disclosures: ${l.disclosures} Interview: ${l.interview.map(i => i.a).join(" ")}`).join("\n");
  return `Applicants:\n${students}\n\nLead candidates:\n${leads}`;
}

export function allTeaching(): string {
  return CASES.map(c => `${c.name} (${c.id}): ${teachingText(c.id)}`).join("\n\n");
}

// Week two knowledge (lead and applicant conflicts). Only for reviews after the intern has met the people.
export function conflictsText(): string {
  return CASES.filter(c => c.teaching.conflicts).map(c => `${c.name}: ${c.teaching.conflicts}`).join("\n");
}

export const STYLE = "Write plain, natural English. Never use em dashes or en dashes. Never join words with hyphens (write \"follow up\", \"two week\", \"well known\"). No markdown headings, no bold, no bullet symbols unless asked for a list. Keep numbers exactly as they appear in the case.";
