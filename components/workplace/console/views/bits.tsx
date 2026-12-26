"use client";
import { cn } from "@/lib/utils";
import { itemCode } from "../metrics";
import type { WorkItem, WorkKind } from "../types";

export const KIND_LABEL: Record<WorkKind, string> = { bug: "Bug", feature: "Feature", review: "Code review", incident: "Incident", document: "Document", task: "Task" };

export function KindTag({ kind }: { kind: WorkKind }) {
  return <span className={cn("rounded px-1.5 py-px text-[11.5px] font-medium", kind === "incident" ? "bg-destructive/10 text-brand-danger-ink" : "bg-secondary text-muted-foreground")}>{KIND_LABEL[kind]}</span>;
}

export { itemCode } from "../metrics";

export function ItemTitle({ item, className }: { item: WorkItem; className?: string }) {
  const code = itemCode(item);
  return <span className={className}>{code && <span className="text-muted-foreground">{code} </span>}{item.title}</span>;
}
