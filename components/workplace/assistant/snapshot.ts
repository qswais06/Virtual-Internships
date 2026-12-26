// Reads the page the way a person sees it: every visible control, heading and paragraph, with
// where it sits, as numbered lines the agent can refer back to ("[r12] button ..."). Generic on
// purpose: it knows nothing about cases or tickets, so it works on any page of any internship.

const INTERACTIVE = 'button, a[href], [role="button"], [role="tab"], [role="link"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="option"], input, textarea, select, summary';
const TEXTUAL = "h1, h2, h3, h4, p, li, blockquote, th, figcaption, pre, [data-block]";
const ALL = `${INTERACTIVE}, ${TEXTUAL}`;
const LOCKED_INPUTS = new Set(["checkbox", "radio", "file", "password", "hidden", "submit", "button", "reset", "range", "color", "date", "time", "datetime-local", "month", "week"]);
const MAX_ITEMS = 220, MAX_TEXT_ITEMS = 110;

const clean = (t: string | null | undefined, max: number) => {
  const v = (t ?? "").replace(/\s+/g, " ").trim();
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
};
const quote = (t: string) => `"${t.replace(/"/g, "'")}"`;

function hidden(el: Element, skip: Element | null) {
  if (skip && skip.contains(el)) return true;
  if (el.closest('[aria-hidden="true"], [inert], [data-agent-ignore]')) return true;
  if (!el.getClientRects().length) return true;
  const style = getComputedStyle(el);
  return style.visibility === "hidden" || style.opacity === "0";
}

function labelOf(el: Element): string {
  const h = el as HTMLElement;
  const aria = el.getAttribute("aria-label");
  if (aria) return clean(aria, 90);
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const viaLabel = el.labels?.[0]?.innerText;
    return clean(viaLabel || el.getAttribute("placeholder") || el.getAttribute("title") || el.name, 90);
  }
  return clean(h.innerText || el.getAttribute("title") || "", 90);
}

function kindOf(el: Element): { kind: string; fillable: boolean } {
  const role = el.getAttribute("role");
  if (el instanceof HTMLTextAreaElement) {
    const fillable = !el.readOnly && !el.disabled && !el.closest("[data-agent-nofill]");
    return { kind: fillable ? "textbox" : "textbox:locked", fillable };
  }
  if (el instanceof HTMLInputElement) {
    const locked = LOCKED_INPUTS.has(el.type) || el.readOnly || el.disabled || Boolean(el.closest("[data-agent-nofill]"));
    return { kind: locked ? `input:${el.type}` : "field", fillable: !locked };
  }
  if (el instanceof HTMLSelectElement) return { kind: "select", fillable: false };
  if (role === "tab") return { kind: "tab", fillable: false };
  if (role === "switch" || role === "checkbox") return { kind: role, fillable: false };
  if (el.tagName === "A" || role === "link") return { kind: "link", fillable: false };
  if (el.matches("button, [role=button], [role=menuitem], [role=option], summary")) return { kind: "button", fillable: false };
  if (/^H[1-4]$/.test(el.tagName)) return { kind: `heading${el.tagName[1]}`, fillable: false };
  if (el.tagName === "TH") return { kind: "column", fillable: false };
  if (el.tagName === "LI") return { kind: "item", fillable: false };
  if (el.tagName === "PRE") return { kind: "code", fillable: false };
  return { kind: "paragraph", fillable: false };
}

function whereOf(el: Element): { place: string; onScreen: boolean } {
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const across = cx < vw * 0.33 ? "left" : cx > vw * 0.66 ? "right" : "middle";
  let up = cy < vh * 0.33 ? "top" : cy > vh * 0.66 ? "bottom" : "middle";
  let onScreen = true;
  if (r.bottom < 0) { up = "above the visible area"; onScreen = false; }
  else if (r.top > vh) { up = "below the visible area"; onScreen = false; }
  const box = el.parentElement?.closest('[role="dialog"], [role="region"], [role="tablist"], nav, aside, header, section[aria-label], form[aria-label], [aria-label]:not(button):not(a):not(input):not(textarea):not(svg)');
  const inside = box ? clean(box.getAttribute("aria-label") || (box.tagName === "NAV" ? "navigation" : box.tagName === "ASIDE" ? "side panel" : box.tagName === "HEADER" ? "top bar" : ""), 50) : "";
  return { place: `${up === "middle" && across === "middle" ? "centre" : `${up}, ${across}`}${inside ? `, in "${inside}"` : ""}`, onScreen };
}

function stateOf(el: Element): string {
  const bits: string[] = [];
  if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") bits.push("disabled");
  if (el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") || el.getAttribute("aria-pressed") === "true") bits.push("selected");
  if ((el as HTMLInputElement).checked || el.getAttribute("aria-checked") === "true") bits.push("checked");
  if (el.getAttribute("aria-expanded") === "true") bits.push("open");
  return bits.join(", ");
}

export type Snapshot = { text: string; refs: Map<string, HTMLElement> };

export function takeSnapshot(skip: Element | null): Snapshot {
  document.querySelectorAll("[data-agent-ref]").forEach(el => el.removeAttribute("data-agent-ref"));
  const picked: { el: HTMLElement; line: string; text: boolean; onScreen: boolean }[] = [];
  const textOwners = new Set<Element>();
  for (const node of document.body.querySelectorAll(ALL)) {
    const el = node as HTMLElement;
    if (hidden(el, skip)) continue;
    const { kind, fillable } = kindOf(el);
    const isText = !el.matches(INTERACTIVE);
    if (isText) {
      const owner = el.parentElement?.closest(TEXTUAL);
      if (owner && textOwners.has(owner)) continue;
    }
    const { place, onScreen } = whereOf(el);
    let body: string;
    if (isText) {
      body = clean(el.innerText, kind.startsWith("heading") ? 120 : 280);
      if (body.length < 2) continue;
      textOwners.add(el);
    } else {
      body = labelOf(el);
      if (!body && kind !== "textbox" && kind !== "field") continue;
    }
    let line = `${kind} ${quote(body)}`;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      const value = clean(el.value, el instanceof HTMLTextAreaElement ? 800 : 200);
      line += value ? ` = ${quote(value)}` : " (empty)";
      if (!fillable) line += " (you cannot type here)";
    }
    const st = stateOf(el);
    picked.push({ el, line: `${line} · ${place}${st ? ` · ${st}` : ""}`, text: isText, onScreen });
  }
  // Keep the page readable for the model: on screen first, then the nearest of the rest.
  let kept = picked;
  if (kept.length > MAX_ITEMS || kept.filter(p => p.text).length > MAX_TEXT_ITEMS) {
    let texts = 0;
    const onScreen = picked.filter(p => p.onScreen);
    const rest = picked.filter(p => !p.onScreen);
    kept = [...onScreen, ...rest].filter(p => (p.text ? ++texts <= MAX_TEXT_ITEMS : true)).slice(0, MAX_ITEMS);
    const order = new Map(picked.map((p, i) => [p, i]));
    kept.sort((a, b) => order.get(a)! - order.get(b)!);
  }
  const refs = new Map<string, HTMLElement>();
  const lines = kept.map((p, i) => {
    const ref = `r${i + 1}`;
    p.el.setAttribute("data-agent-ref", ref);
    refs.set(ref, p.el);
    return `[${ref}] ${p.line}`;
  });
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const head = [
    `Window ${window.innerWidth} by ${window.innerHeight} pixels; page scrolled ${scrollable > 0 ? Math.round((window.scrollY / scrollable) * 100) : 0}%.`,
  ];
  const selection = clean(window.getSelection()?.toString(), 600);
  if (selection) head.push(`The intern has selected this text: ${quote(selection)}`);
  const focus = document.activeElement?.getAttribute("data-agent-ref");
  if (focus) head.push(`Keyboard focus is on [${focus}].`);
  if (picked.length > kept.length) head.push(`(${picked.length - kept.length} more items further away are not listed.)`);
  return { text: `${head.join("\n")}\n${lines.join("\n")}`, refs };
}

// After moving to another page the old refs are gone; find something by what it says instead.
export function findByText(text: string, skip: Element | null): HTMLElement | null {
  const want = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!want) return null;
  let best: { el: HTMLElement; score: number } | null = null;
  for (const node of document.body.querySelectorAll(ALL)) {
    const el = node as HTMLElement;
    if (hidden(el, skip)) continue;
    const label = (el.matches(INTERACTIVE) ? labelOf(el) : clean(el.innerText, 400)).toLowerCase();
    if (!label.includes(want)) continue;
    const score = (label === want ? 0 : 1) + (el.matches(INTERACTIVE) ? 0 : 0.5) + label.length / 1000;
    if (!best || score < best.score) best = { el, score };
  }
  return best?.el ?? null;
}
