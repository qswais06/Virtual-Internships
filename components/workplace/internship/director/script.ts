import type { CaseId, Cell, DocId, HighlightColor } from "../types";
import type { View } from "../content/program";
import type { Debrief } from "../store";

// Narration and on screen actions for the two walkthroughs. Each beat is one narrated clip.
// Step times are either a fraction of the clip (0 to 1) or a phrase from the narration: the step
// fires as that phrase is spoken (estimated from its position in the text).

export type Voice = "manager" | "mentor";
export type When = number | string;
export type Scene = "welcome" | "street" | "students" | "formula" | "cohort" | "role" | "rhythm";

export type Step =
  | { at: When; do: "view"; view: View }
  | { at: When; do: "spot"; target: string | null }
  | { at: When; do: "cursor"; target: string; click?: boolean }
  | { at: When; do: "scroll"; target: string }
  | { at: When; do: "highlight"; key: string; doc: DocId; block: string; phrase: string; color: HighlightColor }
  | { at: When; do: "note"; key: string; text: string; until: When }
  | { at: When; do: "drawer"; doc: DocId; open: "exhibit" | "mentor" | "close"; exhibit?: string }
  | { at: When; do: "tab"; doc: DocId; tab: "case" | "board" | "debrief" }
  | { at: When; do: "sort"; exhibit: string; key: string | null; dir?: "asc" | "desc" }
  | { at: When; do: "select"; exhibit: string; rows: (row: Cell[]) => boolean; cols: string[] }
  | { at: When; do: "pin"; key: string; doc: DocId; exhibit: string; rows: (row: Cell[]) => boolean; cols: string[] }
  | { at: When; do: "chat"; doc: DocId; role: "intern" | "mentor"; text: string; until?: When }
  | { at: When; do: "debrief"; doc: CaseId; field: keyof Debrief; value: string | string[] | number; until?: When }
  | { at: When; do: "send"; thread: string; text: string; doc: CaseId; need: string; why: string }
  | { at: When; do: "receive"; thread: string; text: string; attachments?: string[] }
  | { at: When; do: "typing"; thread: string; on: boolean };

export type Beat = { id: string; chapter: string; voice: Voice; text: string; scene?: Scene; steps: Step[] };

const fri = (r: Cell[]) => r[1] === "Fri";
const sat = (r: Cell[]) => r[1] === "Sat";

export const KICKOFF: Beat[] = [
  { id: "k01", chapter: "The situation", voice: "manager", scene: "welcome", text: "Hi, I'm your virtual manager. Welcome to Balesh, and welcome to the SWAT team. Before you touch anything, let me show you what we are doing and why it matters.", steps: [] },
  { id: "k02", chapter: "The situation", voice: "manager", scene: "street", text: "Amman is full of small food businesses that are good at what they do, but stuck on one thing. Bread left over every Friday. Empty seats every morning. Delivery orders arriving cold.", steps: [] },
  { id: "k03", chapter: "The situation", voice: "manager", scene: "students", text: "At the same time, thousands of students want real experience, and most internships never let them near a real problem.", steps: [] },
  { id: "k04", chapter: "The situation", voice: "manager", scene: "formula", text: "SWAT puts the two together. One squad of students. One business. One problem, with one number to move. Four weeks.", steps: [] },
  { id: "k05", chapter: "The situation", voice: "manager", scene: "cohort", text: "In November we run Cohort 1, called Full House: food and hospitality businesses in Amman and Zarqa. Four squads, four host businesses, and four experienced operators as squad leads.", steps: [] },
  { id: "k06", chapter: "Your role", voice: "manager", scene: "role", text: "That is where you come in. For the next two weeks you are on my operations team. In week one, you investigate six candidate businesses and tell me which ones should host a squad, and what each squad would work on.", steps: [] },
  { id: "k07", chapter: "Your role", voice: "manager", scene: "role", text: "In week two, applications are in. You build a squad for every host, match each one with a lead, and write the brief they will read on day one. On the last Thursday, you present the plan to me.", steps: [] },
  { id: "k08", chapter: "Your role", voice: "manager", scene: "rhythm", text: "Every morning I send you a brief with the day's work. Every evening you send me a short update. In between, you work like you would in a real job: read carefully, write down what you see, and ask when something is missing.", steps: [] },
  {
    id: "k09", chapter: "Your desk", voice: "manager", text: "This is your desk. My morning brief is at the top. You can read it, or play my voice note.",
    steps: [{ at: 0, do: "view", view: { name: "today" } }, { at: 0.05, do: "spot", target: "brief" }, { at: "voice note", do: "cursor", target: "brief" }],
  },
  {
    id: "k10", chapter: "Your desk", voice: "manager", text: "Below it is today's work, with roughly how long each task takes. Tasks tick themselves off as you do the work. There is no quiz and no timer.",
    steps: [{ at: 0, do: "scroll", target: "tasks" }, { at: 0.05, do: "spot", target: "tasks" }, { at: "tick themselves", do: "cursor", target: "tasks" }],
  },
  {
    id: "k11", chapter: "Your desk", voice: "manager", text: "At the end of each day, write me three short answers: what you did, what you found, and what you need. I reply the next morning.",
    steps: [{ at: 0, do: "scroll", target: "eod" }, { at: 0.08, do: "spot", target: "eod" }],
  },
  {
    id: "k12", chapter: "The cases", voice: "manager", text: "The case library holds the six businesses. Files arrive through the week as Suhail finishes them. Today you have one: Olive and Oven.",
    steps: [{ at: 0, do: "cursor", target: "nav-library", click: true }, { at: 0.08, do: "view", view: { name: "library" } }, { at: 0.12, do: "spot", target: "covers" }, { at: "Olive and Oven", do: "spot", target: "cover-olive" }, { at: "Olive and Oven", do: "cursor", target: "cover-olive", click: true }],
  },
  {
    id: "k13", chapter: "The cases", voice: "manager", text: "Each case reads like a real business case: the story, the people, the money, and numbered exhibits at the back.",
    steps: [{ at: 0, do: "view", view: { name: "doc", doc: "olive" } }, { at: 0.1, do: "spot", target: "paper" }],
  },
  {
    id: "k14", chapter: "The cases", voice: "manager", text: "Select any words to highlight them. Yellow for a problem, green for a strength, blue for a key number, pink for a question. Then write a line in the margin about why it matters.",
    steps: [
      { at: 0, do: "spot", target: null },
      { at: 0, do: "scroll", target: "block:open.2" },
      { at: "Select any words", do: "highlight", key: "kk1", doc: "olive", block: "open.2", phrase: "writes tomorrow's numbers on a small whiteboard by the ovens", color: "problem" },
      { at: "Then write", do: "note", key: "kk1", text: "The plan for tomorrow comes from memory, every night.", until: 0.97 },
      { at: "in the margin", do: "spot", target: "margin" },
    ],
  },
  {
    id: "k15", chapter: "The cases", voice: "manager", text: "Exhibits work like a spreadsheet. Sort a column, drag across cells, and the sum and average appear at the bottom. Pin anything useful to your notes.",
    steps: [
      { at: 0, do: "spot", target: null },
      { at: 0, do: "drawer", doc: "olive", open: "exhibit", exhibit: "olive-x4" },
      { at: "Sort a column", do: "sort", exhibit: "olive-x4", key: "day" },
      { at: "drag across", do: "select", exhibit: "olive-x4", rows: fri, cols: ["km", "kl"] },
      { at: "Pin anything", do: "pin", key: "kk2", doc: "olive", exhibit: "olive-x4", rows: fri, cols: ["km", "kl"] },
    ],
  },
  {
    id: "k16", chapter: "Help when you need it", voice: "manager", text: "When you want to think out loud, open your mentor. He is a senior analyst on the team. He sees your notes, and when you are ready, he writes up your conclusions as a debrief that you edit and sign.",
    steps: [{ at: 0, do: "drawer", doc: "olive", open: "close" }, { at: 0.05, do: "spot", target: "ask-mentor" }, { at: "open your mentor", do: "cursor", target: "ask-mentor", click: true }, { at: "He is a senior", do: "drawer", doc: "olive", open: "mentor" }, { at: "writes up", do: "spot", target: "wrap-up" }],
  },
  {
    id: "k17", chapter: "Help when you need it", voice: "manager", text: "If something is not in the file, ask for it. Send Suhail or the owner a request, saying what you need and why. Their replies land in Messages, sometimes with new data attached.",
    steps: [{ at: 0, do: "drawer", doc: "olive", open: "close" }, { at: 0.04, do: "spot", target: "ask-data" }, { at: "Their replies", do: "spot", target: "nav-messages" }, { at: "Their replies", do: "cursor", target: "nav-messages" }],
  },
  {
    id: "k18", chapter: "Help when you need it", voice: "manager", text: "Your deliverables live here and unlock as the two weeks go on: the host shortlist on Thursday, then squads, leads, kickoff briefs, and the final plan.",
    steps: [{ at: 0, do: "spot", target: "nav-deliverables" }, { at: "host shortlist", do: "cursor", target: "nav-shortlist" }, { at: "final plan", do: "cursor", target: "nav-final" }],
  },
  {
    id: "k19", chapter: "Where to start", voice: "manager", text: "So, where do you start? Read the program brief, then watch your mentor work through Olive and Oven with you. After that, it is your turn. Welcome aboard.",
    steps: [{ at: 0, do: "view", view: { name: "today" } }, { at: 0.05, do: "spot", target: "tasks" }, { at: "Welcome aboard", do: "spot", target: null }],
  },
];

export const WORKED: Beat[] = [
  {
    id: "w01", chapter: "How to read a case", voice: "mentor", text: "Hey, I'm your virtual mentor. Let's do the first case together, so you can see how I read one. This is Olive and Oven, a neighbourhood bakery in Jabal Al Hussein.",
    steps: [{ at: 0, do: "view", view: { name: "doc", doc: "olive" } }, { at: 0.2, do: "spot", target: "paper" }],
  },
  {
    id: "w02", chapter: "How to read a case", voice: "mentor", text: "First habit: don't start at page one and plough through. Read the opening and the last section first. They tell you what the owner is worried about, and what she actually wants.",
    steps: [{ at: 0, do: "spot", target: null }, { at: "Read the opening", do: "scroll", target: "sec-open" }, { at: "and the last section", do: "scroll", target: "sec-ask" }, { at: "what she actually wants", do: "scroll", target: "sec-open" }],
  },
  {
    id: "w03", chapter: "Mark what matters", voice: "mentor", text: "The opening already gives us something. Ka'ak sold out by nine forty on a Saturday. I mark that yellow, as a problem, and note why: Saturday demand looks bigger than what she bakes.",
    steps: [
      { at: 0, do: "scroll", target: "block:open.1" },
      { at: "sold out", do: "highlight", key: "w1", doc: "olive", block: "open.1", phrase: "By 9:40 on Saturday morning the ka'ak rack at the bakery was empty again", color: "problem" },
      { at: "and note why", do: "note", key: "w1", text: "Saturday demand looks bigger than what Salma bakes.", until: 0.98 },
    ],
  },
  {
    id: "w04", chapter: "Mark what matters", voice: "mentor", text: "Next, how the batch is decided: from memory, written on a whiteboard every night. That is not a problem yet. It is a fact worth keeping, so blue.",
    steps: [
      { at: 0, do: "scroll", target: "block:open.2" },
      { at: "from memory", do: "highlight", key: "w2", doc: "olive", block: "open.2", phrase: "writes tomorrow's numbers on a small whiteboard by the ovens", color: "number" },
      { at: "so blue", do: "note", key: "w2", text: "Batch plan is set from memory each night.", until: 1 },
    ],
  },
  {
    id: "w05", chapter: "Mark what matters", voice: "mentor", text: "Now the last section. Salma wants less bread given away on Fridays, no angry regulars on Saturdays, and nothing that takes more of her time. Any idea we suggest has to fit that.",
    steps: [
      { at: 0, do: "scroll", target: "block:ask.2" },
      { at: "less bread", do: "highlight", key: "w3", doc: "olive", block: "ask.2", phrase: "less bread in the charity bag on Friday, no angry a regular on Saturday, and no more of her time than she spends today", color: "strength" },
      { at: "Any idea", do: "note", key: "w3", text: "Success for Salma. Any fix has to fit her time.", until: 1 },
    ],
  },
  {
    id: "w06", chapter: "Mark what matters", voice: "mentor", text: "Then the middle. This line made me stop. The staff count leftovers every night, and the sheets go into a folder nobody reads. So the data exists. It just never reaches the decision.",
    steps: [
      { at: 0, do: "scroll", target: "block:day.4" },
      { at: "This line", do: "highlight", key: "w4", doc: "olive", block: "day.4", phrase: "The sheets go into a folder under the counter.", color: "problem" },
      { at: "So the data exists", do: "note", key: "w4", text: "The tally exists but never reaches tomorrow's plan.", until: 1 },
    ],
  },
  {
    id: "w07", chapter: "Work the numbers", voice: "mentor", text: "Now the numbers. Exhibit 4 is four weeks of what was made and what was left at closing. Averages hide things, so let's sort it by day.",
    steps: [{ at: 0, do: "drawer", doc: "olive", open: "exhibit", exhibit: "olive-x4" }, { at: "sort it by day", do: "sort", exhibit: "olive-x4", key: "day" }],
  },
  {
    id: "w08", chapter: "Work the numbers", voice: "mentor", text: "Sorted, the Fridays sit together. I select everything made and left on Fridays, and the status bar adds it up. More than four in ten items are still on the trays at closing. On weekdays it is closer to one in seven.",
    steps: [
      { at: "I select", do: "select", exhibit: "olive-x4", rows: fri, cols: ["km", "kl", "zm", "zl", "cm", "cl", "crm", "crl"] },
      { at: "More than four", do: "pin", key: "w5", doc: "olive", exhibit: "olive-x4", rows: fri, cols: ["kl", "zl", "cl", "crl"] },
      { at: "On weekdays", do: "note", key: "w5", text: "Fridays: about 42 percent of production left at closing.", until: 1 },
    ],
  },
  {
    id: "w09", chapter: "Work the numbers", voice: "mentor", text: "And look at Saturday ka'ak: zero left, every week. Careful. Zero does not mean the plan was perfect. It means it sold out, so we can't see how many more people wanted it. That is a question, not an answer.",
    steps: [
      { at: "Saturday", do: "select", exhibit: "olive-x4", rows: sat, cols: ["kl"] },
      { at: "That is a question", do: "pin", key: "w6", doc: "olive", exhibit: "olive-x4", rows: sat, cols: ["kl"] },
    ],
  },
  {
    id: "w10", chapter: "Think it through", voice: "mentor", text: "Once I have a few notes, I talk it through. This is what a good conversation with me looks like. You say what you think, and I push on the part that is weakest.",
    steps: [
      { at: 0, do: "drawer", doc: "olive", open: "mentor" },
      { at: "This is what", do: "chat", doc: "olive", role: "intern", text: "I think this is production planning, not demand. Fridays are overbaked, Saturdays underbaked, and the tally never reaches Salma's plan.", until: "and I push" },
      { at: 0.92, do: "chat", doc: "olive", role: "mentor", text: "Agreed on the core. Before you commit: can the head baker actually bake more on a Saturday? Look at his interview notes in Exhibit 6." },
    ],
  },
  {
    id: "w11", chapter: "Think it through", voice: "mentor", text: "So we check. The head baker says he could bake about eighty more ka'ak on Saturdays if he started at four and knew on Friday night. A fix is possible within the kitchen's limits.",
    steps: [
      { at: 0, do: "drawer", doc: "olive", open: "close" },
      { at: 0.02, do: "scroll", target: "block:olive-x6.1" },
      { at: "The head baker says", do: "highlight", key: "w7", doc: "olive", block: "olive-x6.1", phrase: "he could start at 4:00 on Saturdays and fit in two more ka'ak batches, about 80 rings", color: "strength" },
      { at: "A fix is possible", do: "note", key: "w7", text: "Capacity exists if the head baker knows on Friday night.", until: 1 },
    ],
  },
  {
    id: "w12", chapter: "Ask for what's missing", voice: "mentor", text: "One thing we can't see is when products sell out. So we ask. A good request says what you need, and why it matters for the decision.",
    steps: [
      { at: 0, do: "view", view: { name: "messages", thread: "owner-olive" } },
      { at: "So we ask", do: "send", thread: "owner-olive", doc: "olive", text: "Could you tell us what time each product sells out, and how many customers ask for it after?\n\nWhy: To see how much Saturday demand we miss before we suggest baking more.", need: "What time each product sells out, and how many customers ask after", why: "To see how much Saturday demand we miss before we suggest baking more" },
      { at: 0.75, do: "typing", thread: "owner-olive", on: true },
    ],
  },
  {
    id: "w13", chapter: "Ask for what's missing", voice: "mentor", text: "Salma replies that they don't record it, but she will have the morning seller start a sheet. That's realistic. Some data doesn't exist yet, and a good question can create it.",
    steps: [
      { at: 0.02, do: "typing", thread: "owner-olive", on: false },
      { at: 0.03, do: "receive", thread: "owner-olive", text: "We don't write that down, honestly. I asked the morning seller to note the time each tray runs out from today. I'll send you what she has after the weekend." },
    ],
  },
  {
    id: "w14", chapter: "Decide", voice: "mentor", text: "When you're ready, press Wrap up. I write up our conclusions as a debrief: your recommendation, the kind of problem, the bottleneck, the evidence, and what we still don't know.",
    steps: [
      { at: 0, do: "view", view: { name: "doc", doc: "olive" } },
      { at: 0.06, do: "tab", doc: "olive", tab: "debrief" },
      { at: "your recommendation", do: "debrief", doc: "olive", field: "recommendation", value: "nominate" },
      { at: "the kind of problem", do: "debrief", doc: "olive", field: "category", value: "operations" },
      { at: "the bottleneck", do: "debrief", doc: "olive", field: "bottleneck", value: "Salma bakes almost the same every day from memory, while demand swings by day of the week. Fridays end with lots of leftovers and Saturdays sell out early. The nightly tally never reaches the plan.", until: "the evidence" },
      { at: "the evidence", do: "debrief", doc: "olive", field: "evidence", value: "Exhibit 4: about 42 percent of Friday production left at closing, against roughly 14 percent on other weekdays.\nExhibit 4: ka'ak left is zero every Saturday, so it sold out.\nA day at the bakery: tally sheets go into a folder nobody uses.\nExhibit 6: the head baker could bake about 80 more ka'ak on Saturdays if told on Friday.", until: "what we still" },
      { at: "what we still", do: "debrief", doc: "olive", field: "unknowns", value: "How many Saturday customers leave without buying.\nHow much of the half price tray sells.", until: 1 },
    ],
  },
  {
    id: "w15", chapter: "Decide", voice: "mentor", text: "For Olive and Oven, I'd call it operations: production planning that ignores the weekly pattern. I'd nominate it, and the squad would measure the share of each day's production left at closing. Then you read it, change anything that isn't what you think, and sign.",
    steps: [
      { at: "the squad would measure", do: "debrief", doc: "olive", field: "kpi", value: "Share of daily production left at closing, by product", until: "Then you read" },
      { at: "and sign", do: "debrief", doc: "olive", field: "signedAt", value: 1 },
    ],
  },
  {
    id: "w16", chapter: "Your turn", voice: "mentor", text: "That's the method. Read the ends first, mark what matters, work the numbers, ask for what's missing, and decide. Now it's your turn. Open Olive and Oven and make your own notes. You may well disagree with me, and that's fine, as long as you can show why.",
    steps: [{ at: 0.1, do: "tab", doc: "olive", tab: "board" }],
  },
];

export const FILMS = { kickoff: KICKOFF, worked: WORKED } as const;
export const VOICES: Record<Voice, { name: string; sprite: "manager" | "mentor"; role: string }> = {
  manager: { name: "Your manager", sprite: "manager", role: "Virtual program lead" },
  mentor: { name: "Your mentor", sprite: "mentor", role: "Virtual senior analyst" },
};
