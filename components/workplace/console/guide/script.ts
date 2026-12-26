// Narration and on screen actions for the console guide. One beat is one narrated clip; steps
// fire at a fraction of the clip (0 to 1) or as a phrase from the narration is spoken.
//
// Targets are short paths, read left to right, each part narrowing the last (see find in Guide):
//   @name          an element marked data-tour="name"
//   nav:Tasks      a place in the console's top bar
//   btn:Add task   a button whose text starts with this (the topmost one on screen)
//   tab:Skills     a tab in a panel
//   field:Email    a form control by its label (or aria-label)
//   ph:Write       a text box by its placeholder
//   row:Intern C   the list item or table row that mentions this
//   #2            the third child of the element before it
//   dialog         the panel or window on top
// "a > b" finds b inside a.

export type When = number | string;
export type Scene = "console";

export type Step =
  | { at: When; do: "reset" }
  | { at: When; do: "click"; target: string }
  | { at: When; do: "cursor"; target: string }
  | { at: When; do: "spot"; target: string | null }
  | { at: When; do: "scroll"; target: string; by?: number }
  | { at: When; do: "type"; target: string; text: string; until: When }
  | { at: When; do: "choose"; target: string; value: "last" | string };

export type Beat = { id: string; chapter: string; text: string; scene?: Scene; steps: Step[] };

export const GUIDE: Beat[] = [
  { id: "g01", chapter: "Welcome", scene: "console", text: "Now, your side: the company console, where your team runs the whole cohort.", steps: [] },
  {
    id: "g02", chapter: "Overview", text: "The Overview is your morning check: who's on track, what arrived on time, who needs attention today, and how each intern uses the mentor.",
    steps: [{ at: 0, do: "reset" }, { at: 0.06, do: "spot", target: "@kpis" }, { at: "who's on track", do: "cursor", target: "@kpis > #1" }, { at: "what arrived", do: "cursor", target: "@kpis > #2" }, { at: "who needs attention", do: "spot", target: "@attention" }, { at: "who needs attention", do: "cursor", target: "@attention > row:Overdue" }, { at: "how each intern", do: "spot", target: "@mentor" }, { at: "how each intern", do: "cursor", target: "@mentor > row:Takes a hint" }],
  },
  {
    id: "g03", chapter: "Interns", text: "Add an intern with a name and an email, and they get a personal invite link. Their work shows up here on its own.",
    steps: [
      { at: 0, do: "reset" },
      { at: 0.01, do: "click", target: "nav:Interns" },
      { at: 0.09, do: "click", target: "btn:Add intern" },
      { at: "a name", do: "type", target: "dialog > field:Full name", text: "Intern J", until: "and an email" },
      { at: "and an email", do: "type", target: "dialog > field:Email", text: "intern.j@university.example", until: "and they get" },
      { at: "and they get", do: "click", target: "dialog > btn:Add intern" },
      { at: "invite link", do: "spot", target: "dialog" },
      { at: "Their work", do: "spot", target: null },
      { at: "Their work", do: "click", target: "dialog > btn:Done" },
      { at: "shows up", do: "spot", target: "@interns > row:Intern J" },
    ],
  },
  {
    id: "g04", chapter: "One intern", text: "Open anyone to see what they delivered, and every hint and step the mentor gave them.",
    steps: [{ at: 0, do: "reset" }, { at: 0.01, do: "click", target: "nav:Interns" }, { at: 0.1, do: "click", target: "@interns > row:Intern C > btn:Open" }, { at: "what they delivered", do: "spot", target: "@intern-stats" }, { at: "every hint", do: "click", target: "tab:Mentor use" }, { at: "the mentor gave", do: "spot", target: "@intern-detail" }],
  },
  {
    id: "g05", chapter: "One intern", text: "One click makes a report to print or save as a PDF, with room for your reviewer's rating.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.01, do: "click", target: "dialog > btn:Report" }, { at: "to print", do: "spot", target: "@report" }, { at: "with room", do: "scroll", target: "@report", by: 900 }, { at: "rating", do: "scroll", target: "@report", by: 700 }],
  },
  {
    id: "g06", chapter: "Add a task", text: "To give them your own work, press Add task and describe it in your own words. You can even add an extra day.",
    steps: [
      { at: 0, do: "reset" },
      { at: 0.01, do: "click", target: "nav:Tasks" },
      { at: "press Add task", do: "click", target: "btn:Add task" },
      { at: "describe it", do: "type", target: "field:What do you want", text: "EXAMPLE_BRIEF", until: "You can even" },
      { at: "You can even", do: "cursor", target: "field:Due" },
      { at: "an extra day", do: "choose", target: "field:Due", value: "last" },
      { at: "an extra day", do: "spot", target: "field:Due" },
    ],
  },
  {
    id: "g07", chapter: "Add a task", text: "The assistant asks a few yes or no questions about scope and what done means.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.01, do: "click", target: "btn:Next: a few questions" }, { at: "yes or no", do: "spot", target: "@questions" }, { at: "about scope", do: "click", target: "@questions > #0 > btn:Yes" }, { at: "and what done", do: "click", target: "@questions > #1 > btn:Yes" }, { at: "means", do: "click", target: "@questions > #2 > btn:Yes" }],
  },
  {
    id: "g08", chapter: "Add a task", text: "Then it writes the whole task: the brief, what done looks like, hints, steps and starter files.",
    steps: [{ at: 0, do: "spot", target: null }, { at: 0.01, do: "click", target: "btn:Write the task" }, { at: "the brief", do: "spot", target: "@preview" }, { at: "what done looks like", do: "scroll", target: "@preview", by: 650 }, { at: "hints, steps", do: "scroll", target: "@preview", by: 700 }, { at: "starter files", do: "scroll", target: "@preview", by: 700 }],
  },
  {
    id: "g09", chapter: "Add a task", text: "You see exactly what your interns will see. Approve it, and it arrives on its day as a message, a ticket and a stop on their route.",
    steps: [{ at: 0, do: "scroll", target: "@preview", by: -2050 }, { at: "Approve it", do: "spot", target: null }, { at: "Approve it", do: "click", target: "btn:Approve and add" }, { at: "it arrives", do: "spot", target: "@custom-task" }, { at: "a message", do: "cursor", target: "@custom-task" }],
  },
  {
    id: "g10", chapter: "Messages and team", text: "Message one intern or the whole cohort, and invite colleagues as admins, reviewers or viewers.",
    steps: [{ at: 0, do: "reset" }, { at: 0.01, do: "click", target: "nav:Messages" }, { at: "one intern", do: "spot", target: "@messages" }, { at: "and invite", do: "spot", target: null }, { at: "and invite", do: "click", target: "nav:Team" }, { at: "colleagues", do: "click", target: "btn:Invite teammate" }, { at: "as admins", do: "spot", target: "@roles" }],
  },
  {
    id: "g11", chapter: "Wrap up", text: "That's Balesh. Your interns do real work, and your team sees how each one works, not just the result. Welcome aboard.",
    steps: [{ at: 0, do: "reset" }, { at: "Your interns", do: "spot", target: "@kpis" }, { at: "Welcome aboard", do: "spot", target: null }],
  },
];

export const NARRATOR = { name: "Your Balesh guide", role: "Company console" };
