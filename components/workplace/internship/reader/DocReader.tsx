"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpenCheck, Check, ClipboardList, FileText, Inbox, LayoutGrid, MessageCircle, Pin, Star, Trash2, X } from "lucide-react";
import type { Block, CaseId, Category, DocId, HighlightColor } from "../types";
import { CASE_BY_ID, CATEGORIES, COLORS, docById } from "../content/program";
import { clock, newId, useStore, type CellAnchor, type Evidence, type TextAnchor } from "../store";
import { evidenceFor, readShare } from "../selectors";
import { useNav } from "../nav";
import HighlightText from "./HighlightText";
import ExhibitView, { type MarkProps } from "./ExhibitView";
import { offsetWithin, type Mark } from "./segments";
import { readers } from "./registry";
import { docTexts, receivedExhibits } from "./texts";
import MentorPanel from "../mentor/MentorPanel";
import DebriefEditor from "../mentor/DebriefEditor";
import CaseBoard from "../mentor/CaseBoard";
import RequestComposer from "../messages/RequestComposer";
import s from "./reader.module.css";
import p from "../panel.module.css";

const NO_MARKS: Mark[] = [];

type Drawer = null | { kind: "exhibit"; id: string } | { kind: "mentor"; seed?: string } | { kind: "request"; seed?: string };
type Tab = "case" | "board" | "debrief";

export default function DocReader({ doc, initialExhibit }: { doc: DocId; initialExhibit?: string }) {
  const { state, dispatch } = useStore();
  const nav = useNav();
  const d = docById(doc);
  const isCase = doc !== "brief";
  const c = isCase ? CASE_BY_ID[doc as CaseId] : null;
  const [tab, setTab] = useState<Tab>("case");
  const [drawer, setDrawer] = useState<Drawer>(initialExhibit ? { kind: "exhibit", id: initialExhibit } : null);
  const [toolbar, setToolbar] = useState<null | { x: number; y: number; anchor: TextAnchor }>(null);
  const [active, setActive] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const marginRef = useRef<HTMLElement>(null);

  const exhibits = useMemo(() => [...d.exhibits, ...receivedExhibits(doc, state.received)], [d.exhibits, doc, state.received]);
  const texts = useMemo(() => docTexts(doc, state.received), [doc, state.received]);
  const evidence = useMemo(() => evidenceFor(state, doc), [state, doc]);
  const marksByBlock = useMemo(() => {
    const m = new Map<string, Mark[]>();
    for (const e of evidence) if (e.anchor.kind === "text") {
      const list = m.get(e.anchor.block) ?? [];
      list.push({ id: e.id, start: e.anchor.start, end: e.anchor.end, color: e.color, quote: e.anchor.quote });
      m.set(e.anchor.block, list);
    }
    return m;
  }, [evidence]);

  const openExhibit = useCallback((number: string) => {
    const ex = exhibits.find(e => e.number === number);
    if (ex) setDrawer({ kind: "exhibit", id: ex.id });
  }, [exhibits]);

  const focusNote = useCallback((id: string) => {
    setTab("case");
    setActive(id);
    requestAnimationFrame(() => {
      const el = marginRef.current?.querySelector<HTMLElement>(`[data-note="${id}"]`);
      const stacked = el ? getComputedStyle(el).position !== "absolute" : false;
      if (stacked) el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.querySelector("textarea")?.focus({ preventScroll: !stacked });
    });
  }, []);

  const markProps = useMemo<MarkProps>(() => ({ marksFor: id => marksByBlock.get(id) ?? NO_MARKS, fresh, onMark: focusNote, onExhibit: openExhibit }), [marksByBlock, fresh, focusNote, openExhibit]);

  const day = state.day;
  const create = useCallback((anchor: TextAnchor | CellAnchor, color: HighlightColor) => {
    const id = newId("ev");
    dispatch({ type: "addEvidence", evidence: { id, doc, anchor, color, note: "", at: clock(), day } });
    setFresh(id);
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
    focusNote(id);
    return id;
  }, [dispatch, doc, day, focusNote]);
  const onPin = useCallback((anchor: CellAnchor) => { create(anchor, "number"); }, [create]);

  // Selection → highlight toolbar
  function captureSelection() {
    if (nav.demo) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { setToolbar(null); return; }
    const range = sel.getRangeAt(0);
    const elOf = (n: Node) => (n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as Element))?.closest("[data-block]");
    const startEl = elOf(range.startContainer), endEl = elOf(range.endContainer);
    if (!startEl || !rootRef.current?.contains(startEl)) { setToolbar(null); return; }
    const block = startEl.getAttribute("data-block")!;
    const text = texts.get(block);
    if (!text) { setToolbar(null); return; }
    let start = offsetWithin(startEl, range.startContainer, range.startOffset);
    let end = endEl === startEl ? offsetWithin(startEl, range.endContainer, range.endOffset) : text.length;
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    if (end - start < 2) { setToolbar(null); return; }
    const rect = range.getBoundingClientRect();
    setToolbar({ x: rect.left + rect.width / 2, y: rect.top, anchor: { kind: "text", block, start, end, quote: text.slice(start, end) } });
  }

  useEffect(() => {
    if (!toolbar) return;
    const hide = () => setToolbar(null);
    window.addEventListener("scroll", hide, { passive: true });
    return () => window.removeEventListener("scroll", hide);
  }, [toolbar]);

  // Reading progress: a section counts as seen once most of it has been on screen.
  useEffect(() => {
    if (tab !== "case" || !paperRef.current) return;
    const seen = new Set(state.reading[doc]?.seen ?? []);
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.section!;
        if (entry.isIntersecting && !seen.has(id)) { seen.add(id); dispatch({ type: "readSection", doc, section: id }); }
      }
    }, { threshold: 0.35 });
    paperRef.current.querySelectorAll("[data-section]").forEach(el => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, doc, dispatch]);

  // Margin notes sit level with their highlight, pushed down when they would overlap.
  const layoutNotes = useCallback(() => {
    const paper = paperRef.current, margin = marginRef.current;
    if (!paper || !margin) return;
    const first = margin.querySelector<HTMLElement>("[data-note]");
    if (first && getComputedStyle(first).position !== "absolute") { margin.style.minHeight = ""; return; }
    const base = paper.getBoundingClientRect().top;
    const cards = [...margin.querySelectorAll<HTMLElement>("[data-note]")];
    const placed = cards.map(card => {
      const id = card.dataset.note!, exhibit = card.dataset.exhibit;
      const target = exhibit ? paper.querySelector(`#fig-${CSS.escape(exhibit)}`) : paper.querySelector(`[data-ev~="${CSS.escape(id)}"]`);
      return { card, top: target ? target.getBoundingClientRect().top - base - 4 : Number.MAX_SAFE_INTEGER };
    }).sort((a, b) => a.top - b.top);
    let floor = 0;
    for (const item of placed) {
      const top = Math.max(item.top === Number.MAX_SAFE_INTEGER ? floor : item.top, floor);
      item.card.style.top = `${top}px`;
      floor = top + item.card.offsetHeight + 10;
    }
    margin.style.minHeight = `${floor}px`;
  }, []);
  useLayoutEffect(() => { layoutNotes(); });
  useEffect(() => {
    if (!paperRef.current) return;
    const ro = new ResizeObserver(() => layoutNotes());
    ro.observe(paperRef.current);
    window.addEventListener("resize", layoutNotes);
    return () => { ro.disconnect(); window.removeEventListener("resize", layoutNotes); };
  }, [layoutNotes, tab]);

  // Walkthrough bridge
  useEffect(() => {
    const api = {
      openExhibit: (id: string) => setDrawer({ kind: "exhibit", id }),
      closeDrawer: () => setDrawer(null),
      openMentor: () => setDrawer({ kind: "mentor" }),
      setTab: (t: Tab) => setTab(t),
      scrollToBlock: (blockId: string) => {
        const el = paperRef.current?.querySelector(`[data-block="${CSS.escape(blockId)}"]`) ?? document.getElementById(blockId);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      },
      flash: (id: string) => { setFresh(id); setActive(id); },
    };
    readers.set(doc, api);
    return () => { if (readers.get(doc) === api) readers.delete(doc); };
  }, [doc]);

  const seen = new Set(state.reading[doc]?.seen ?? []);
  const share = readShare(state, doc);
  const debrief = c ? state.debriefs[c.id] : undefined;
  const block = (b: Block) => {
    if (b.type === "sub") return <h3 key={b.id} className={s.subhead}>{b.text}</h3>;
    if (b.type === "quote") return (
      <blockquote key={b.id} className={s.quote}>
        <HighlightText as="span" blockId={b.id} text={b.text} marks={marksByBlock.get(b.id) ?? NO_MARKS} fresh={fresh} onMark={focusNote} onExhibit={openExhibit} />
        <cite>{b.by}</cite>
      </blockquote>
    );
    return <HighlightText key={b.id} blockId={b.id} text={b.text} marks={marksByBlock.get(b.id) ?? NO_MARKS} fresh={fresh} onMark={focusNote} onExhibit={openExhibit} className={s.block} />;
  };

  return (
    <div ref={rootRef} className={s.reader} onMouseUp={captureSelection} onKeyUp={e => { if (e.shiftKey) captureSelection(); }}>
      <div className={s.docBar}>
        <button className={s.backLink} onClick={() => nav.go({ name: "library" })}><ArrowLeft size={15} />Library</button>
        <div className={s.docTitle}><small>{d.number}</small><strong>{c ? `${c.name}: ${c.title}` : d.title}</strong></div>
        <div className={s.tabs} role="tablist" aria-label="Case views">
          <button role="tab" aria-selected={tab === "case"} onClick={() => setTab("case")}><FileText size={14} />{isCase ? "Case" : "Document"}</button>
          <button role="tab" aria-selected={tab === "board"} onClick={() => setTab("board")} data-tour="board-tab"><LayoutGrid size={14} />My notes{evidence.length > 0 && <b>{evidence.length}</b>}</button>
          {isCase && <button role="tab" aria-selected={tab === "debrief"} onClick={() => setTab("debrief")} data-tour="debrief-tab"><ClipboardList size={14} />Debrief{debrief?.signedAt && <Check size={13} />}</button>}
        </div>
        <div className={s.docActions}>
          {isCase && <button className={p.secondary} onClick={() => setDrawer({ kind: "request" })} data-tour="ask-data"><Inbox size={15} />Ask for data</button>}
          <button className={p.primary} onClick={() => setDrawer({ kind: "mentor" })} data-tour="ask-mentor"><MessageCircle size={15} />Your mentor</button>
        </div>
      </div>

      {tab === "case" && (
        <div className={s.layout}>
          <nav className={s.toc} aria-label="Contents">
            <h3>Contents · {Math.round(share * 100)}% read</h3>
            <ol>{d.sections.map(sec => <li key={sec.id}><a href={`#sec-${sec.id}`} className={seen.has(sec.id) ? s.tocSeen : undefined}><i />{sec.title}</a></li>)}</ol>
            <h3>Exhibits</h3>
            <ol>{exhibits.map(e => (
              <li key={e.id}><button onClick={() => setDrawer({ kind: "exhibit", id: e.id })}><em>{e.number}</em>{e.title}{e.number.startsWith("R") && <span className={s.tocNew}>Received</span>}</button></li>
            ))}</ol>
            <h3>Highlighter</h3>
            <div className={s.legendBox} data-tour="legend">
              {(Object.keys(COLORS) as HighlightColor[]).map(k => <div key={k}><span style={{ background: COLORS[k].fill, boxShadow: `inset 0 0 0 1px ${COLORS[k].edge}` }} /><div><strong>{COLORS[k].label}</strong>{COLORS[k].hint}</div></div>)}
            </div>
          </nav>
          <div className={s.canvas}>
            <article ref={paperRef} className={s.paper} data-tour="paper">
              <header className={s.cover}>
                <div className={s.coverTop}><span>{d.number}</span><span>{c ? `${c.kind} · ${c.area}` : "Balesh · SWAT program"}</span></div>
                <h1>{c ? c.name : d.title}<span>{c ? c.title : (d as { subtitle: string }).subtitle}</span></h1>
                {c && <div className={s.coverFacts}>{c.facts.map(f => <div key={f.label}><small>{f.label}</small><strong>{f.value}</strong></div>)}</div>}
                {c && <p className={s.disclaimer}>Prepared by Balesh SWAT Programs for the Cohort 1 host review, September 2026. The business, people and figures are fictional, written for training.</p>}
              </header>
              {d.sections.map(sec => (
                <section key={sec.id} id={`sec-${sec.id}`} data-section={sec.id}>
                  <h2>{sec.title}</h2>
                  {sec.blocks.map(block)}
                </section>
              ))}
              {exhibits.length > 0 && <div className={s.exhibitsHead}><h2>Exhibits</h2></div>}
              {exhibits.map(e => (
                <figure key={e.id} id={`fig-${e.id}`} className={s.figure}>
                  {e.number.startsWith("R") && <span className={s.receivedTag}><Inbox size={12} />Received on request</span>}
                  <figcaption><strong>Exhibit {e.number}. {e.title}</strong><span>Source: {e.source}</span></figcaption>
                  <div className={s.exhibitBody}><ExhibitView exhibit={e} evidence={evidence} onPin={onPin} marks={markProps} /></div>
                </figure>
              ))}
              <div className={s.readEnd}>
                <span>{state.reading[doc]?.done ? "Marked as read. Your notes are on the right and on the My notes tab." : "Finished reading? Mark it, then talk it through with your mentor."}</span>
                <button className={state.reading[doc]?.done ? p.secondary : p.primary} onClick={() => dispatch({ type: "readDone", doc, done: !state.reading[doc]?.done })}><BookOpenCheck size={15} />{state.reading[doc]?.done ? "Read" : "Mark as read"}</button>
              </div>
            </article>
            <aside ref={marginRef} className={s.margin} aria-label="Margin notes" data-tour="margin">
              {evidence.length === 0 && (
                <div className={s.marginEmpty}><strong>Your margin</strong>Select any words in the case to highlight them. Pick a colour, then write a line about why it matters. In the exhibits, drag across cells to add them up and pin the result here.</div>
              )}
              {evidence.map(e => <MarginNote key={e.id} e={e} active={active === e.id} onFocus={() => setActive(e.id)} onAsk={q => setDrawer({ kind: "mentor", seed: q })} />)}
            </aside>
          </div>
        </div>
      )}
      {tab === "board" && <CaseBoard doc={doc} onSource={id => { setTab("case"); requestAnimationFrame(() => { const t = paperRef.current?.querySelector(`[data-ev~="${CSS.escape(id)}"]`); t?.scrollIntoView({ block: "center", behavior: "smooth" }); setActive(id); }); }} onAskData={seed => setDrawer({ kind: "request", seed })} />}
      {tab === "debrief" && c && <DebriefEditor doc={c.id} onMentor={() => setDrawer({ kind: "mentor" })} />}

      {toolbar && (
        <div className={s.toolbar} style={{ left: toolbar.x, top: toolbar.y }} onMouseDown={e => e.preventDefault()} onMouseUp={e => e.stopPropagation()} role="toolbar" aria-label="Highlight selected text">
          {(Object.keys(COLORS) as HighlightColor[]).map(k => (
            <button key={k} className={s.swatch} onClick={() => create(toolbar.anchor, k)} title={COLORS[k].hint}><i style={{ background: COLORS[k].edge }} />{COLORS[k].label}</button>
          ))}
          <span className={s.toolbarSep} />
          <button className={s.swatch} onClick={() => { const q = toolbar.anchor.quote; setToolbar(null); window.getSelection()?.removeAllRanges(); setDrawer({ kind: "mentor", seed: `About this line: "${q.length > 220 ? q.slice(0, 220) + "..." : q}"\n` }); }}><MessageCircle size={14} />Ask your mentor</button>
        </div>
      )}

      {drawer && (
        <aside className={`${p.drawer} ${s.readerDrawer}`} aria-label="Side panel" onMouseUp={e => e.stopPropagation()}>
          <div className={p.drawerHead}>
            <strong>{drawer.kind === "exhibit" ? `Exhibit ${exhibits.find(e => e.id === drawer.id)?.number}` : drawer.kind === "mentor" ? "Your mentor · virtual senior analyst" : "Ask for data"}</strong>
            <button className={p.iconButton} onClick={() => setDrawer(null)} aria-label="Close panel"><X size={18} /></button>
          </div>
          <div className={p.drawerBody} onMouseUp={captureSelection}>
            {drawer.kind === "exhibit" && (() => {
              const e = exhibits.find(x => x.id === drawer.id);
              if (!e) return null;
              return (
                <div className={s.exhibitBody}>
                  <h3 className={p.drawerTitle}>{e.title}</h3>
                  <p className={p.drawerSource}>Source: {e.source}</p>
                  <ExhibitView exhibit={e} evidence={evidence} onPin={onPin} register marks={markProps} />
                  <button className={p.linkButton} onClick={() => { setDrawer(null); document.getElementById(`fig-${e.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }); }}>Show it in the document</button>
                </div>
              );
            })()}
            {drawer.kind === "mentor" && <MentorPanel doc={doc} seed={drawer.seed} onWrapped={() => { setDrawer(null); setTab("debrief"); }} />}
            {drawer.kind === "request" && c && <RequestComposer doc={c.id} seed={drawer.seed} onSent={() => setDrawer(null)} />}
          </div>
        </aside>
      )}
    </div>
  );
}

function MarginNote({ e, active, onFocus, onAsk }: { e: Evidence; active: boolean; onFocus: () => void; onAsk: (seed: string) => void }) {
  const { dispatch } = useStore();
  const color = COLORS[e.color];
  const quote = e.anchor.kind === "text" ? e.anchor.quote : `${e.anchor.label} · ${e.anchor.summary}`;
  return (
    <div data-note={e.id} data-exhibit={e.anchor.kind === "cells" ? e.anchor.exhibit : undefined} className={`${s.note} ${active ? s.noteActive : ""}`} style={{ ["--edge" as string]: color.edge, ["--ink" as string]: color.ink }} onFocus={onFocus} onClick={onFocus}>
      <div className={s.noteHead}>
        {e.anchor.kind === "cells" && <Pin size={12} color={color.ink} />}
        <span className={s.noteKind}>{color.label}</span>
        <span className={s.noteDay}>Day {e.day}</span>
        <div className={s.noteTools}>
          <button aria-label={e.starred ? "Remove key finding" : "Mark as key finding"} aria-pressed={Boolean(e.starred)} onClick={() => dispatch({ type: "updateEvidence", id: e.id, patch: { starred: !e.starred } })}><Star size={13} fill={e.starred ? "currentColor" : "none"} /></button>
          <button aria-label="Ask your mentor about this note" onClick={() => onAsk(`About my note on "${quote.slice(0, 160)}": ${e.note}\n`)}><MessageCircle size={13} /></button>
          <button aria-label="Delete note" onClick={() => dispatch({ type: "removeEvidence", id: e.id })}><Trash2 size={13} /></button>
        </div>
      </div>
      <div className={s.noteQuote}>{e.anchor.kind === "text" ? `"${quote}"` : quote}</div>
      <textarea className={s.noteText} rows={1} dir="auto" value={e.note} placeholder={e.color === "question" ? "What do you need to find out?" : "Why does this matter?"} aria-label="Note" onChange={ev => dispatch({ type: "updateEvidence", id: e.id, patch: { note: ev.target.value } })} />
      {active && (
        <div className={s.noteFoot}>
          <div className={s.colorDots} role="group" aria-label="Colour">
            {(Object.keys(COLORS) as HighlightColor[]).map(k => <button key={k} aria-label={COLORS[k].label} aria-pressed={e.color === k} style={{ background: COLORS[k].edge }} onClick={() => dispatch({ type: "updateEvidence", id: e.id, patch: { color: k } })} />)}
          </div>
          {(Object.keys(CATEGORIES) as Category[]).map(k => (
            <button key={k} className={s.chip} aria-pressed={e.category === k} onClick={() => dispatch({ type: "updateEvidence", id: e.id, patch: { category: e.category === k ? undefined : k } })}>{CATEGORIES[k].label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
