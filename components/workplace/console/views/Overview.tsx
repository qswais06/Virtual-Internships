"use client";
import { ArrowRight } from "lucide-react";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { HELP_STYLE, STATUS_LABEL, allItems, itemBreakdown, pct, type HelpStyle, type cohortStats } from "../metrics";
import { Avatar, Button, Card, Legend, Meter, SegBar, Tile, BAR_ORDER } from "../ui";
import { ItemTitle } from "./bits";

type Stats = ReturnType<typeof cohortStats>;

// The first screen: four numbers, who needs attention, how the mentor is used, and where
// every piece of work stands. One line per thing; the details live one click away.

export default function Overview({ stats }: { stats: Stats }) {
  const { state } = useConsole();
  const nav = useNav();
  const items = allItems(state);
  const onTime = pct(stats.onTime, stats.delivered);
  const firstTime = pct(stats.firstTime, stats.prs);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" data-tour="kpis">
        <Tile label="Interns working" value={stats.working} />
        <Tile label="On track" value={`${stats.onTrack} of ${stats.working}`} />
        <Tile label="Delivered on time" value={onTime === null ? "None yet" : `${onTime}%`} />
        <Tile label="Approved first time" value={firstTime === null ? "None yet" : `${firstTime}%`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Card tour="attention" title={<>Needs attention <span className="ml-1 font-normal text-muted-foreground">{stats.attention.length}</span></>} action={<Button size="sm" variant="ghost" icon={ArrowRight} onClick={() => nav.go("interns")}>All interns</Button>}>
          {stats.attention.length === 0 ? (
            <p className="px-6 pb-8 pt-4 text-muted-foreground">Everyone is on track.</p>
          ) : (
            <ul className="px-3 pb-3">
              {stats.attention.map(({ intern, stats: s }) => (
                <li key={intern.id}>
                  <button type="button" onClick={() => nav.openIntern(intern.id)} className="flex w-full items-center gap-4 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted">
                    <Avatar name={intern.name} email={intern.email} size={38} live={intern.source === "browser"} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{intern.name}</span>
                      <span className="block truncate text-muted-foreground">{s.reasons[0]}{s.reasons.length > 1 ? `, and ${s.reasons.length - 1} more` : ""}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium text-brand-dark">Open</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card tour="mentor" title="How interns use the mentor">
          <ul className="space-y-5 px-6 pb-6 pt-3">
            {(Object.keys(HELP_STYLE) as HelpStyle[]).map(k => (
              <li key={k}>
                <div className="flex items-baseline justify-between gap-3">
                  <span>{HELP_STYLE[k].label}</span>
                  <span className="tabular-nums text-muted-foreground">{stats.styles[k]}</span>
                </div>
                <div className="mt-2"><Meter value={stats.styles[k]} total={stats.working} /></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Work across the cohort" action={<Legend items={BAR_ORDER.filter(s => s !== "handed" && s !== "missed")} />}>
        <ul className="px-3 pb-3">
          {items.map(item => {
            const { counts, total } = itemBreakdown(state, nav.interns, item);
            const done = counts.on_time + counts.late;
            const text = BAR_ORDER.filter(s => counts[s]).map(s => `${counts[s]} ${STATUS_LABEL[s].toLowerCase()}`).join(", ");
            return (
              <li key={item.id}>
                <button type="button" onClick={() => nav.openTask(item.id)} title={text}
                  className="grid w-full grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted md:grid-cols-[64px_minmax(0,1fr)_minmax(180px,28%)_90px]">
                  <span className="text-muted-foreground">Day {item.day}</span>
                  <ItemTitle item={item} className="truncate" />
                  <SegBar counts={counts} total={total} className="col-span-2 md:col-span-1" />
                  <span className="hidden text-right tabular-nums text-muted-foreground md:block">{done} of {total}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
