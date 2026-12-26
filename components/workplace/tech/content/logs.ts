// Production data for the day 7 incident: logs, checkout attempts and deploys on Monday
// 12 October, generated deterministically so every intern sees the same morning. The
// failing amounts are exactly what #57's code produces (4990 or 19990 fils less 15 percent).

export type Level = "INFO" | "WARN" | "ERROR";
export type LogLine = { id: string; t: number; level: Level; service: "web" | "api" | "billing" | "mail" | "search" | "deploy"; msg: string; code?: string; plan?: string; student?: string; req?: string; amount?: number };
export type Bucket = { t: number; attempts: number; errors: number };

const h = (hh: number, mm: number, ss = 0) => hh * 3600 + mm * 60 + ss;
export const INCIDENT = { from: h(7, 30), deploy: h(8, 55), email: h(9, 0), start: h(9, 1), open: h(9, 40), cap: h(11, 0), handoff: h(11, 12), to: h(11, 30) };

export const clockLabel = (t: number, seconds = true) => {
  const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = Math.floor(t % 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}${seconds ? `:${String(ss).padStart(2, "0")}` : ""}`;
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PRICES = { monthly: 4990, semester: 19990 } as const;
const PERCENT: Record<string, number> = { PSUT20: 20, UJ15: 15, YU10: 10 };
const PAGES = ["/internships", "/internships/petra-data", "/internships/rakwa-ux", "/premium", "/applications", "/internships?q=data", "/profile"];

export type Attempt = { t: number; plan: "monthly" | "semester"; code: string | null; student: string; req: string };

// Every checkout attempt in the window, before any fix. After 09:00 the UJ email lands.
export function attempts(): Attempt[] {
  const rand = rng(712);
  const out: Attempt[] = [];
  for (let t = INCIDENT.from; t < INCIDENT.to; t += 30) {
    const busy = t >= INCIDENT.email;
    const chance = busy ? 0.62 : 0.09;
    if (rand() < chance) {
      const roll = rand();
      const code = !busy || roll < 0.18 ? null : roll < 0.68 ? "UJ15" : roll < 0.86 ? "PSUT20" : "YU10";
      out.push({ t: t + Math.floor(rand() * 29), plan: rand() < 0.78 ? "monthly" : "semester", code, student: `stu_${1000 + Math.floor(rand() * 8999)}`, req: `r_${Math.floor(rand() * 0xfffff).toString(16).padStart(5, "0")}` });
    }
  }
  return out;
}

export const discounted = (plan: "monthly" | "semester", code: string | null) => {
  const price = PRICES[plan];
  return code ? price * (1 - PERCENT[code] / 100) : price;
};

// Log lines up to the fix (or the end of the window). Lines after a fix are added by the UI
// from the intern's merged code, so the recovery reflects what they actually shipped.
export function incidentLogs(): LogLine[] {
  const rand = rng(1207);
  const lines: LogLine[] = [];
  let n = 0;
  const push = (line: Omit<LogLine, "id">) => lines.push({ ...line, id: `l${++n}` });
  for (let t = INCIDENT.from; t < INCIDENT.to; t += 17 + Math.floor(rand() * 26)) {
    const page = PAGES[Math.floor(rand() * PAGES.length)];
    const ms = 20 + Math.floor(rand() * 90);
    push({ t, level: "INFO", service: "web", msg: `GET ${page} 200 ${ms}ms` });
    if (rand() < 0.04) push({ t: t + 2, level: "WARN", service: "web", msg: "GET /favicon-32.png 404 3ms" });
  }
  push({ t: h(8, 40, 11), level: "WARN", service: "search", msg: "slow query 1840ms q=برمجة results=0" });
  push({ t: h(8, 55, 2), level: "INFO", service: "deploy", msg: "deploy #66 \"Turn on promo codes for the UJ campaign\" by swais: FLAGS.promoCodes false to true" });
  push({ t: h(9, 0, 0), level: "INFO", service: "mail", msg: "campaign sent: uj-premium-october, 8,412 recipients" });
  push({ t: h(9, 14, 37), level: "ERROR", service: "mail", msg: "bounce for stu_2210: mailbox full" });
  push({ t: h(9, 20, 5), level: "WARN", service: "search", msg: "slow query 1610ms q=تحليل بيانات results=0" });
  push({ t: h(9, 33, 48), level: "ERROR", service: "mail", msg: "bounce for stu_7781: address does not exist" });
  const retried = new Set<string>();
  for (const a of attempts()) {
    const amount = discounted(a.plan, a.code);
    const base = { code: a.code ?? "none", plan: a.plan, student: a.student, req: a.req, amount };
    push({ t: a.t, level: "INFO", service: "api", msg: `POST /premium/checkout plan=${a.plan} code=${a.code ?? "none"}`, ...base });
    if (Number.isInteger(amount)) push({ t: a.t + 1, level: "INFO", service: "billing", msg: `checkout ok plan=${a.plan} code=${a.code ?? "none"} amount=${amount}`, ...base });
    else {
      push({ t: a.t + 1, level: "ERROR", service: "billing", msg: `checkout failed plan=${a.plan} code=${a.code} PaymentError: amount must be a positive whole number of fils, got ${amount}`, ...base });
      push({ t: a.t + 1, level: "ERROR", service: "api", msg: `POST /premium/checkout 500 ${180 + Math.floor(rand() * 120)}ms`, ...base });
      if (!retried.has(a.student) && rand() < 0.35) {
        retried.add(a.student);
        push({ t: a.t + 25 + Math.floor(rand() * 40), level: "WARN", service: "billing", msg: `student ${a.student} retried checkout after a failure`, student: a.student });
      }
    }
  }
  return lines.sort((x, y) => x.t - y.t);
}

// Five minute buckets of checkout attempts and failures, cut off at the fix if there is one.
export function errorSeries(fixedAt: number | null): Bucket[] {
  const all = attempts();
  const out: Bucket[] = [];
  for (let t = INCIDENT.from; t < INCIDENT.to; t += 300) {
    const inBucket = all.filter(a => a.t >= t && a.t < t + 300);
    const errors = inBucket.filter(a => !Number.isInteger(discounted(a.plan, a.code)) && (fixedAt === null || a.t < fixedAt)).length;
    out.push({ t, attempts: inBucket.length, errors });
  }
  return out;
}

export const FAILING_CODES = ["UJ15"];
