"use client";
import { useState } from "react";
import { FileText, PanelRightOpen, Search, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { HELP_STYLE, NO_PERMISSION, ago, can, pct, type cohortStats } from "../metrics";
import { INTERNSHIP_URL } from "../program";
import { Avatar, Button, Card, CopyLink, Field, Meter, Modal, StateChip, inputCls } from "../ui";

type Stats = ReturnType<typeof cohortStats>;
type Filter = "all" | "attention" | "on_track" | "invited";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "attention", label: "Needs attention" },
  { id: "on_track", label: "On track" },
  { id: "invited", label: "Invited" },
];

export default function Interns({ stats }: { stats: Stats }) {
  const { state } = useConsole();
  const nav = useNav();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const allowed = can(state, "interns");

  const q = query.trim().toLowerCase();
  const rows = stats.rows.filter(({ intern, stats: s }) =>
    (filter === "all" || (filter === "on_track" ? s.state === "on_track" || s.state === "finished" : s.state === filter)) &&
    (!q || `${intern.name} ${intern.email} ${intern.university} ${intern.major}`.toLowerCase().includes(q)));
  const countOf = (f: Filter) => f === "all" ? stats.rows.length : stats.rows.filter(r => (f === "on_track" ? r.stats.state === "on_track" || r.stats.state === "finished" : r.stats.state === f)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Interns</h1>
        </div>
        <div className="flex items-center gap-3">
          {!allowed && <span className="text-sm text-muted-foreground">{NO_PERMISSION.interns}</span>}
          <Button variant="primary" icon={UserPlus} onClick={() => setAdding(true)} disabled={!allowed} reason={NO_PERMISSION.interns}>Add intern</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <span className="sr-only">Search interns</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, email or university" className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter interns">
          {FILTERS.map(f => (
            <button key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
              className={cn("h-10 rounded-lg px-4 text-sm font-medium transition-colors", filter === f.id ? "bg-foreground text-white" : "border border-border bg-surface text-muted-foreground hover:text-foreground")}>
              {f.label} <span className="tabular-nums opacity-70">{countOf(f.id)}</span>
            </button>
          ))}
        </div>
      </div>

      <Card tour="interns">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="border-b border-border text-sm text-muted-foreground">
              <tr>
                <th className="px-6 py-3 font-medium">Intern</th>
                <th className="px-3 py-3 font-medium">Delivered</th>
                <th className="px-3 py-3 font-medium">On time</th>
                <th className="px-3 py-3 font-medium">Approved first time</th>
                <th className="px-3 py-3 font-medium">Mentor use</th>
                <th className="px-3 py-3 font-medium">Last active</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="sticky right-0 bg-surface px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && <tr><td colSpan={8} className="px-5 py-10 text-center text-muted-foreground">No interns match.</td></tr>}
              {rows.map(({ intern, stats: s }) => {
                const invited = intern.status === "invited";
                const onTime = pct(s.onTime, s.delivered);
                const first = pct(s.firstTime, s.prs);
                return (
                  <tr key={intern.id} className="align-middle">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={intern.name} email={intern.email} live={intern.source === "browser"} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-medium">{intern.name}{intern.source === "browser" && <span className="rounded bg-brand-success/10 px-1.5 text-xs font-semibold text-brand-success-ink">Live</span>}</p>
                          <p className="max-w-[240px] truncate text-muted-foreground">{invited ? intern.email : intern.university}</p>
                        </div>
                      </div>
                    </td>
                    <td className="w-[120px] px-3 py-4">
                      {invited ? <span className="text-muted-foreground">Not started</span> : <>
                        <p className="whitespace-nowrap tabular-nums">{s.delivered} of {s.due}</p>
                        <div className="mt-1.5"><Meter value={s.delivered} total={s.due} /></div>
                      </>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 tabular-nums">{invited || onTime === null ? <span className="text-muted-foreground">None yet</span> : <span className={cn(onTime < 70 && "font-medium text-brand-warn-ink")}>{onTime}%</span>}</td>
                    <td className="whitespace-nowrap px-3 py-4 tabular-nums">{invited || first === null ? <span className="text-muted-foreground">None yet</span> : `${s.firstTime} of ${s.prs}`}</td>
                    <td className="px-3 py-4">{invited ? <span className="text-muted-foreground">None</span> : <>
                      <p className="whitespace-nowrap">{HELP_STYLE[s.style].label}</p>
                    </>}</td>
                    <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{invited ? ago(intern.addedAt, nav.now) : ago(intern.lastActive, nav.now)}</td>
                    <td className="px-3 py-4"><StateChip state={s.state} /></td>
                    <td className="sticky right-0 bg-surface px-6 py-4 shadow-[-8px_0_8px_-8px_rgba(15,20,25,0.12)]">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" icon={PanelRightOpen} onClick={() => nav.openIntern(intern.id)}>Open</Button>
                        <Button size="sm" icon={FileText} onClick={() => nav.openReport(intern.id)} disabled={invited} reason="There is no work to report yet.">Report</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {adding && <AddIntern onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddIntern({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useConsole();
  const [form, setForm] = useState({ name: "", email: "", university: "", major: "" });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = form.name.trim().length > 1 && /^\S+@\S+\.\S+$/.test(form.email.trim());
  const server = state.mode === "server";
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const add = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const r = await Promise.resolve(dispatch({ type: "addIntern", intern: { name: form.name.trim(), email: form.email.trim(), university: form.university.trim(), major: form.major.trim() }, now: Date.now() }));
    setBusy(false);
    if (r?.error) { setError(r.error); return; }
    setLink(r?.link ?? `${window.location.origin}${INTERNSHIP_URL}`);
  };

  if (link) return (
    <Modal title="Intern added" onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <p className="text-sm">{form.name} is on the list as <strong>Invited</strong>. Send them this link to start the internship:</p>
      <CopyLink link={link} label="Invite link" />
      <p className="text-sm text-muted-foreground">{server
        ? `The link works once, for ${form.email.trim()}. Balesh does not email it yet, so send it yourself. You can copy it again from the intern's panel.`
        : "In this preview no email is sent. With accounts, Balesh emails the invitation and their progress appears here as they work."}</p>
    </Modal>
  );

  return (
    <Modal title="Add intern" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={UserPlus} onClick={add} disabled={!valid || busy} reason="Add a name and a valid email.">Add intern</Button></>}>
      {error && <p className="text-sm text-brand-danger-ink" role="alert">{error}</p>}
      <Field label="Full name">{id => <input id={id} value={form.name} onChange={set("name")} className={inputCls} autoFocus />}</Field>
      <Field label="Email" hint="Their invitation goes here.">{id => <input id={id} type="email" value={form.email} onChange={set("email")} className={inputCls} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="University">{id => <input id={id} value={form.university} onChange={set("university")} className={inputCls} />}</Field>
        <Field label="Major">{id => <input id={id} value={form.major} onChange={set("major")} className={inputCls} />}</Field>
      </div>
    </Modal>
  );
}
