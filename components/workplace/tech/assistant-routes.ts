import type { View, DocKind } from "./content/program";
import { TICKET_BY_ID, type TicketId } from "./content/tickets";
import { PEOPLE } from "./content/people";
import { HANDBOOK } from "./content/handbook";

// Pages of the engineering internship the help agent can open, as short route strings. Shared by
// the browser (to navigate) and the server (to check the agent only names pages that exist).

const DOC_KINDS = new Set<DocKind>(["design", "postmortem", "release", "demo"]);
const PR_TABS = new Set(["conversation", "files", "checks"]);

export function techRoutes(day: number): string {
  return [
    "today: the day's brief, tasks and the end of day standup",
    "tickets, ticket:<id>",
    "code (the editor, tests, preview and the mentor chat), code:<file path>, code:<file path>:<line>",
    "pulls, pr:<number>, pr:<number>:files, pr:<number>:checks, pr:<number>:conversation",
    `messages, messages:<person id> (people: ${Object.entries(PEOPLE).map(([id, p]) => `${id} = ${p.name}, ${p.role}`).join("; ")})`,
    day >= 7 ? "observe: production errors and logs" : "",
    `handbook, handbook:<page id> (pages: ${HANDBOOK.map(h => `${h.id} = ${h.title}`).join("; ")})`,
    "docs, docs:design, docs:postmortem, docs:release, docs:demo, mywork",
  ].filter(Boolean).join("\n");
}

export function parseTechRoute(route: string, files?: (path: string) => boolean): View | null {
  const [name, arg = ""] = route.trim().split(/:([^]*)/);
  switch (name) {
    case "today": case "tickets": case "pulls": case "messages": case "observe": case "handbook": case "docs": case "mywork": case "code":
      if (!arg) return { name } as View;
      break;
    case "ticket":
      return arg in TICKET_BY_ID ? { name: "tickets", ticket: arg as TicketId } : null;
    case "pr": {
      const [num, tab] = arg.split(":");
      const pr = Number(num);
      if (!Number.isInteger(pr) || pr <= 0) return null;
      return tab && PR_TABS.has(tab) ? { name: "pulls", pr, tab: tab as "conversation" | "files" | "checks" } : { name: "pulls", pr };
    }
  }
  if (name === "code") {
    const m = arg.match(/^(.*?)(?::(\d+))?$/);
    const file = m?.[1] ?? "", line = m?.[2] ? Number(m[2]) : undefined;
    if (!file || (files && !files(file))) return null;
    return { name: "code", file, line };
  }
  if (name === "messages") return arg in PEOPLE ? { name: "messages", thread: arg } : null;
  if (name === "handbook") return HANDBOOK.some(h => h.id === arg) ? { name: "handbook", page: arg } : null;
  if (name === "docs") return DOC_KINDS.has(arg as DocKind) ? { name: "docs", doc: arg as DocKind } : null;
  return null;
}
