// The agent's finger: a ring that follows one element on the real page (re-measured every frame,
// so it stays on target while things scroll or move) with a short note beside it.

export class Pointer {
  private ring: HTMLDivElement;
  private tag: HTMLDivElement;
  private el: HTMLElement | null = null;
  private raf = 0;
  private until = 0;
  // The help panel: faded while the spot being shown is underneath it.
  avoid: HTMLElement | null = null;

  constructor(ringClass: string, tagClass: string) {
    this.ring = document.createElement("div");
    this.ring.className = ringClass;
    this.tag = document.createElement("div");
    this.tag.className = tagClass;
    for (const d of [this.ring, this.tag]) {
      d.setAttribute("data-agent-ignore", "");
      d.setAttribute("aria-hidden", "true");
      d.style.display = "none";
      document.body.appendChild(d);
    }
  }

  show(el: HTMLElement, note: string, ms = 7000) {
    this.dim(false);
    this.el = el;
    this.until = performance.now() + ms;
    this.tag.textContent = note;
    this.tag.style.display = note ? "block" : "none";
    this.ring.style.display = "block";
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = () => {
    const el = this.el;
    if (!el || !el.isConnected || performance.now() > this.until) { this.hide(); return; }
    const r = el.getBoundingClientRect();
    const pad = 6;
    Object.assign(this.ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    if (this.avoid) {
      const a = this.avoid.getBoundingClientRect();
      const under = r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom;
      this.avoid.style.opacity = under ? "0.18" : "";
      this.avoid.style.transition = "opacity 0.2s";
    }
    if (this.tag.style.display !== "none") {
      const below = r.top < 70;
      const left = Math.min(Math.max(8, r.left), window.innerWidth - this.tag.offsetWidth - 8);
      Object.assign(this.tag.style, { left: `${left}px`, top: below ? `${r.bottom + pad + 8}px` : `${r.top - pad - this.tag.offsetHeight - 8}px` });
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  // Faded while the words are about something else, so it never looks like the place being described.
  dim(on: boolean) {
    for (const d of [this.ring, this.tag]) { d.style.transition = "opacity 0.25s"; d.style.opacity = on ? "0.2" : ""; }
  }

  // Keep the current highlight for this much longer, then let it go (no change if nothing is shown).
  release(ms: number) {
    if (this.el) this.until = performance.now() + ms;
  }

  hide() {
    cancelAnimationFrame(this.raf);
    this.el = null;
    if (this.avoid) this.avoid.style.opacity = "";
    this.ring.style.display = "none";
    this.tag.style.display = "none";
  }

  destroy() {
    this.hide();
    this.ring.remove();
    this.tag.remove();
  }
}

// Type a draft into a text box so React sees every change, the way a person typing would.
function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export async function typeInto(el: HTMLInputElement | HTMLTextAreaElement, text: string, reduced: boolean) {
  el.focus({ preventScroll: true });
  if (reduced) { setValue(el, text); return; }
  const step = Math.max(2, Math.ceil(text.length / 45));
  for (let i = step; i < text.length; i += step) {
    setValue(el, text.slice(0, i));
    await new Promise(r => setTimeout(r, 16));
  }
  setValue(el, text);
}

export function restoreValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  setValue(el, value);
}
