"use client";
import { useState } from "react";
import { Check, Minus, Trash2, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { NO_PERMISSION, PERMISSIONS, ROLES, can, roleLabel, viewerOf } from "../metrics";
import type { Member, Role } from "../types";
import { Avatar, Button, Card, CopyLink, Field, Modal, inputCls } from "../ui";
import { memberInviteLink } from "../server";

export default function Team() {
  const { state, dispatch } = useConsole();
  const [inviting, setInviting] = useState(false);
  const allowed = can(state, "team");
  const viewer = viewerOf(state);
  const owners = state.members.filter(m => m.role === "owner").length;

  // Admins run the team but only an owner changes another admin or an owner.
  const lockReason = (m: Member): string | null => {
    if (!allowed) return NO_PERMISSION.team;
    if (m.id === viewer.id) return "You cannot change your own role.";
    if ((m.role === "owner" || m.role === "admin") && viewer.role !== "owner") return "Only an owner can change an admin or an owner.";
    if (m.role === "owner" && owners === 1) return "A program always keeps one owner.";
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Team</h1>
        </div>
        <div className="flex items-center gap-3">
          {!allowed && <span className="text-sm text-muted-foreground">{NO_PERMISSION.team}</span>}
          <Button variant="primary" icon={UserPlus} onClick={() => setInviting(true)} disabled={!allowed} reason={NO_PERMISSION.team}>Invite teammate</Button>
        </div>
      </div>

      <Card tour="team">
        <ul className="divide-y divide-border">
          {state.members.map(m => {
            const lock = lockReason(m);
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-6 py-4">
                <Avatar name={m.name} email={m.email} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {m.name || m.email}
                    {m.id === viewer.id && <span className="rounded bg-secondary px-1.5 text-xs text-muted-foreground">You</span>}
                    {m.status === "invited" && <span className="rounded bg-brand-warn/15 px-1.5 text-xs font-medium text-brand-warn-ink">Invite sent</span>}
                  </p>
                  <p className="truncate text-muted-foreground">{m.title || m.email}</p>
                  {m.invite && <div className="mt-2 max-w-md"><CopyLink link={memberInviteLink(window.location.origin, m.invite)} label={`Invite link for ${m.email}`} /></div>}
                </div>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  Role
                  <select value={m.role} disabled={Boolean(lock)} title={lock ?? undefined} onChange={e => dispatch({ type: "role", id: m.id, role: e.target.value as Role })}
                    className="h-10 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground outline-none focus:border-brand disabled:cursor-not-allowed disabled:opacity-60">
                    {ROLES.filter(r => viewer.role === "owner" || (r.id !== "owner" && r.id !== "admin") || r.id === m.role).map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </label>
                <Button size="sm" variant="danger" icon={Trash2} disabled={Boolean(lock) || m.role === "owner"} reason={lock ?? "Make someone else the owner first."}
                  onClick={() => { if (window.confirm(`Remove ${m.name || m.email} from the team?`)) dispatch({ type: "removeMember", id: m.id }); }}>Remove</Button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="What each role can do">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead className="border-b border-border text-sm text-muted-foreground">
              <tr>
                <th className="px-6 py-3 text-left font-medium">Permission</th>
                {ROLES.map(r => <th key={r.id} className="px-3 py-3 text-center font-medium">{r.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PERMISSIONS.map(p => (
                <tr key={p.id}>
                  <td className="px-6 py-3">{p.label}</td>
                  {ROLES.map(r => (
                    <td key={r.id} className="px-3 py-3 text-center">
                      {p.roles.includes(r.id)
                        ? <Check className="mx-auto h-4 w-4 text-brand-success-ink" aria-label="Yes" />
                        : <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" aria-label="No" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {inviting && <Invite onClose={() => setInviting(false)} ownerView={viewer.role === "owner"} />}
    </div>
  );
}

function Invite({ onClose, ownerView }: { onClose: () => void; ownerView: boolean }) {
  const { dispatch } = useConsole();
  const [form, setForm] = useState({ name: "", email: "", title: "", role: "reviewer" as Role });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const valid = /^\S+@\S+\.\S+$/.test(form.email.trim());
  const roles = ROLES.filter(r => ownerView || (r.id !== "owner" && r.id !== "admin"));
  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const r = await Promise.resolve(dispatch({ type: "invite", member: { name: form.name.trim(), email: form.email.trim(), title: form.title.trim(), role: form.role }, now: Date.now() }));
    setBusy(false);
    if (r?.error) { setError(r.error); return; }
    if (r?.link) setLink(r.link); else onClose();
  };
  if (link) return (
    <Modal title="Teammate invited" onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <p className="text-sm">Send {form.name.trim() || form.email.trim()} this link. It works once, for {form.email.trim()}.</p>
      <CopyLink link={link} label="Invite link" />
      <p className="text-sm text-muted-foreground">You can copy it again from the team list while the invite is open.</p>
    </Modal>
  );
  return (
    <Modal title="Invite teammate" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={UserPlus} onClick={send} disabled={!valid || busy} reason="Add a valid work email.">Send invite</Button></>}>
      {error && <p className="text-sm text-brand-danger-ink" role="alert">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">{id => <input id={id} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={inputCls} autoFocus />}</Field>
        <Field label="Job title">{id => <input id={id} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className={inputCls} />}</Field>
      </div>
      <Field label="Work email">{id => <input id={id} type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className={inputCls} />}</Field>
      <fieldset data-tour="roles">
        <legend className="text-sm font-medium">Role</legend>
        <div className="mt-1.5 space-y-2">
          {roles.map(r => (
            <label key={r.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-3", form.role === r.id ? "border-brand bg-brand/5" : "border-border hover:bg-muted")}>
              <input type="radio" name="role" className="mt-1 accent-brand" checked={form.role === r.id} onChange={() => setForm(f => ({ ...f, role: r.id }))} />
              <span><span className="block text-sm font-medium">{roleLabel(r.id)}</span><span className="block text-sm text-muted-foreground">{r.line}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      
    </Modal>
  );
}
