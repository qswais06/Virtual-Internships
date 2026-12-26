import { DAYS, eod, type DayPlan, type Task } from "./content/program";
import { totalDays, type CompanyTask, type State } from "./store";

// Every day of the internship, as the intern sees it. Days 1 to 10 are the program's; a company
// running the cohort can add days after that, one at a time. Each day's route also carries the
// company's tasks due that day, once they have arrived (never before the intern reaches the day).

const shortDate = (iso: string) => new Date(`${iso}T12:00:00`);
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The next Sunday to Thursday workday after the program's last day, n days on.
function extraDate(n: number) {
  const d = shortDate(DAYS[DAYS.length - 1].date);
  let left = n;
  while (left > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 5 && d.getDay() !== 6) left--; }
  return { date: d.toISOString().slice(0, 10), weekday: WEEKDAYS[d.getDay()] };
}

export const companyTasksOn = (state: State, day: number): CompanyTask[] =>
  (state.company?.tasks ?? []).filter(t => t.day === day && (state.company?.delivered ?? []).includes(t.id));

const companyStop = (t: CompanyTask): Task => ({
  id: `company-${t.id}`, title: t.title, detail: t.summary || `From ${t.code}. Open it for the full brief, hints and starter files.`,
  minutes: 60, open: { name: "company", id: t.id }, rule: { kind: "company", id: t.id },
});

export function planFor(state: State, day: number): DayPlan {
  const base = DAYS[day - 1];
  const extra = companyTasksOn(state, day).map(companyStop);
  if (base) {
    if (!extra.length) return base;
    // company work goes before the end of day standup
    const end = base.tasks.filter(t => t.rule.kind === "eod");
    return { ...base, tasks: [...base.tasks.filter(t => t.rule.kind !== "eod"), ...extra, ...end] };
  }
  const { date, weekday } = extraDate(day - DAYS.length);
  const name = state.company?.name ?? "your company";
  // only work that has arrived is named; a later day stays a closed door.
  const titles = companyTasksOn(state, day).map(t => t.title);
  return {
    day, week: 2, weekday, date,
    title: titles[0] ?? `Extra day from ${name}`,
    brief: [`Good morning. ${name} added this day to your internship.`, titles.length ? `Today's work comes from them: ${titles.join(", ")}. It's on your board and on today's route. Read the brief before you start, and send your work to the team when it's ready.` : "Use it to finish anything still open, then send your standup."],
    tasks: [...extra, eod(day, false)],
  };
}

export const allPlans = (state: State): DayPlan[] => Array.from({ length: totalDays(state) }, (_, i) => planFor(state, i + 1));
export const isLastDay = (state: State, day: number) => day >= totalDays(state);
