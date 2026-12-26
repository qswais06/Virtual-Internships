"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BatteryFull, Briefcase, Check, Clock, Code2, Crown, ExternalLink, FlaskConical, Link2, MapPin, RefreshCw, ScanSearch, Search, Send, Signal, Sparkles, Wallet, Wifi, X } from "lucide-react";
import BaleshLogo from "@/components/BaleshLogo";
import type { Files } from "../content/repo";
import { useNav } from "../nav";
import { useStore } from "../store";
import type { LogEntry, SandboxEvent } from "../runtime/sandbox";
import { previewHandle, type PreviewDrive } from "./registry";
import { lineOf, literal, testCode, type Inspected } from "./inspect";
import s from "../tech.module.css";
import { planFor } from "../days";

// The student app, running the intern's code: search, cards with stipends and deadlines,
// applying, Premium checkout and share links. Every label here comes from their modules.
// Above it, the device tools a web developer would use: the phone's clock, the network,
// a failing request, and Inspect, which shows the function behind anything on screen.

type Labelled<T> = { value?: T; error?: string };
type CardData = { id: string; title: string; titleAr: string; company: string; city: string; field: string; paid: boolean; remote: boolean; deadline: string; stipendRaw?: number | null; stipend: Labelled<string>; badge: Labelled<string>; open: Labelled<boolean> };
type Filters = { query: string; city: string; field: string; paid: boolean; remote: boolean };
type Inbox = { posts: number; apps: { id: string; listingId: string; key: string | null }[]; wrapped: boolean };
type Plan = { id: string; name: string; price: number; display: string };
type PayResult = { ok: boolean; error?: string; display?: string | null; amount?: number | null; thrown?: string };

const CITIES = ["Amman", "Irbid", "Zarqa", "Aqaba", "Salt"];
const FIELDS = ["software", "data", "design", "marketing", "business", "engineering", "finance", "health"];
const TINTS = ["#0E7490", "#7C3AED", "#B45309", "#047857", "#BE185D", "#1D4ED8", "#9A3412", "#4D7C0F"];
const toIso = (local: string) => `${local}:00+03:00`;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const tint = (name: string) => TINTS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
const subset = (f: Filters) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== false));

export default function Preview({ files, day, onLog, onOpen, onTest }: {
  files: Files;
  day: number;
  onLog?: (entries: LogEntry[]) => void;
  onOpen?: (path: string, line?: number) => void;
  onTest?: (item: Inspected) => void;
}) {
  const { sandbox } = useNav();
  const { state, dispatch } = useStore();
  const [page, setPage] = useState<"internships" | "premium">("internships");
  const [clock, setClock] = useState(`${planFor(state, day).date}T10:00`);
  const [network, setNetwork] = useState<"fast" | "slow">("fast");
  const [failNext, setFailNext] = useState(false);
  const [filters, setFilters] = useState<Filters>({ query: "", city: "", field: "", paid: false, remote: false });
  const [cards, setCards] = useState<CardData[] | null>(null);
  const [rendered, setRendered] = useState<{ query: string | null; ids: string[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [apply, setApply] = useState<{ id: string; phone: string; phoneCheck?: Labelled<string | null>; results: string[]; inbox?: Inbox } | null>(null);
  const [plans, setPlans] = useState<{ flag: boolean; plans: Plan[] } | null>(null);
  const [checkout, setCheckout] = useState<{ plan: string; code: string; result?: PayResult }>({ plan: "monthly", code: "" });
  const [share, setShare] = useState<{ link?: string; error?: string; opened?: Partial<Filters> } | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [wanted, setWanted] = useState<string | null>(null);
  const version = useMemo(() => sandbox?.version(files) ?? "", [sandbox, files]);
  const versionRef = useRef(version);
  const filtersRef = useRef(filters);
  const logRef = useRef(onLog);
  useEffect(() => { versionRef.current = version; filtersRef.current = filters; logRef.current = onLog; });

  const call = useCallback(async <T,>(op: string, args: Record<string, unknown>): Promise<{ value?: T; error?: string }> => {
    if (!sandbox) return { error: "The code runner is starting." };
    const out = await sandbox.call<T>(files, op, args);
    if (out.logs.length || out.error) logRef.current?.([...out.logs, ...(out.error ? [{ level: "error" as const, text: `${op}: ${out.error}` }] : [])]);
    return out;
  }, [sandbox, files]);

  const runSearch = useCallback((next: Filters) => {
    void call("search", { query: next.query, filters: { city: next.city, field: next.field, paid: next.paid, remote: next.remote }, network });
  }, [call, network]);

  // Rebuild when the code changes: reload cards, rerun the current search.
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(async () => {
      const out = await call<CardData[]>("cards", { now: toIso(clock) });
      if (!live) return;
      if (out.error) { setProblem(out.error); setCards(null); } else { setProblem(null); setCards(out.value ?? []); }
      runSearch(filtersRef.current);
      const pl = await call<{ flag: boolean; plans: Plan[] }>("plans", {});
      if (live && pl.value) setPlans(pl.value);
    }, 350);
    return () => { live = false; window.clearTimeout(timer); };
  }, [call, clock, runSearch]);

  useEffect(() => {
    if (!sandbox) return;
    return sandbox.on((event: SandboxEvent, v: string) => {
      if (v !== versionRef.current) return;
      if (event.kind === "render") setRendered({ query: event.query, ids: event.ids });
      else if (event.kind === "searchError") logRef.current?.([{ level: "error", text: `search("${event.query}"): ${event.error}` }]);
    });
  }, [sandbox]);

  // The trail behind the mentor's plan: what the intern looked at in the app.
  const seen = useCallback((...keys: string[]) => dispatch({ type: "seen", keys }), [dispatch]);
  useEffect(() => {
    const q = filters.query.trim().toLowerCase();
    if (q.length < 2) return;
    const t = window.setTimeout(() => seen(`pq:${q}`), 700);
    return () => window.clearTimeout(t);
  }, [filters.query, seen]);

  const update = (patch: Partial<Filters>) => { const next = { ...filters, ...patch }; setFilters(next); runSearch(next); };
  const setTime = (value: string) => { if (!value) return; setClock(value); seen(`clock:${value}`); };
  const setNet = (value: "fast" | "slow") => { setNetwork(value); if (value === "slow") seen("net:slow"); };

  async function sendApplication() {
    if (!apply) return;
    const id = apply.id, phone = apply.phone;
    if (failNext) seen("timeout");
    const out = await call<{ result?: { ok: boolean; id?: string; error?: string }; error?: string; inbox: Inbox }>("apply", { listingId: id, phone, network, failNext });
    if (failNext) setFailNext(false);
    const v = out.value;
    const line = out.error ? `Error: ${out.error}` : v?.error ? `Error: ${v.error}` : v?.result?.ok ? `Sent (${v.result.id})` : `Not sent: ${v?.result?.error ?? "unknown"}`;
    setApply(a => (a && a.id === id ? { ...a, results: [...a.results, line].slice(-6), inbox: v?.inbox ?? a.inbox } : a));
  }

  async function checkPhone(phone: string) {
    const out = await call<Labelled<string | null>>("phone", { input: phone });
    setApply(a => (a ? { ...a, phoneCheck: out.value ?? { error: out.error } } : a));
  }

  async function pay() {
    if (checkout.code.trim()) seen(`pay:${checkout.code.trim().toUpperCase()}`);
    const out = await call<PayResult>("checkout", { planId: checkout.plan, code: checkout.code, now: toIso(clock) });
    setCheckout(c => ({ ...c, result: out.value ?? { ok: false, thrown: out.error } }));
  }

  async function makeLink() {
    seen("share");
    const out = await call<Labelled<string>>("share", { filters });
    setShare({ link: out.value?.value, error: out.value?.error ?? out.error });
  }
  async function openLink(link: string) {
    const out = await call<Labelled<Partial<Filters>>>("open", { link });
    const got = out.value?.value;
    if (!got) { setShare(sh => ({ ...sh, error: out.value?.error ?? out.error ?? "The link could not be read." })); return; }
    const next: Filters = { query: String(got.query ?? ""), city: String(got.city ?? ""), field: String(got.field ?? ""), paid: Boolean(got.paid), remote: Boolean(got.remote) };
    setFilters(next); runSearch(next);
    setShare(sh => ({ ...sh, opened: got }));
  }

  // The walkthroughs and the mentor's "show me" drive the preview like a person would.
  const drive = (d: PreviewDrive) => {
    if (d.page) setPage(d.page);
    if (d.clock) setTime(d.clock);
    if (d.network) setNet(d.network);
    if (d.query !== undefined) { setPage("internships"); update({ query: d.query }); }
    if (d.inspect) { setInspecting(true); setWanted(d.inspect); }
    if (d.share) window.setTimeout(() => void makeLink(), 600);
  };
  useEffect(() => {
    previewHandle.current = {
      page: next => setPage(next),
      openApply: id => setApply({ id, phone: "", results: [] }),
      phone: text => { setApply(a => (a ? { ...a, phone: text } : a)); },
      submit: () => { void sendApplication(); },
      query: q => update({ query: q }),
      drive,
    };
    return () => { previewHandle.current = null; };
  });

  const byId = new Map((cards ?? []).map(c => [c.id, c]));
  const shown = rendered ? rendered.ids.map(id => byId.get(id)).filter((c): c is CardData => Boolean(c) && c!.open.value !== false) : [];
  const listing = apply ? byId.get(apply.id) : undefined;
  const mine = apply?.inbox?.apps.filter(x => x.listingId === apply.id).length ?? 0;
  const now = new Date(toIso(clock));
  const promoFile = files["src/billing/promo.js"] !== undefined;

  // What Inspect says about each thing on screen.
  const explain = (key: string): Inspected | null => {
    const [kind, id] = key.split(":");
    const c = id ? byId.get(id) : undefined;
    if (kind === "stipend" && c) return {
      id: key, fn: "stipendLabel", file: "src/internships/format.js", call: "stipendLabel(listing)",
      args: [{ name: "listing", value: { paid: c.paid, stipend: c.stipendRaw ?? null } }], result: c.stipend.value, error: c.stipend.error,
      note: `The listing's data is in src/data/listings.js (id ${c.id}).`,
      test: { path: "tests/format.test.js", name: `shows the stipend for ${c.company}`, expect: `expect(stipendLabel(${literal({ paid: c.paid, stipend: c.stipendRaw ?? null })})).toBe`, placeholder: "CHANGE ME: what should a student see?", imports: [{ name: "stipendLabel", from: "../src/internships/format.js" }] },
    };
    if (kind === "badge" && c) return {
      id: key, fn: "deadlineLabel", file: "src/internships/deadline.js", call: "deadlineLabel(listing, now)",
      args: [{ name: "listing", value: { deadline: c.deadline } }, { name: "now", value: now }], result: c.badge.value, error: c.badge.error,
      note: "now is the phone's clock above, in Amman time.",
      test: { path: "tests/deadline.test.js", name: `badge for a ${c.deadline} deadline at ${clock.slice(11)} on ${clock.slice(0, 10)}`, expect: `expect(deadlineLabel({ deadline: ${JSON.stringify(c.deadline)} }, new Date(${JSON.stringify(toIso(clock))}))).toBe`, placeholder: "CHANGE ME: what should the badge say?", imports: [{ name: "deadlineLabel", from: "../src/internships/deadline.js" }] },
    };
    if (kind === "card" && c) return {
      id: key, fn: "isOpen", file: "src/internships/deadline.js", call: "isOpen(listing, now)",
      args: [{ name: "listing", value: { deadline: c.deadline } }, { name: "now", value: now }], result: c.open.value, error: c.open.error,
      note: "Cards only show while isOpen returns true.",
      test: { path: "tests/deadline.test.js", name: `is ${c.open.value ? "open" : "closed"} at ${clock.slice(11)} on ${clock.slice(0, 10)} for a ${c.deadline} deadline`, expect: `expect(isOpen({ deadline: ${JSON.stringify(c.deadline)} }, new Date(${JSON.stringify(toIso(clock))}))).toBe`, placeholder: "CHANGE ME: true or false?", imports: [{ name: "isOpen", from: "../src/internships/deadline.js" }] },
    };
    if (kind === "results") {
      const f = subset(filters);
      return {
        id: key, fn: "search", file: "src/search/filters.js", call: "search(LISTINGS, filters)",
        args: [{ name: "filters", value: f }], result: rendered ? `${shown.length} listings: ${shown.slice(0, 6).map(x => x.id).join(", ")}${shown.length > 6 ? ", ..." : ""}` : undefined,
        note: `search() compares text with normalize() from src/search/normalize.js. The list on screen is updated by createSearch in src/search/client.js${rendered?.query ? `; it last rendered the results for ${JSON.stringify(rendered.query)}` : ""}.`,
        test: { path: "tests/filters.test.js", name: `finds the right listings for ${filters.query.trim() || "these filters"}`, expect: `expect(search(LISTINGS, ${literal(f)}).map(listing => listing.id)).toContain`, placeholder: "CHANGE ME: the id of a listing it should find", imports: [{ name: "search", from: "../src/search/filters.js" }, { name: "LISTINGS", from: "../src/data/listings.js" }] },
      };
    }
    if (kind === "share" && share) return {
      id: key, fn: "toQuery", file: "src/search/query.js", call: "toQuery(filters)",
      args: [{ name: "filters", value: filters }], result: share.link, error: share.error,
      note: "Opening a link calls fromQuery(link) in the same file.",
      test: { path: "tests/query.test.js", name: "keeps every filter in a share link", expect: `expect(fromQuery(toQuery(${literal(filters)}))).toEqual`, placeholder: "CHANGE ME: the filters you expect back", imports: [{ name: "toQuery", from: "../src/search/query.js" }, { name: "fromQuery", from: "../src/search/query.js" }] },
    };
    if (kind === "phone" && apply) return {
      id: key, fn: "normalizePhone", file: "src/apply/phone.js", call: "normalizePhone(input)",
      args: [{ name: "input", value: apply.phone }], result: apply.phoneCheck?.value, error: apply.phoneCheck?.error,
      test: { path: "tests/phone.test.js", name: `reads ${apply.phone || "this number"} as a Jordanian mobile`, expect: `expect(normalizePhone(${JSON.stringify(apply.phone)})).toBe`, placeholder: "CHANGE ME: the number in +962 format, or null", imports: [{ name: "normalizePhone", from: "../src/apply/phone.js" }] },
    };
    if (kind === "send" && apply) {
      const wrapped = files["src/apply/submit.js"]?.includes("createApplier");
      return {
        id: key, fn: wrapped ? "createApplier" : "submitApplication", file: "src/apply/submit.js", call: wrapped ? "createApplier(api)(form)" : "submitApplication(api, form)",
        args: [{ name: "form", value: { listingId: apply.id, phone: apply.phone } }], result: apply.results[apply.results.length - 1],
        note: `The fake server below the phone counts requests. ${files["tests/submit.test.js"] ? "tests/submit.test.js has a fake api you can copy for tests." : ""}`.trim(),
      };
    }
    if (kind === "price") {
      const plan = plans?.plans.find(x => x.id === id);
      if (!plan) return null;
      return {
        id: key, fn: "formatJod", file: "src/lib/money.js", call: "formatJod(fils)",
        args: [{ name: "fils", value: plan.price }], result: plan.display, note: "Prices live in src/billing/plans.js, in fils.",
        test: { path: "tests/money.test.js", name: `shows ${plan.price} fils in dinars`, expect: `expect(formatJod(${plan.price})).toBe`, placeholder: "CHANGE ME: what should a student see?", imports: [{ name: "formatJod", from: "../src/lib/money.js" }] },
      };
    }
    if (kind === "pay" && checkout.result) {
      const code = checkout.code.trim();
      const price = plans?.plans.find(x => x.id === checkout.plan)?.price ?? 0;
      const promo = promoFile && code && plans?.flag;
      return {
        id: key, fn: "checkout", file: "src/billing/checkout.js", call: "checkout(provider, { planId, code, now })",
        args: [{ name: "planId", value: checkout.plan }, { name: "code", value: code || undefined }], result: checkout.result.ok ? { ok: true, amount: checkout.result.amount } : undefined, error: checkout.result.thrown ?? checkout.result.error,
        note: promo ? "With a code, the price comes from applyPromo in src/billing/promo.js. The payment provider fake in src/lib/provider.js refuses amounts that aren't whole fils." : "The payment provider fake in src/lib/provider.js behaves like the real one.",
        test: promo
          ? { path: "tests/promo.test.js", name: `charges ${code.toUpperCase()} on the ${checkout.plan} plan in whole fils`, expect: `expect(applyPromo(${price}, ${JSON.stringify(code)}, new Date(${JSON.stringify(toIso(clock))})).price).toBe`, placeholder: "CHANGE ME: the price in whole fils", imports: [{ name: "applyPromo", from: "../src/billing/promo.js" }] }
          : undefined,
      };
    }
    return null;
  };
  const selected = picked ? explain(picked) : null;

  // "Show me" asked for something to be inspected: pick the first match once it's on screen.
  const firstShown = shown[0]?.id;
  useEffect(() => {
    if (!wanted || !rendered) return;
    const key = wanted === "stipendLabel" && firstShown ? `stipend:${firstShown}` : wanted === "deadlineLabel" && firstShown ? `badge:${firstShown}` : wanted === "search" ? "results" : null;
    if (!key) return;
    const t = window.setTimeout(() => { setPicked(key); setWanted(null); seen(`inspect:${wanted}`); }, 400);
    return () => window.clearTimeout(t);
  }, [wanted, rendered, firstShown, seen]);

  function pick(key: string) {
    setPicked(key);
    const fn = explain(key)?.fn;
    if (fn) seen(`inspect:${fn}`);
  }
  const ins = (key: string) => (inspecting ? { "data-ins": key, "data-picked": picked === key ? "true" : undefined } : {});

  return (
    <div className={s.preview} data-tour="preview">
      <div className={s.devbar} role="toolbar" aria-label="Device tools">
        <label className={s.devClock} title="The phone's clock, in Amman time">
          <Clock size={13} />
          <input type="datetime-local" value={clock} onChange={e => setTime(e.target.value)} aria-label="Phone clock, Amman time" />
        </label>
        <div className={s.seg} role="group" aria-label="Network">
          <button aria-pressed={network === "fast"} onClick={() => setNet("fast")}><Wifi size={12} />Wifi</button>
          <button aria-pressed={network === "slow"} onClick={() => setNet("slow")}><Signal size={12} />Slow 3G</button>
        </div>
        <button className={s.devToggle} aria-pressed={failNext} onClick={() => setFailNext(v => !v)} title="The next application request fails with a timeout">Next request times out</button>
        <span className={s.grow} />
        <button className={s.devToggle} data-strong="true" aria-pressed={inspecting} onClick={() => { setInspecting(v => !v); setPicked(null); }} data-tour="inspect"><ScanSearch size={13} />Inspect</button>
        <button className={s.devIcon} aria-label="Reload the app" title="Reload the app" onClick={() => { setRendered(null); runSearch(filters); }}><RefreshCw size={13} /></button>
      </div>

      {inspecting && (
        <div className={s.inspector} role="region" aria-label="Inspect" data-tour="inspector">
          {!selected ? (
            <p className={s.insHint}><ScanSearch size={14} />Click anything in the app to see which function made it, what it was given, and what it returned.</p>
          ) : (
            <>
              <div className={s.insHead}>
                <code>{selected.call}</code>
                <button className={s.insFile} onClick={() => onOpen?.(selected.file, lineOf(files[selected.file], selected.fn))} title="Open in the editor">{selected.file}:{lineOf(files[selected.file], selected.fn)}</button>
                <button className={s.insClose} aria-label="Clear" onClick={() => setPicked(null)}><X size={13} /></button>
              </div>
              <dl className={s.insVals}>
                {selected.args.map(a => (a.value === undefined ? null : <div key={a.name}><dt>{a.name}</dt><dd><code dir="auto">{literal(a.value)}</code></dd></div>))}
                <div><dt>{selected.error ? "threw" : "returned"}</dt><dd><code dir="auto" data-bad={selected.error ? "true" : undefined}>{selected.error ? selected.error.split("\n")[0] : literal(selected.result)}</code></dd></div>
              </dl>
              {selected.note && <p className={s.insNote}>{selected.note}</p>}
              <div className={s.insActions}>
                <button onClick={() => onOpen?.(selected.file, lineOf(files[selected.file], selected.fn))}><Code2 size={13} />Open in editor</button>
                {selected.test && onTest && <button onClick={() => onTest(selected)} title={testCode(selected) ?? ""}><FlaskConical size={13} />Write a test for this</button>}
              </div>
            </>
          )}
        </div>
      )}

      {problem && <div className={s.bad} role="alert">The app could not load your code: {problem}</div>}

      <div className={s.stage}>
        <div className={s.handset} data-inspect={inspecting ? "true" : undefined}
          onClickCapture={e => {
            if (!inspecting) return;
            const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ins]");
            if (!el) return;
            e.preventDefault(); e.stopPropagation();
            pick(el.dataset.ins!);
          }}>
          <div className={s.statusRow}>
            <span>{clock.slice(11)}</span>
            <span className={s.island} />
            <span className={s.statusIcons}>{network === "slow" ? <><Signal size={11} /><b>3G</b></> : <Wifi size={11} />}<BatteryFull size={13} /></span>
          </div>

          <div className={s.screen}>
            {page === "internships" ? (
              <>
                <header className={s.appHead}>
                  <span className={s.appBrand}><BaleshLogo size={22} />Balesh</span>
                  <span className={s.appAvatar}>RA</span>
                </header>
                <div className={s.appTitle}><h3>Internships</h3><span>in Jordan</span></div>
                <label className={s.searchBox}>
                  <Search size={14} />
                  <input type="search" dir="auto" placeholder="Search internships, ابحث عن تدريب" value={filters.query} onChange={e => update({ query: e.target.value })} aria-label="Search internships in the preview" />
                  {filters.query && <button aria-label="Clear search" onClick={() => update({ query: "" })}><X size={12} /></button>}
                </label>
                <div className={s.chips}>
                  <span className={s.chip} data-on={filters.city ? "true" : undefined}><MapPin size={11} />{filters.city || "City"}<select value={filters.city} onChange={e => update({ city: e.target.value })} aria-label="City"><option value="">Any city</option>{CITIES.map(c => <option key={c}>{c}</option>)}</select></span>
                  <span className={s.chip} data-on={filters.field ? "true" : undefined}><Briefcase size={11} />{filters.field ? filters.field[0].toUpperCase() + filters.field.slice(1) : "Field"}<select value={filters.field} onChange={e => update({ field: e.target.value })} aria-label="Field"><option value="">Any field</option>{FIELDS.map(f => <option key={f}>{f}</option>)}</select></span>
                  <button className={s.chip} data-on={filters.paid ? "true" : undefined} aria-pressed={filters.paid} onClick={() => update({ paid: !filters.paid })}>Paid</button>
                  <button className={s.chip} data-on={filters.remote ? "true" : undefined} aria-pressed={filters.remote} onClick={() => update({ remote: !filters.remote })}>Remote</button>
                </div>
                <div className={s.resultsLine}>
                  <span {...ins("results")}>{rendered ? `${shown.length} internship${shown.length === 1 ? "" : "s"}${rendered.query ? ` for "${rendered.query}"` : ""}` : "Loading"}</span>
                  <button onClick={() => void makeLink()}><Link2 size={12} />Share</button>
                </div>
                <div className={s.cardList}>
                  {shown.map(c => (
                    <article key={c.id} className={s.jobCard} {...ins(`card:${c.id}`)}>
                      <div className={s.jobTop}>
                        <span className={s.logo} style={{ background: tint(c.company) }}>{initials(c.company)}</span>
                        <div className={s.jobText}>
                          <strong>{c.title}</strong>
                          <span>{c.company} · {c.city}{c.remote ? " · Remote" : ""}</span>
                          <span className={s.jobAr} dir="rtl">{c.titleAr}</span>
                        </div>
                      </div>
                      <div className={s.jobFoot}>
                        <span className={s.pill} data-kind="pay" data-err={c.stipend.error ? "true" : undefined} {...ins(`stipend:${c.id}`)}><Wallet size={11} />{c.stipend.error ? "stipendLabel threw" : c.stipend.value}</span>
                        <span className={s.pill} data-kind={c.badge.error ? "err" : /today|tomorrow/i.test(c.badge.value ?? "") ? "soon" : "time"} {...ins(`badge:${c.id}`)}><Clock size={11} />{c.badge.error ? "deadlineLabel threw" : c.badge.value}</span>
                        <button className={s.applyBtn} onClick={() => setApply({ id: c.id, phone: "", results: [] })}>Apply</button>
                      </div>
                    </article>
                  ))}
                  {rendered && !shown.length && <div className={s.noResults}><Search size={18} /><strong>No internships match</strong><span>Try another search or fewer filters.</span></div>}
                  {!rendered && <div className={s.noResults}><RefreshCw size={16} className="spin" /><span>Loading internships</span></div>}
                </div>
              </>
            ) : (
              <>
                <header className={s.appHead}>
                  <span className={s.appBrand}><BaleshLogo size={22} />Balesh</span>
                  <span className={s.appAvatar}>RA</span>
                </header>
                <div className={s.premiumHero}>
                  <Crown size={20} />
                  <h3>Balesh Premium</h3>
                  <p>Unlimited applications, CV reviews and interview practice.</p>
                </div>
                <div className={s.planList}>
                  {(plans?.plans ?? []).map(pl => (
                    <label key={pl.id} className={s.planCard} data-on={checkout.plan === pl.id ? "true" : undefined}>
                      <input type="radio" name="plan" checked={checkout.plan === pl.id} onChange={() => setCheckout({ ...checkout, plan: pl.id, result: undefined })} />
                      <span><strong>{pl.name}</strong><small>{pl.id === "monthly" ? "Cancel any time" : "Four months, best value"}</small></span>
                      <b {...ins(`price:${pl.id}`)}>{pl.display}</b>
                    </label>
                  ))}
                </div>
                <label className={s.promo}>
                  <Sparkles size={13} />
                  <input placeholder="University promo code" value={checkout.code} onChange={e => setCheckout({ ...checkout, code: e.target.value, result: undefined })} aria-label="Promo code" />
                </label>
                {plans && !plans.flag && checkout.code && <p className={s.promoOff}>Promo codes are switched off (FLAGS.promoCodes), so this code is ignored.</p>}
                <button className={s.payBtn} onClick={() => void pay()}>Pay</button>
                {checkout.result && (
                  <div className={checkout.result.ok ? s.okBox : s.badBox} {...ins("pay")}>
                    {checkout.result.ok ? <><Check size={14} />Paid {checkout.result.display}. Welcome to Premium.</> : <>Payment failed. {checkout.result.thrown ?? checkout.result.error ?? ""}</>}
                  </div>
                )}
              </>
            )}
          </div>

          {share && page === "internships" && (
            <div className={s.sheetVeil} onClick={() => setShare(null)}>
              <div className={s.sheet2} role="dialog" aria-label="Share this search" onClick={e => e.stopPropagation()}>
                <span className={s.grabber} />
                <strong>Share this search</strong>
                {share.link !== undefined && <div className={s.linkBox} dir="ltr" {...ins("share")}>balesh.jo/internships{share.link}</div>}
                {share.error && <div className={s.badBox}>toQuery threw: {share.error}</div>}
                {share.opened && <div className={s.okBox}><ExternalLink size={13} />Opened as a student: {Object.entries(share.opened).map(([k, v]) => `${k} ${JSON.stringify(v)}`).join(", ") || "no filters"}</div>}
                <div className={s.sheetActions}>
                  {share.link !== undefined && <button className={s.payBtn} onClick={() => void openLink(share.link!)}><ExternalLink size={13} />Open as a student</button>}
                  <button className={s.ghostBtn} onClick={() => setShare(null)}>Close</button>
                </div>
              </div>
            </div>
          )}

          {apply && listing && (
            <div className={s.sheetVeil} onClick={() => setApply(null)}>
              <div className={s.sheet2} role="dialog" aria-label="Apply form" onClick={e => e.stopPropagation()}>
                <span className={s.grabber} />
                <div className={s.jobTop}>
                  <span className={s.logo} style={{ background: tint(listing.company) }}>{initials(listing.company)}</span>
                  <div className={s.jobText}><strong>{listing.title}</strong><span>{listing.company} · {listing.city}</span></div>
                </div>
                <label className={s.fieldLabel}>Mobile number
                  <input dir="auto" inputMode="tel" placeholder="079 123 4567" value={apply.phone} onChange={e => setApply({ ...apply, phone: e.target.value, phoneCheck: undefined })} onBlur={() => void checkPhone(apply.phone)} aria-label="Mobile number" />
                </label>
                {apply.phoneCheck && (
                  <div className={apply.phoneCheck.error || apply.phoneCheck.value === null ? s.badBox : s.okBox} {...ins("phone")}>
                    {apply.phoneCheck.error ? `normalizePhone threw: ${apply.phoneCheck.error}` : apply.phoneCheck.value === null ? "Enter a Jordanian mobile number" : <><Check size={13} />We will text {apply.phoneCheck.value}</>}
                  </div>
                )}
                <button className={s.payBtn} onClick={() => void sendApplication()} data-tour="preview-send"><Send size={13} />Send application</button>
                {apply.results.map((r, i) => <div key={i} className={/^Sent/.test(r) ? s.okBox : s.badBox} {...ins("send")}>{r}</div>)}
              </div>
            </div>
          )}

          <nav className={s.tabbar} aria-label="App tabs">
            <button aria-pressed={page === "internships"} onClick={() => setPage("internships")}><Briefcase size={16} />Internships</button>
            <button aria-pressed={page === "premium"} onClick={() => setPage("premium")}><Crown size={16} />Premium</button>
          </nav>
        </div>
      </div>

      {apply?.inbox && (
        <div className={s.server} aria-label="Fake server">
          <b>Fake server</b>
          <span>{apply.inbox.posts} request{apply.inbox.posts === 1 ? "" : "s"} to POST /applications</span>
          <span data-bad={mine > 1 ? "true" : undefined}>{mine} application{mine === 1 ? "" : "s"} for this listing{mine > 1 ? ", duplicates" : ""}</span>
        </div>
      )}
    </div>
  );
}
