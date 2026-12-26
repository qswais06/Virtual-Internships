"use client";
import { Check, PanelRightOpen, Trash2, Undo2 } from "lucide-react";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { NO_PERMISSION, allItems, assignedTo, can, dayLabel, factsFor, itemStatus, refDay } from "../metrics";
import type { ConsoleState } from "../types";
import { Avatar, Button, Drawer, StatusLabel } from "../ui";
import { ItemTitle, KindTag } from "./bits";
import TaskCard from "./TaskCard";

export const reviewerName = (state: ConsoleState, id: string) => (id === "mentor" ? "the virtual mentor" : state.members.find(m => m.id === id)?.name || "your team");

export default function TaskPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch } = useConsole();
  const nav = useNav();
  const item = allItems(state).find(i => i.id === id);
  if (!item) return null;
  const custom = item.source === "custom";
  const canReview = can(state, "review");
  const people = nav.interns.filter(i => i.status !== "invited" && assignedTo(item, i));

  return (
    <Drawer onClose={onClose}
      title={<div>
        <ItemTitle item={item} className="block text-xl font-semibold" />
        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground"><KindTag kind={item.kind} /> Due day {item.day}, {dayLabel(state, item.day)} · Reviewed by {reviewerName(state, item.reviewer)}</p>
      </div>}
      actions={custom ? <Button size="sm" variant="danger" icon={Trash2} disabled={!can(state, "tasks")} reason={NO_PERMISSION.tasks}
        onClick={() => { if (window.confirm(`Remove "${item.title}"? Marks of done for it are removed too.`)) { dispatch({ type: "removeTask", id: item.id }); onClose(); } }}>Remove task</Button> : undefined}>
      <div className="space-y-7">
        {item.spec
          ? <div className="rounded-xl border border-border p-6"><TaskCard spec={item.spec} day={item.day} from={reviewerName(state, item.reviewer)} preview /></div>
          : item.brief && <Section title="Brief"><p className="whitespace-pre-wrap leading-7">{item.brief}</p></Section>}
        {!item.spec && item.acceptance.length > 0 && (
          <Section title="What done looks like">
            <ul className="list-disc space-y-1 pl-5">{item.acceptance.map(a => <li key={a}>{a}</li>)}</ul>
          </Section>
        )}
        <Section title={`Interns ${people.length}`}>
          {people.length === 0 ? <p className="text-muted-foreground">No working interns are assigned.</p> : (
            <ul className="divide-y divide-border">
              {people.map(intern => {
                const f = factsFor(state, intern, item);
                const status = itemStatus(state, intern, item);
                return (
                  <li key={intern.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Avatar name={intern.name} email={intern.email} size={34} live={intern.source === "browser"} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{intern.name}</p>
                    </div>
                    <StatusLabel status={status} done={Boolean(f.doneDay)} />
                    {custom && (f.doneDay
                      ? <Button size="sm" icon={Undo2} disabled={!canReview} reason={NO_PERMISSION.review} onClick={() => dispatch({ type: "markDone", task: item.id, intern: intern.id, day: null })}>Undo</Button>
                      : <Button size="sm" icon={Check} disabled={!canReview} reason={NO_PERMISSION.review} onClick={() => dispatch({ type: "markDone", task: item.id, intern: intern.id, day: refDay(state, intern) })}>Mark done</Button>)}
                    <Button size="sm" icon={PanelRightOpen} onClick={() => nav.openIntern(intern.id)}>Open</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>
    </Drawer>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h3 className="mb-2 font-semibold">{title}</h3>{children}</section>;
}
