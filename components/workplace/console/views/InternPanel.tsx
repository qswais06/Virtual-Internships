"use client";
import { useState } from "react";
import { AlertTriangle, Check, FileText, MessageSquare, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { HELP_KIND_LABEL, HELP_STYLE, NO_PERMISSION, SKILLS, ago, can, helpCounts, internStats, pct, refDay, sentence, skillEvidence } from "../metrics";
import type { HelpEvent, Intern } from "../types";
import { Avatar, Button, CopyLink, Drawer, NoAccess, StateChip, StatusLabel } from "../ui";
import { internInviteLink } from "../server";
import { ItemTitle } from "./bits";

// One intern: four numbers, what needs attention, then one tab at a time so the panel never
// shows everything at once.

type TabId = "work" | "mentor" | "skills" | "standups" | "notes";
type Stats = ReturnType<typeof internStats>;

export default function InternPanel({ intern, onClose }: { intern: Intern; onClose: () => void }) {
  const { state, dispatch } = useConsole();
  const nav = useNav();
  const [tab, setTab] = useState<TabId>("work");
  const s = internStats(state, intern, nav.now);
  const invited = intern.status === "invited";
  const onTime = pct(s.onTime, s.delivered);
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "work", label: "Work", count: s.items.filter(x => x.status !== "upcoming" || x.facts.doneDay).length },
    { id: "mentor", label: "Mentor use", count: s.helpTotal },
    { id: "skills", label: "Skills" },
    { id: "standups", label: "Daily updates", count: intern.standups.length },
    { id: "notes", label: "Team notes" },
  ];

  return (
    <Drawer onClose={onClose} wide
      title={
        <div className="flex items-center gap-4">
          <Avatar name={intern.name} email={intern.email} size={48} live={intern.source === "browser"} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2.5 text-xl font-semibold">{intern.name} <StateChip state={s.state} /></p>
            <p className="truncate text-muted-foreground">{[intern.university, intern.major].filter(Boolean).join(" · ") || intern.email}</p>
          </div>
        </div>
      }
      actions={<>
        <Button icon={MessageSquare} onClick={() => nav.message(intern.id)}>Message</Button>
        <Button icon={FileText} onClick={() => nav.openReport(intern.id)} disabled={invited} reason="There is no work to report yet.">Report</Button>
        {(intern.source === "added" || (intern.source === "server" && invited)) && <Button variant="danger" icon={Trash2} disabled={!can(state, "interns")} reason={NO_PERMISSION.interns} onClick={() => { if (window.confirm(`Remove ${intern.name} from the cohort?`)) { dispatch({ type: "removeIntern", id: intern.id }); onClose(); } }}>Remove</Button>}
      </>}>
      {invited ? (
        <div className="space-y-6">
          <p className="text-muted-foreground">Invited {ago(intern.addedAt, nav.now).toLowerCase()}. Their work shows here once they start.</p>
          {intern.invite && <div><p className="mb-2 font-medium">Invite link</p><CopyLink link={internInviteLink(window.location.origin, intern.invite)} label="Invite link" /></div>}
        </div>
      ) : (
        <div className="space-y-7">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4" data-tour="intern-stats">
            <Stat label="Delivered" value={`${s.delivered} of ${s.due}`} />
            <Stat label="On time" value={onTime === null ? "None yet" : `${onTime}%`} />
            <Stat label="Approved first time" value={s.prs ? `${s.firstTime} of ${s.prs}` : "None yet"} />
            <Stat label="Last active" value={ago(intern.lastActive, nav.now)} />
          </dl>

          {s.reasons.length > 0 && (
            <div className="flex gap-3 rounded-lg bg-brand-warn/10 px-4 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-warn-ink" aria-label="Needs attention" />
              <ul className="space-y-1">{s.reasons.map(r => <li key={r}>{r}</li>)}</ul>
            </div>
          )}

          <div data-tour="intern-detail">
            <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Intern details">
              {tabs.map(t => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={cn("-mb-px inline-flex h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3 font-medium transition-colors",
                    tab === t.id ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  {t.label}{t.count !== undefined && <span className="text-sm text-muted-foreground">{t.count}</span>}
                </button>
              ))}
            </div>
            <div className="pt-5" role="tabpanel">
              {tab === "work" && <WorkList intern={intern} items={s.items} />}
              {tab === "mentor" && <MentorUse intern={intern} style={s.style} />}
              {tab === "skills" && <Skills intern={intern} s={s} />}
              {tab === "standups" && <Standups intern={intern} />}
              {tab === "notes" && (can(state, "review")
                ? <NoteBox key={intern.id} initial={state.notes[intern.id] ?? ""} onSave={text => dispatch({ type: "note", intern: intern.id, text })} />
                : <>{state.notes[intern.id] ? <p className="whitespace-pre-wrap">{state.notes[intern.id]}</p> : <p className="text-muted-foreground">No notes yet.</p>}<div className="mt-3"><NoAccess text={NO_PERMISSION.review} /></div></>)}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function WorkList({ intern, items }: { intern: Intern; items: Stats["items"] }) {
  const { state, dispatch } = useConsole();
  const [later, setLater] = useState(false);
  const canReview = can(state, "review");
  const upcoming = items.filter(x => x.status === "upcoming" && !x.facts.doneDay);
  const list = later ? items : items.filter(x => !upcoming.includes(x));
  return (
    <>
      <ul className="divide-y divide-border">
        {list.map(({ item, status, facts }) => {
          const detail = facts.doneDay
            ? [facts.evidence, facts.reviewRounds && facts.reviewRounds > 1 ? `${facts.reviewRounds} review rounds` : null].filter(Boolean).join(" · ")
            : facts.stage ? sentence(facts.stage) : "";
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3.5">
              <span className="w-14 shrink-0 text-muted-foreground">Day {item.day}</span>
              <div className="min-w-0 flex-1">
                <ItemTitle item={item} className="block truncate" />
                {detail && <p className="truncate text-muted-foreground">{detail}</p>}
              </div>
              <StatusLabel status={status} done={Boolean(facts.doneDay)} />
              {item.source === "custom" && (facts.doneDay
                ? <Button size="sm" icon={Undo2} disabled={!canReview} reason={NO_PERMISSION.review} onClick={() => dispatch({ type: "markDone", task: item.id, intern: intern.id, day: null })}>Undo</Button>
                : <Button size="sm" icon={Check} disabled={!canReview} reason={NO_PERMISSION.review} onClick={() => dispatch({ type: "markDone", task: item.id, intern: intern.id, day: refDay(state, intern) })}>Mark done</Button>)}
            </li>
          );
        })}
      </ul>
      {upcoming.length > 0 && <Button size="sm" variant="ghost" className="mt-3" onClick={() => setLater(v => !v)}>{later ? "Hide work not due yet" : `Show ${upcoming.length} not due yet`}</Button>}
    </>
  );
}

const KIND_TAG: Record<HelpEvent["kind"], string> = { hint: "Hint", shown: "Shown", asked: "Asked", declared: "Declared" };

function MentorUse({ intern, style }: { intern: Intern; style: keyof typeof HELP_STYLE }) {
  const [all, setAll] = useState(false);
  const c = helpCounts(intern);
  const list = all ? intern.help : intern.help.slice(0, 5);
  return (
    <div className="space-y-6">
      <p className="text-lg font-medium">{HELP_STYLE[style].label}</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {(Object.keys(HELP_KIND_LABEL) as HelpEvent["kind"][]).map(k => (
          <div key={k}>
            <dt className="text-sm text-muted-foreground">{HELP_KIND_LABEL[k]}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{c[k]}</dd>
          </div>
        ))}
      </dl>
      {intern.help.length === 0 ? <p className="text-muted-foreground">No help used yet.</p> : (
        <div>
          <ul className="divide-y divide-border">
            {list.map(e => (
              <li key={e.id} className="flex gap-4 py-3.5">
                <span className="w-16 shrink-0 text-muted-foreground">{KIND_TAG[e.kind]}</span>
                <div className="min-w-0 flex-1">
                  <p>{e.text}</p>
                  <p className="text-muted-foreground">Day {e.day}{e.item ? `, ${e.item}` : ""}{e.after.includes("still open") ? ". The step is still open." : ""}</p>
                </div>
              </li>
            ))}
          </ul>
          {intern.help.length > 5 && <Button size="sm" variant="ghost" className="mt-3" onClick={() => setAll(a => !a)}>{all ? "Show fewer" : `Show all ${intern.help.length}`}</Button>}
        </div>
      )}
    </div>
  );
}

function Skills({ intern, s }: { intern: Intern; s: Stats }) {
  const ev = skillEvidence(intern, s);
  return (
    <dl className="divide-y divide-border">
      {SKILLS.map(k => (
        <div key={k.id} className="grid gap-1 py-3.5 sm:grid-cols-[220px_1fr]">
          <dt className="font-medium">{k.label}</dt>
          <dd className="text-muted-foreground">{ev[k.id]}</dd>
        </div>
      ))}
    </dl>
  );
}

function Standups({ intern }: { intern: Intern }) {
  const list = [...intern.standups].reverse();
  if (!list.length) return <p className="text-muted-foreground">No daily updates sent yet.</p>;
  return (
    <ul className="divide-y divide-border">
      {list.map(u => (
        <li key={u.day} className="flex gap-4 py-3.5">
          <span className="w-14 shrink-0 text-muted-foreground">Day {u.day}</span>
          <div className="min-w-0 flex-1 space-y-1">
            {u.did && <p>{u.did}</p>}
            {u.found && <p className="text-muted-foreground">{u.found}</p>}
            {u.blocked && <p className="text-brand-warn-ink">{u.blocked}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function NoteBox({ initial, onSave }: { initial: string; onSave: (t: string) => void }) {
  const [text, setText] = useState(initial);
  const dirty = text !== initial;
  return (
    <div>
      <p className="mb-3 text-muted-foreground">Only your team sees these.</p>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={5} aria-label="Team notes"
        className="w-full rounded-lg border border-border bg-surface px-3.5 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
      <div className="mt-3 flex items-center gap-3">
        <Button variant="primary" icon={Check} disabled={!dirty} reason="No changes to save." onClick={() => onSave(text)}>Save note</Button>
        {!dirty && initial && <span className="text-muted-foreground">Saved</span>}
      </div>
    </div>
  );
}
