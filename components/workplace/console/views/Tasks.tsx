"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { BAR_ORDER, Button, Card, Legend, SegBar } from "../ui";
import { NO_PERMISSION, allItems, can, dayLabel, daysOf, itemBreakdown } from "../metrics";
import { ItemTitle, KindTag } from "./bits";
import TaskWizard, { hasTaskDraft } from "./TaskWizard";

export default function Tasks() {
  const { state } = useConsole();
  const nav = useNav();
  // Reopen an unfinished Add task draft after a reload.
  const [adding, setAdding] = useState(hasTaskDraft);
  const items = allItems(state);
  const days = Array.from({ length: daysOf(state) }, (_, i) => i + 1).filter(d => items.some(i => i.day === d));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Tasks</h1>
        </div>
        <div className="flex items-center gap-3">
          {!can(state, "tasks") && <span className="text-sm text-muted-foreground">{NO_PERMISSION.tasks}</span>}
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)} disabled={!can(state, "tasks")} reason={NO_PERMISSION.tasks}>Add task</Button>
        </div>
      </div>
      <Legend items={BAR_ORDER.filter(s => s !== "handed")} />

      <Card tour="tasks">
        <ul className="px-3 py-3">
          {days.map(day => (
            <li key={day}>
              <p className="px-3 pb-1 pt-4 text-sm font-semibold first:pt-1">Day {day} <span className="font-normal text-muted-foreground">· {dayLabel(state, day)}{day === state.today ? " · today" : ""}</span></p>
              <ul>
                {items.filter(i => i.day === day).map(item => {
                  const { counts, total } = itemBreakdown(state, nav.interns, item);
                  const done = counts.on_time + counts.late;
                  return (
                    <li key={item.id} data-tour={item.source === "custom" ? "custom-task" : undefined}>
                      <button type="button" onClick={() => nav.openTask(item.id)}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted md:grid-cols-[minmax(0,1fr)_minmax(180px,26%)_90px_auto]">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <KindTag kind={item.kind} />
                          <ItemTitle item={item} className="truncate" />
                          {item.source === "custom" && <span className="shrink-0 text-sm text-brand-dark">Yours</span>}
                        </span>
                        <SegBar counts={counts} total={total} className="hidden md:flex" />
                        <span className="hidden text-right tabular-nums text-muted-foreground md:block">{done} of {total}</span>
                        <span className="text-sm font-medium text-brand-dark">Open</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </Card>

      {adding && <TaskWizard onClose={() => setAdding(false)} />}
    </div>
  );
}
