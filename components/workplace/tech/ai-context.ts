import { sanitizeAiText } from "@/lib/ai/sanitize";
import { PEOPLE, type PersonId } from "./content/people";
import { REQUESTABLES, TICKET_BY_ID, type Attachment, type TicketId } from "./content/tickets";
import { PR_BY_NUMBER } from "./content/prs";
import { INITIAL_MAIN } from "./content/repo";

// Authored context for the engineering internship's AI characters. Facts come from these
// files on the server; anything the intern wrote is passed separately as quoted data.

export const STYLE = "Write plain, natural English, like a colleague on chat. Never use em dashes or en dashes, and never join words with hyphens in prose (write \"follow up\", \"end to end\"). Code, file names and function names go in backticks. No markdown headings, no bold.";

export const COMPANY = "Balesh is an Amman startup: students in Jordan use it to find internships, apply, and buy Premium. The intern is on Balesh's engineering team for a two week virtual internship. It is a workplace simulation: the codebase is a trimmed, fictional copy of the student web app, and every teammate is fictional, including the manager and the mentor, who have no personal names (call them 'your manager' and 'your mentor' when writing to the intern). Day 1 is Sunday 4 October 2026; the workweek is Sunday to Thursday. Money is stored in whole fils (1 JOD = 1000 fils). Student facing dates are Amman dates (Jordan is UTC+3 all year).";

export const WORKSPACE = "The workspace has no terminal, no npm and no git commands. There is no sidebar: a top bar holds five places (Today, Board, Code, Team room, My work), a Company button when the intern joined a company cohort, a bell and End my day. Ask your mentor is a button at the bottom right of the screen (Ctrl /). Today shows the journey map of ten days, the route of today's stops and the morning brief. Board shows tickets in To do, In progress and In review (Done is folded); moving a card does the real action, and the ticket opens beside the board with Brief, Reproduce, Evidence and Activity tabs. Code has a rail of panels (files, tests, preview, AI log, reviews), layouts called Focus, Build and Test, an editor with tests under it, a Preview that runs the student app on the intern's own code (with a phone clock in Amman time, a network setting with Slow 3G, and a switch that makes the next application request time out), and pull requests under Reviews. The Run tests button or Ctrl+Enter runs every file in tests/. Main is read only; the intern starts a branch from a ticket. Opening a pull request runs CI (the repo's tests plus hidden acceptance checks for the ticket), then the mentor reviews it. Team room has the #team channel, the daily huddle, team decisions, requests and one to one threads with Salma, Qais, Suhail, the mentor and the manager, who can send data when asked with a reason. From day 7 the incident ticket INC-7 holds the live error chart, the logs and the deploys in its Evidence tab. Never suggest tools or steps that are not in this workspace.";

export const CODEBASE = `Repository files on day one:\n${Object.keys(INITIAL_MAIN).join("\n")}\nConventions: money in whole fils; Amman dates via TIMEZONE in src/config.js and the helpers ammanDate() and daysBetween() in src/lib/time.js; tests in tests/ use Vitest (describe, it, expect, and vi.fn or vi.spyOn; there are no fake timers, so functions take now as a parameter and tests pass a fixed date); CI also runs hidden acceptance checks per ticket. Only refer to code you were shown; if you have not seen a file's contents, say what to check instead of guessing.`;

export function ticketText(id: TicketId) {
  const t = TICKET_BY_ID[id];
  return `${t.id}: ${t.title} (reported by ${PEOPLE[t.from].name}, ${PEOPLE[t.from].role})\n${t.report.join("\n")}${t.acceptance ? `\nAcceptance criteria:\n${t.acceptance.map(a => `- ${a}`).join("\n")}` : ""}`;
}

export const teachingText = (id: TicketId) => TICKET_BY_ID[id].teaching;

function attachmentSummary(a: Attachment) {
  if (a.kind === "table") return `a table "${a.title}" with columns ${a.columns.join(", ")}: ${a.rows.map(r => r.join(" | ")).join("; ")}${a.note ? ` (${a.note})` : ""}`;
  if (a.kind === "text") return `a note "${a.title}": ${a.body.replace(/\n/g, "; ")}`;
  if (a.kind === "log") return `a log "${a.title}": ${a.lines.join("; ")}`;
  return `a phone screenshot taken at ${a.time} showing the card "${a.card.title}" with "${a.card.stipend}" and "${a.card.badge}"`;
}

export function requestableList(person: PersonId) {
  const list = REQUESTABLES.filter(r => r.from === person);
  return list.length ? list.map(r => `- id ${r.id} (for ${r.ticket}): ${r.title}. It is ${attachmentSummary(r.attachment)}`).join("\n") : "(nothing to send)";
}

export function personaText(person: PersonId) {
  const p = PEOPLE[person];
  return `You are ${p.name}, ${p.role} at Balesh. You own: ${p.owns} Your first message to the intern was: "${p.hello}"`;
}

export function plantedText() {
  return (PR_BY_NUMBER[57].planted ?? []).map(i => `${i.id} (${i.severity}) in ${i.path} around line ${i.lines[0]}: ${i.title}. Qais's stance: ${i.reply}`).join("\n");
}

// Sanitize prose but never code: text inside backticks or code fences passes through as is.
export function cleanProse(text: string) {
  return text.split(/(```[\s\S]*?```|`[^`\n]*`)/g).map((part, i) => {
    if (i % 2 || !part.trim()) return part;
    const lead = part.match(/^\s*/)![0], trail = part.match(/\s*$/)![0];
    return lead + sanitizeAiText(part.trim()) + trail;
  }).join("").trim();
}
