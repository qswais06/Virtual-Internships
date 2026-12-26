"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Megaphone, PanelRightOpen, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConsole } from "../store";
import { useNav } from "../nav";
import { NO_PERMISSION, ago, can, viewerOf } from "../metrics";
import { Avatar, Button, NoAccess } from "../ui";

// One list of conversations on the left (an announcement to everyone first), the open
// conversation on the right. No folders, no hidden menus.

export default function Messages({ thread, setThread }: { thread: string; setThread: (t: string) => void }) {
  const { state, dispatch } = useConsole();
  const nav = useNav();
  const [text, setText] = useState("");
  const listEnd = useRef<HTMLDivElement>(null);
  const allowed = can(state, "message");
  const viewer = viewerOf(state);

  const threads = useMemo(() => {
    const last = (id: string) => state.messages[id]?.at(-1)?.at ?? 0;
    return [...nav.interns].sort((a, b) => last(b.id) - last(a.id) || a.name.localeCompare(b.name));
  }, [nav.interns, state.messages]);
  const intern = nav.interns.find(i => i.id === thread);
  const messages = state.messages[thread] ?? [];
  const unread = (id: string) => (state.messages[id] ?? []).filter(m => m.from === "intern" && m.at > (state.read[id] ?? 0)).length;

  useEffect(() => { dispatch({ type: "read", thread, at: Date.now() }); }, [thread, messages.length, dispatch]);
  useEffect(() => { listEnd.current?.scrollIntoView({ block: "end" }); }, [thread, messages.length]);

  const send = () => {
    const body = text.trim();
    if (!body || !allowed) return;
    dispatch({ type: "send", thread, message: { id: `msg-${Date.now().toString(36)}`, from: viewer.id, text: body, at: Date.now() } });
    setText("");
  };
  const nameOf = (from: string) => (from === "intern" ? intern?.name ?? "Intern" : state.members.find(m => m.id === from)?.name || "Your team");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Messages</h1>
      </div>
      <div data-tour="messages" className="grid overflow-hidden rounded-xl border border-border bg-surface md:grid-cols-[340px_1fr]" style={{ minHeight: "calc(100dvh - 230px)" }}>
        <aside className="border-b border-border md:border-b-0 md:border-r">
          <button type="button" onClick={() => setThread("all")} aria-current={thread === "all" ? "true" : undefined}
            className={cn("flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors", thread === "all" ? "bg-brand/10" : "hover:bg-muted")}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-foreground text-white"><Megaphone className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Everyone</span>
              <span className="block truncate text-muted-foreground">Announcement to all</span>
            </span>
          </button>
          <ul className="max-h-[calc(100dvh-300px)] overflow-y-auto">
            {threads.map(i => {
              const last = state.messages[i.id]?.at(-1);
              const n = unread(i.id);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => setThread(i.id)} aria-current={thread === i.id ? "true" : undefined}
                    className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", thread === i.id ? "bg-brand/10" : "hover:bg-muted")}>
                    <Avatar name={i.name} email={i.email} live={i.source === "browser"} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("truncate", n ? "font-semibold" : "font-medium")}>{i.name}</span>
                        {last && <span className="shrink-0 text-xs text-muted-foreground">{ago(last.at, nav.now)}</span>}
                      </span>
                      <span className={cn("block truncate text-sm", n ? "text-foreground" : "text-muted-foreground")}>{last ? `${last.from === "intern" ? "" : `${nameOf(last.from).split(" ")[0]}: `}${last.text}` : "No messages yet"}</span>
                    </span>
                    {n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white">{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="flex min-w-0 flex-col">
          <header className="flex items-center gap-3 border-b border-border px-5 py-3">
            {intern ? <Avatar name={intern.name} email={intern.email} live={intern.source === "browser"} /> : <span className="grid h-8 w-8 place-items-center rounded-full bg-foreground text-white"><Megaphone className="h-4 w-4" /></span>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{intern ? intern.name : "Everyone"}</p>
              <p className="truncate text-sm text-muted-foreground">{intern ? intern.university || intern.email : "Every intern receives this"}</p>
            </div>
            {intern && <Button size="sm" icon={PanelRightOpen} onClick={() => nav.openIntern(intern.id)}>Open intern</Button>}
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-muted px-5 py-4" style={{ maxHeight: "calc(100dvh - 330px)", minHeight: 360 }}>
            {messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No messages yet. Say hello, or ask how their work is going.</p>}
            {messages.map(m => {
              const mine = m.from !== "intern";
              return (
                <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[70%] rounded-xl px-4 py-3", mine ? "bg-brand text-white" : "border border-border bg-surface")}>
                    <p className={cn("mb-1 text-xs font-medium", mine ? "text-white/80" : "text-muted-foreground")}>{nameOf(m.from)} · {ago(m.at, nav.now)}</p>
                    <p className="whitespace-pre-wrap leading-6">{m.text}</p>
                  </div>
                </div>
              );
            })}
            <div ref={listEnd} />
          </div>

          <div className="border-t border-border px-5 py-3" data-tour="composer">
            {allowed ? (
              <div className="flex items-end gap-2">
                <label className="flex-1">
                  <span className="sr-only">Message</span>
                  <textarea value={text} onChange={e => setText(e.target.value)} rows={2}
                    onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                    placeholder={intern ? `Message ${intern.name.split(" ")[0]}` : "Write an announcement to every intern"}
                    className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
                </label>
                <Button variant="primary" icon={Send} onClick={send} disabled={!text.trim()} reason="Write a message first.">{intern ? "Send" : "Send to everyone"}</Button>
              </div>
            ) : <NoAccess text={NO_PERMISSION.message} />}
            <p className="mt-2 text-sm text-muted-foreground">Sending as {viewer.name}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
