"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, Flag, Mail, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InternStats, ItemStatus } from "./metrics";
import { STATUS_LABEL } from "./metrics";

// Small building blocks for the company console. Every action is a labelled button that is
// always on screen; nothing appears only on hover.

export const initials = (name: string, email = "") => {
  const words = (name || email).replace(/@.*/, "").split(/[\s._]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "?";
};

export function Avatar({ name, email, size = 32, live }: { name: string; email?: string; size?: number; live?: boolean }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full bg-brand/10 font-semibold text-brand-dark" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {initials(name, email)}
      {live && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-brand-success" />}
    </span>
  );
}

type BtnProps = { children: ReactNode; onClick?: () => void; icon?: LucideIcon; variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; disabled?: boolean; reason?: string; type?: "button" | "submit"; className?: string; label?: string };
export function Button({ children, onClick, icon: Icon, variant = "secondary", size = "md", disabled, reason, type = "button", className, label }: BtnProps) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={disabled ? reason : undefined} aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "h-9 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-brand text-white hover:bg-brand-dark",
        variant === "secondary" && "border border-border bg-surface text-foreground hover:bg-muted",
        variant === "ghost" && "text-brand-dark hover:bg-brand/10",
        variant === "danger" && "border border-border bg-surface text-brand-danger-ink hover:bg-destructive/10",
        className,
      )}>
      {Icon && <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ title, action, children, className, sub, tour }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; tour?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-surface", className)} data-tour={tour}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 px-6 pb-2 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
            {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "warn" | "good" }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-6 py-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-2 text-4xl font-semibold leading-none tracking-tight", tone === "warn" ? "text-brand-warn-ink" : "text-foreground")}>{value}</p>
      {sub && <p className="mt-2 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

const STATE_CHIP: Record<InternStats["state"], { label: string; icon: LucideIcon; cls: string }> = {
  on_track: { label: "On track", icon: CheckCircle2, cls: "bg-brand-success/10 text-brand-success-ink" },
  attention: { label: "Needs attention", icon: AlertTriangle, cls: "bg-brand-warn/15 text-brand-warn-ink" },
  invited: { label: "Invited", icon: Mail, cls: "bg-secondary text-muted-foreground" },
  finished: { label: "Finished", icon: Flag, cls: "bg-brand/10 text-brand-dark" },
};
export function StateChip({ state }: { state: InternStats["state"] }) {
  const c = STATE_CHIP[state];
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium", c.cls)}><c.icon className="h-3 w-3" aria-hidden />{c.label}</span>;
}

// Item status colours, used by dots, the stacked bars and their legend.
export const STATUS_FILL: Record<ItemStatus, string> = {
  on_time: "bg-brand-success", late: "bg-brand-warn", overdue: "bg-destructive", missed: "bg-destructive", handed: "bg-brand-warn",
  today: "bg-brand", upcoming: "bg-border",
};
const STATUS_TEXT: Record<ItemStatus, string> = {
  on_time: "text-brand-success-ink", late: "text-brand-warn-ink", overdue: "text-brand-danger-ink", missed: "text-brand-danger-ink", handed: "text-brand-warn-ink",
  today: "text-brand-dark", upcoming: "text-muted-foreground",
};
const STATUS_ICON: Record<ItemStatus, LucideIcon> = { on_time: CheckCircle2, late: Clock, overdue: AlertTriangle, missed: AlertTriangle, handed: Clock, today: Clock, upcoming: Clock };
export function StatusLabel({ status, done }: { status: ItemStatus; done?: boolean }) {
  const Icon = STATUS_ICON[status];
  const label = status === "today" && !done ? "Due today" : STATUS_LABEL[status];
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium", STATUS_TEXT[status])}><Icon className="h-3.5 w-3.5" aria-hidden />{label}</span>;
}

// One whole split into parts: on time, late, overdue or missed, due today, not due yet.
export const BAR_ORDER: ItemStatus[] = ["on_time", "late", "overdue", "missed", "handed", "today", "upcoming"];
export function SegBar({ counts, total, className }: { counts: Record<ItemStatus, number>; total: number; className?: string }) {
  const parts = BAR_ORDER.filter(s => counts[s] > 0);
  const text = parts.map(s => `${counts[s]} ${STATUS_LABEL[s].toLowerCase()}`).join(", ");
  return (
    <div className={cn("flex h-2 w-full gap-[2px] overflow-hidden rounded-full", className)} role="img" aria-label={text || "No interns"} title={text}>
      {total === 0 ? <span className="h-full w-full rounded-full bg-border" /> : parts.map(s => <span key={s} className={cn("h-full rounded-full", STATUS_FILL[s])} style={{ width: `${(counts[s] / total) * 100}%` }} />)}
    </div>
  );
}

export function Legend({ items }: { items: ItemStatus[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
      {items.map(s => <li key={s} className="inline-flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", STATUS_FILL[s])} />{STATUS_LABEL[s]}</li>)}
    </ul>
  );
}

export function Meter({ value, total }: { value: number; total: number }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-brand/10">
      <span className="block h-full rounded-full bg-brand" style={{ width: `${total ? Math.min(100, (value / total) * 100) : 0}%` }} />
    </span>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

// A panel that slides in from the right over the page, so details never need a new page.
export function Drawer({ title, onClose, actions, children, wide }: { title: ReactNode; onClose: () => void; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return createPortal(
    <div className="emp fixed inset-0 z-[80] print:hidden">
      <div className="absolute inset-0 bg-[#0F1419]/30" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" className={cn("absolute inset-y-0 right-0 flex w-full flex-col bg-surface text-[15px] shadow-2xl outline-none", wide ? "max-w-[860px]" : "max-w-[640px]")}>
        <header className="flex items-start gap-3 border-b border-border px-8 py-5">
          <div className="min-w-0 flex-1">{title}</div>
          <Button icon={X} size="sm" onClick={onClose}>Close</Button>
        </header>
        {actions && <div className="flex flex-wrap gap-2 px-8 pt-5">{actions}</div>}
        <div className="flex-1 overflow-y-auto px-8 py-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  useEscape(onClose);
  return createPortal(
    <div className="emp fixed inset-0 z-[90] flex items-center justify-center p-4 print:hidden">
      <div className="absolute inset-0 bg-[#0F1419]/35" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-[90dvh] w-full max-w-xl flex-col rounded-xl border border-border bg-surface shadow-2xl">
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <Button icon={X} size="sm" variant="ghost" onClick={onClose} label="Close">Close</Button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">{children}</div>
        <footer className="flex justify-end gap-2 border-t border-border px-5 py-3.5">{footer}</footer>
      </div>
    </div>,
    document.body,
  );
}

export const inputCls = "mt-1.5 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-brand focus:ring-2 focus:ring-brand/15";

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium text-foreground">{label}</label>
      {children(id)}
      {hint && <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function NoAccess({ text }: { text: string }) {
  return <p className="rounded-lg bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">{text}</p>;
}

// A link with a Copy button beside it, for invite links.
export function CopyLink({ link, label }: { link: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={link} onFocus={e => e.currentTarget.select()} className={cn(inputCls, "mt-0 min-w-0 flex-1 text-[13px]")} aria-label={label} />
      <Button icon={copied ? Check : Copy} onClick={() => { navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? "Copied" : "Copy"}</Button>
    </div>
  );
}
