// The company console for a virtual internship (local preview at /dev/vi-console).
// The host company's own staff use it: they add interns, tasks and teammates, follow
// progress, message interns and write the end of internship report. It is separate from
// the Balesh staff console under /admin.

export type Role = "owner" | "admin" | "reviewer" | "viewer";
export type Permission = "interns" | "tasks" | "message" | "review" | "team";

// invite: the invite token, shown to owners and admins while the invite is open (server only).
export type Member = { id: string; name: string; email: string; role: Role; title: string; status: "active" | "invited"; addedAt: number; invite?: string };

import type { TaskSpec } from "./taskSpec";

export type WorkKind = "bug" | "feature" | "review" | "incident" | "document" | "task";

// One piece of work an intern delivers. Program items come from the internship itself;
// custom items are added here by the company and marked done by a reviewer.
export type WorkItem = {
  id: string;
  title: string;
  kind: WorkKind;
  day: number;
  reviewer: string;
  brief: string;
  acceptance: string[];
  source: "program" | "custom";
  assigned: "all" | string[];
  createdAt?: number;
  // the full task as the intern sees it, for tasks written with the guided Add task.
  spec?: TaskSpec;
};

// What happened on one item for one intern.
export type ItemFacts = {
  doneDay?: number;
  reviewRounds?: number;
  evidence?: string;
  handed?: boolean;
  missed?: boolean;
  stage?: string;
};

export type HelpKind = "hint" | "shown" | "asked" | "declared";
export type HelpEvent = { id: string; day: number; item?: string; kind: HelpKind; text: string; after: string };

export type Standup = { day: number; did: string; found: string; blocked: string };

export type InternStatus = "invited" | "active" | "finished";

export type Intern = {
  id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  status: InternStatus;
  // sample: invented preview data. browser: the internship open in this browser. added: added
  // in the preview. server: a real intern in a cohort on the server.
  source: "sample" | "browser" | "added" | "server";
  addedAt: number;
  day: number;
  lastActive: number;
  items: Record<string, ItemFacts>;
  help: HelpEvent[];
  standups: Standup[];
  requests: number;
  notes: number;
  threads: { received: number; answered: number };
  invite?: string;
};

export type Message = { id: string; from: string; text: string; at: number };

export type Rating = "" | "not_seen" | "developing" | "solid" | "strong";
export type Recommendation = "" | "interview" | "keep" | "not_now";
export type Review = { ratings: Record<string, Rating>; recommendation: Recommendation; comments: string; by?: string; updatedAt?: number };

export type ConsoleState = {
  v: 1;
  // sample: the local preview. server: a real cohort (cohortId), with the cohorts the viewer
  // can switch between.
  mode?: "sample" | "server";
  cohortId?: string;
  cohorts?: { id: string; label: string }[];
  days?: number;
  company: string;
  program: string;
  cohort: string;
  startedAt: number;
  today: number;
  viewer: string;
  members: Member[];
  interns: Intern[];
  tasks: WorkItem[];
  done: Record<string, Record<string, number>>;
  messages: Record<string, Message[]>;
  read: Record<string, number>;
  notes: Record<string, string>;
  reviews: Record<string, Review>;
};
