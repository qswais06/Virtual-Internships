// The codebase the intern works in: a trimmed, fictional copy of Balesh's student web app.
// Plain JavaScript modules and Vitest style tests that run in the browser sandbox. The bugs
// are real bugs in this code; nothing in a file marks where they are. Files are written with
// String.raw so regular expressions keep their backslashes; the code avoids template literals.

export type Files = Record<string, string>;

const README = String.raw`# balesh-web (lite)

The student side of Balesh: internship search, deadlines, applying, and Premium.
This is a trimmed copy of the real app for the internship: same structure and habits,
smaller data, and a fake payment provider.

## Run the tests

Press "Run tests" above the editor, or Ctrl+Enter. Tests live in tests/ and use Vitest.
CI runs the same tests on every pull request, plus acceptance checks for the ticket.

## Where things are

src/search/        the search box, filters, share links, search as you type
src/internships/   how a listing card shows pay and deadlines
src/apply/         the apply form: phone numbers, sending an application
src/billing/       Premium: plans and checkout
src/lib/           shared helpers: money, dates, Arabic text, the payment provider client
src/data/          sample data used locally and in tests

## Conventions

Money is stored as whole fils (1 JOD = 1000 fils). Never store dinars as decimals.
Dates students see are Amman dates (see TIMEZONE in src/config.js).
Every bug fix comes with a test that fails without the fix.
`;

const CONTRIBUTING = String.raw`# Contributing

1. Pick up a ticket and start a branch from main.
2. Keep the change small. One ticket, one pull request.
3. Write or update tests. A bug fix needs a test that fails before the fix.
4. Open a pull request that says what changed, why, and how you tested it.
5. CI runs every test, including acceptance checks for the ticket.
6. You need one approval. Reply to every comment: change the code, or explain why not.
7. The author merges once the pull request is approved and green.
`;

const PACKAGE = String.raw`{
  "name": "balesh-web-lite",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run"
  },
  "devDependencies": {
    "vitest": "^4.1.0"
  }
}
`;

const CONFIG = String.raw`// Settings shared by the student web app.

export const TIMEZONE = "Asia/Amman";
export const CURRENCY = "JOD";

// Features that are built but not switched on for everyone yet.
export const FLAGS = {
  promoCodes: false,
};
`;

const MONEY = String.raw`// Money is stored in fils: 1 JOD = 1000 fils. Keep amounts as whole numbers of fils
// and only turn them into dinars when you show them.

export const FILS_PER_JOD = 1000;

export function toFils(jod) {
  return Math.round(jod * FILS_PER_JOD);
}

export function formatJod(fils) {
  const jod = fils / FILS_PER_JOD;
  if (Number.isInteger(jod)) return "JOD " + jod;
  return "JOD " + jod.toFixed(3);
}
`;

const TIME = String.raw`import { TIMEZONE } from "../config.js";

// The calendar date in Amman for a moment in time, as "YYYY-MM-DD".
export function ammanDate(moment = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(moment);
}

// Whole days from one "YYYY-MM-DD" date to another.
export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
`;

const ARABIC = String.raw`// Helpers for Arabic text. Qais wrote them for the employer dashboard, which cleans up
// names and numbers that employers paste in. Use them anywhere people type Arabic.

const EASTERN = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

// Arabic and Persian digits become 0 to 9; everything else stays as it is.
// toWesternDigits("٠٧٩ ١٢٣") returns "079 123".
export function toWesternDigits(text) {
  return String(text ?? "").replace(/[٠-٩۰-۹]/g, digit => String(Math.max(EASTERN.indexOf(digit), PERSIAN.indexOf(digit))));
}

// Removes tashkeel (short vowel marks, like the fatha in هَ) and tatweel (the stretching
// line in تـسويق), which some keyboards and posters add.
// stripTashkeel("هَندسة") returns "هندسة".
export function stripTashkeel(text) {
  return String(text ?? "").replace(/[\u064B-\u0652\u0670\u0640]/g, "");
}
`;

const PROVIDER = String.raw`// The payment provider client. Locally and in tests this is a fake that behaves like the
// real provider: amounts must be whole fils, and a refused payment throws.

export function createProvider() {
  const charges = [];
  return {
    charges,
    charge({ amount, currency, student }) {
      if (!Number.isInteger(amount) || amount <= 0) {
        const error = new Error("amount must be a positive whole number of fils, got " + amount);
        error.name = "PaymentError";
        throw error;
      }
      const charge = { id: "ch_" + (charges.length + 1), amount, currency, student };
      charges.push(charge);
      return charge;
    },
  };
}
`;

const DEADLINE = String.raw`// A deadline is a calendar date such as "2026-10-08". The listing stays open until the
// end of that day, and the badge counts whole days.

const DAY = 24 * 60 * 60 * 1000;

function dayNumber(moment) {
  return Math.floor(moment.getTime() / DAY);
}

export function daysLeft(deadline, now = new Date()) {
  return dayNumber(new Date(deadline)) - dayNumber(now);
}

export function isOpen(listing, now = new Date()) {
  return daysLeft(listing.deadline, now) >= 0;
}

export function deadlineLabel(listing, now = new Date()) {
  const left = daysLeft(listing.deadline, now);
  if (left < 0) return "Closed";
  if (left === 0) return "Closes today";
  if (left === 1) return "Closes tomorrow";
  return left + " days left";
}
`;

const FORMAT = String.raw`import { formatJod } from "../lib/money.js";

// How a listing card shows pay. stipend is the monthly amount in fils, or null when the
// employer pays but did not share the amount.
export function stipendLabel(listing) {
  if (!listing.paid) return "Unpaid";
  return formatJod(listing.stipend / 1000) + " a month";
}
`;

const PHONE_BEFORE = String.raw`// Turns whatever a student types into one format: +9627XXXXXXXX.
// Returns null when it cannot be a Jordanian mobile number.

export function normalizePhone(input) {
  const digits = String(input ?? "").replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("00962")) local = local.slice(5);
  else if (local.startsWith("962")) local = local.slice(3);
  if (local.startsWith("0")) local = local.slice(1);
  if (!/^7[789]\d{7}$/.test(local)) return null;
  return "+962" + local;
}
`;

// After #61: the input goes through Qais's toWesternDigits before anything else.
const PHONE = String.raw`import { toWesternDigits } from "../lib/arabic.js";

` + PHONE_BEFORE.replace('String(input ?? "").replace(/\\D/g, "")', 'toWesternDigits(input).replace(/\\D/g, "")');

const SUBMIT = String.raw`import { normalizePhone } from "./phone.js";

// Sends an application. api.post(path, body, options) resolves to { id } for the new
// application, and rejects when the network or the server fails.
export async function submitApplication(api, form) {
  const phone = normalizePhone(form.phone);
  if (!phone) return { ok: false, error: "Enter a Jordanian mobile number, for example 079 123 4567" };
  const created = await api.post("/applications", { listingId: form.listingId, phone, note: form.note || "" });
  return { ok: true, id: created.id };
}
`;

const NORMALIZE = String.raw`// Makes text comparable for search, so "  Data Analyst" and "data analyst" match.
export function normalize(text) {
  return String(text ?? "").trim().toLowerCase();
}
`;

const FILTERS = String.raw`import { normalize } from "./normalize.js";

// Whether a listing belongs in the results for the current search and filters.
// filters: { query, city, field, paid, remote }
export function matches(listing, filters) {
  const query = normalize(filters.query);
  if (query) {
    const text = normalize(listing.title + " " + listing.company);
    if (!text.includes(query)) return false;
  }
  if (filters.city && listing.city !== filters.city) return false;
  if (filters.field && listing.field !== filters.field) return false;
  if (filters.paid && !listing.paid) return false;
  if (filters.remote && !listing.remote) return false;
  return true;
}

export function search(listings, filters) {
  return listings.filter(listing => matches(listing, filters));
}
`;

const QUERY = String.raw`// Share links: the filters a student picked, written into the address and read back.
export function toQuery(filters) {
  return "?q=" + filters.query + "&city=" + filters.city;
}

export function fromQuery(search) {
  const params = new URLSearchParams(search);
  return { query: params.get("q") || "", city: params.get("city") || "" };
}
`;

const CLIENT = String.raw`// Search as you type. load(query) asks the server for results, and render(results, query)
// puts them on the screen.
export function createSearch(load, render) {
  return async function search(query) {
    const results = await load(query);
    render(results, query);
    return results;
  };
}
`;

const PLANS = String.raw`// Premium plans. Prices are in fils.
export const PLANS = {
  monthly: { id: "monthly", name: "Premium, monthly", price: 4990 },
  semester: { id: "semester", name: "Premium, one semester", price: 19990 },
};
`;

const CHECKOUT = String.raw`import { PLANS } from "./plans.js";
import { CURRENCY } from "../config.js";

// Starts a Premium payment. provider.charge({ amount, currency, student }) asks the
// payment provider and throws when the payment is refused.
export function checkout(provider, { planId, student }) {
  const plan = PLANS[planId];
  if (!plan) throw new Error("Unknown plan " + planId);
  const charge = provider.charge({ amount: plan.price, currency: CURRENCY, student });
  return { ok: true, charge: charge.id, amount: plan.price };
}
`;

const LISTINGS = String.raw`// Sample listings. The live app reads these from the database; the shape is the same.
// stipend is monthly, in fils, or null when the employer pays but did not share the amount.
// deadline is the last day students can apply, as an Amman date.

export const CITIES = ["Amman", "Irbid", "Zarqa", "Aqaba", "Salt"];
export const FIELDS = ["software", "data", "design", "marketing", "business", "engineering", "finance", "health"];

export const LISTINGS = [
  { id: "nashmi-frontend", title: "Frontend developer intern", titleAr: "متدرب تطوير واجهات أمامية", company: "App studio", companyAr: "استوديو تطبيقات", city: "Amman", field: "software", paid: true, stipend: 200000, remote: false, deadline: "2026-10-21", tags: ["برمجة", "programming", "react"] },
  { id: "petra-data", title: "Data analyst intern", titleAr: "متدرب تحليل بيانات", company: "Data analytics firm", companyAr: "شركة تحليل بيانات", city: "Amman", field: "data", paid: true, stipend: 180000, remote: false, deadline: "2026-10-18", tags: ["بيانات", "data", "excel", "sql"] },
  { id: "qalaa-security", title: "Cybersecurity intern", titleAr: "متدرب أمن سيبراني", company: "Cybersecurity firm", companyAr: "شركة أمن سيبراني", city: "Amman", field: "software", paid: true, stipend: 220000, remote: false, deadline: "2026-10-25", tags: ["أمن", "security", "شبكات"] },
  { id: "souq-marketing", title: "Digital marketing intern", titleAr: "متدرب تسويق رقمي", company: "Marketing agency", companyAr: "وكالة تسويق", city: "Irbid", field: "marketing", paid: true, stipend: 120000, remote: false, deadline: "2026-10-16", tags: ["تسويق", "marketing"] },
  { id: "wadi-design", title: "Graphic design intern", titleAr: "متدرب تصميم جرافيك", company: "Design studio", companyAr: "استوديو تصميم", city: "Amman", field: "design", paid: false, stipend: null, remote: false, deadline: "2026-10-20", tags: ["تصميم", "design", "figma"] },
  { id: "zarqa-accounting", title: "Accounting intern", titleAr: "متدرب محاسبة", company: "Trading company", companyAr: "شركة تجارية", city: "Zarqa", field: "finance", paid: true, stipend: 100000, remote: false, deadline: "2026-10-30", tags: ["محاسبة", "accounting", "excel"] },
  { id: "sanad-backend", title: "Backend developer intern", titleAr: "متدرب تطوير الأنظمة الخلفية", company: "Payments startup", companyAr: "شركة دفع إلكتروني", city: "Amman", field: "software", paid: true, stipend: 250000, remote: false, deadline: "2026-11-05", tags: ["برمجة", "programming", "node"] },
  { id: "nashmi-qa", title: "Junior QA tester", titleAr: "مختبر جودة برمجيات مبتدئ", company: "App studio", companyAr: "استوديو تطبيقات", city: "Amman", field: "software", paid: true, stipend: 150000, remote: false, deadline: "2026-10-04", tags: ["اختبار", "testing", "qa"] },
  { id: "aqaba-business", title: "Business administration intern", titleAr: "متدرب إدارة أعمال", company: "Logistics company", companyAr: "شركة خدمات لوجستية", city: "Aqaba", field: "business", paid: true, stipend: 130000, remote: false, deadline: "2026-10-28", tags: ["إدارة", "business"] },
  { id: "rakwa-mobile", title: "Mobile developer intern", titleAr: "متدرب تطوير تطبيقات الهاتف", company: "Software lab", companyAr: "مختبر برمجيات", city: "Amman", field: "software", paid: true, stipend: 220000, remote: true, deadline: "2026-11-12", tags: ["برمجة", "flutter", "mobile"] },
  { id: "sahab-support", title: "Customer support intern", titleAr: "متدرب دعم فني", company: "Telecom provider", companyAr: "مزود اتصالات", city: "Amman", field: "business", paid: true, stipend: 110000, remote: false, deadline: "2026-10-14", tags: ["دعم فني", "support"] },
  { id: "hikaya-writer", title: "Arabic content writer intern", titleAr: "متدرب كتابة محتوى عربي", company: "Media production house", companyAr: "دار إنتاج إعلامي", city: "Amman", field: "marketing", paid: true, stipend: 90000, remote: true, deadline: "2026-10-23", tags: ["كتابة", "محتوى", "content"] },
  { id: "rakwa-ux", title: "UX design intern", titleAr: "متدرب تصميم تجربة المستخدم", company: "Software lab", companyAr: "مختبر برمجيات", city: "Amman", field: "design", paid: true, stipend: 160000, remote: false, deadline: "2026-10-19", tags: ["تصميم", "ux", "research"] },
  { id: "petra-ml", title: "Machine learning intern", titleAr: "متدرب تعلّم الآلة", company: "Data analytics firm", companyAr: "شركة تحليل بيانات", city: "Amman", field: "data", paid: true, stipend: 250000, remote: true, deadline: "2026-11-20", tags: ["ذكاء اصطناعي", "ai", "python"] },
  { id: "jabal-civil", title: "Civil engineering intern", titleAr: "متدرب هندسة مدنية", company: "Construction company", companyAr: "شركة إنشاءات", city: "Irbid", field: "engineering", paid: true, stipend: 150000, remote: false, deadline: "2026-10-27", tags: ["هندسة", "civil", "autocad"] },
  { id: "souq-social", title: "Social media intern", titleAr: "متدرب إدارة منصات التواصل", company: "Marketing agency", companyAr: "وكالة تسويق", city: "Irbid", field: "marketing", paid: false, stipend: null, remote: false, deadline: "2026-10-12", tags: ["تسويق", "تواصل اجتماعي", "instagram"] },
  { id: "sanad-finance", title: "Finance analyst intern", titleAr: "متدرب تحليل مالي", company: "Payments startup", companyAr: "شركة دفع إلكتروني", city: "Amman", field: "finance", paid: true, stipend: null, remote: false, deadline: "2026-11-01", tags: ["مالية", "finance", "excel"] },
  { id: "noor-electrical", title: "Electrical engineering intern", titleAr: "متدرب هندسة كهربائية", company: "Energy company", companyAr: "شركة طاقة", city: "Zarqa", field: "engineering", paid: true, stipend: 140000, remote: false, deadline: "2026-11-08", tags: ["هندسة", "طاقة شمسية", "solar"] },
  { id: "mawj-software", title: "Software engineering intern", titleAr: "متدرب هندسة برمجيات", company: "Tech startup", companyAr: "شركة تقنية ناشئة", city: "Irbid", field: "software", paid: true, stipend: 180000, remote: false, deadline: "2026-10-26", tags: ["برمجة", "programming", "java"] },
  { id: "zarqa-data-entry", title: "Data entry intern", titleAr: "متدرب إدخال بيانات", company: "Trading company", companyAr: "شركة تجارية", city: "Zarqa", field: "data", paid: true, stipend: 87500, remote: false, deadline: "2026-10-15", tags: ["بيانات", "excel"] },
  { id: "mujib-hotel", title: "Hotel operations intern", titleAr: "متدرب عمليات فندقية", company: "Hotel group", companyAr: "مجموعة فنادق", city: "Aqaba", field: "business", paid: true, stipend: 120000, remote: false, deadline: "2026-11-10", tags: ["فنادق", "سياحة", "hospitality"] },
  { id: "aqaba-hr", title: "Human resources intern", titleAr: "متدرب موارد بشرية", company: "Logistics company", companyAr: "شركة خدمات لوجستية", city: "Aqaba", field: "business", paid: false, stipend: null, remote: false, deadline: "2026-10-22", tags: ["موارد بشرية", "hr"] },
  { id: "sahab-devops", title: "DevOps intern", titleAr: "متدرب عمليات التطوير", company: "Telecom provider", companyAr: "مزود اتصالات", city: "Amman", field: "software", paid: true, stipend: 230000, remote: true, deadline: "2026-11-15", tags: ["برمجة", "linux", "cloud"] },
  { id: "hikaya-video", title: "Video editing intern", titleAr: "متدرب مونتاج فيديو", company: "Media production house", companyAr: "دار إنتاج إعلامي", city: "Amman", field: "design", paid: true, stipend: 100000, remote: false, deadline: "2026-10-29", tags: ["مونتاج", "video"] },
  { id: "sahab-network", title: "Network engineering intern", titleAr: "متدرب هندسة شبكات", company: "Telecom provider", companyAr: "مزود اتصالات", city: "Irbid", field: "engineering", paid: true, stipend: 130000, remote: false, deadline: "2026-11-03", tags: ["شبكات", "networking"] },
  { id: "tala-sales", title: "Sales intern", titleAr: "متدرب مبيعات", company: "Food manufacturer", companyAr: "شركة أغذية", city: "Amman", field: "business", paid: true, stipend: 110000, remote: false, deadline: "2026-10-24", tags: ["مبيعات", "sales"] },
  { id: "salt-research", title: "Public health research assistant", titleAr: "مساعد باحث في الصحة العامة", company: "Health institute", companyAr: "معهد صحي", city: "Salt", field: "health", paid: false, stipend: null, remote: false, deadline: "2026-11-30", tags: ["صحة", "بحث", "research"] },
  { id: "rakwa-games", title: "Game developer intern", titleAr: "متدرب تطوير ألعاب", company: "Software lab", companyAr: "مختبر برمجيات", city: "Amman", field: "software", paid: true, stipend: 200000, remote: true, deadline: "2026-11-18", tags: ["برمجة", "unity", "games"] },
  { id: "hikaya-translation", title: "Translation intern", titleAr: "متدرب ترجمة", company: "Media production house", companyAr: "دار إنتاج إعلامي", city: "Amman", field: "marketing", paid: true, stipend: 80000, remote: true, deadline: "2026-10-31", tags: ["ترجمة", "translation"] },
  { id: "rahma-hospital", title: "Hospital administration intern", titleAr: "متدرب إدارة مستشفى", company: "Private hospital", companyAr: "مستشفى خاص", city: "Irbid", field: "health", paid: true, stipend: 120000, remote: false, deadline: "2026-11-06", tags: ["مستشفى", "إدارة", "healthcare"] },
];
`;

const TEST_PHONE_BEFORE = String.raw`import { describe, it, expect } from "vitest";
import { normalizePhone } from "../src/apply/phone.js";

describe("normalizePhone", () => {
  it("accepts the usual ways students type a mobile number", () => {
    expect(normalizePhone("0791234567")).toBe("+962791234567");
    expect(normalizePhone("+962 79 123 4567")).toBe("+962791234567");
    expect(normalizePhone("00962791234567")).toBe("+962791234567");
  });

  it("rejects numbers that are not Jordanian mobiles", () => {
    expect(normalizePhone("065512345")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
  });
});
`;

const TEST_PHONE = String.raw`import { describe, it, expect } from "vitest";
import { normalizePhone } from "../src/apply/phone.js";

describe("normalizePhone", () => {
  it("accepts the usual ways students type a mobile number", () => {
    expect(normalizePhone("0791234567")).toBe("+962791234567");
    expect(normalizePhone("+962 79 123 4567")).toBe("+962791234567");
    expect(normalizePhone("00962791234567")).toBe("+962791234567");
  });

  it("accepts a number typed with Arabic digits", () => {
    expect(normalizePhone("٠٧٩١٢٣٤٥٦٧")).toBe("+962791234567");
  });

  it("rejects numbers that are not Jordanian mobiles", () => {
    expect(normalizePhone("065512345")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
  });
});
`;

const TEST_ARABIC = String.raw`import { describe, it, expect } from "vitest";
import { stripTashkeel, toWesternDigits } from "../src/lib/arabic.js";

describe("arabic", () => {
  it("turns Arabic and Persian digits into 0 to 9", () => {
    expect(toWesternDigits("٠٧٩١٢٣٤٥٦٧")).toBe("0791234567");
    expect(toWesternDigits("۰۷۹")).toBe("079");
  });

  it("leaves everything else as it is", () => {
    expect(toWesternDigits("+962 79")).toBe("+962 79");
  });

  it("removes tashkeel and tatweel", () => {
    expect(stripTashkeel("هَندسة")).toBe("هندسة");
    expect(stripTashkeel("تـسويق")).toBe("تسويق");
  });
});
`;

const TEST_MONEY = String.raw`import { describe, it, expect } from "vitest";
import { formatJod, toFils } from "../src/lib/money.js";

describe("money", () => {
  it("formats whole dinars without decimals", () => {
    expect(formatJod(150000)).toBe("JOD 150");
  });

  it("keeps all three fils digits otherwise", () => {
    expect(formatJod(4990)).toBe("JOD 4.990");
  });

  it("turns dinars into whole fils", () => {
    expect(toFils(4.99)).toBe(4990);
  });
});
`;

const TEST_FORMAT = String.raw`import { describe, it, expect } from "vitest";
import { stipendLabel } from "../src/internships/format.js";

describe("stipendLabel", () => {
  it("shows unpaid listings as unpaid", () => {
    expect(stipendLabel({ paid: false, stipend: null })).toBe("Unpaid");
  });
});
`;

const TEST_DEADLINE = String.raw`import { describe, it, expect } from "vitest";
import { daysLeft, deadlineLabel, isOpen } from "../src/internships/deadline.js";

const listing = { deadline: "2026-10-08" };
const at = iso => new Date(iso);

describe("deadline", () => {
  it("counts the days left", () => {
    expect(daysLeft("2026-10-08", at("2026-10-05T12:00:00+03:00"))).toBe(3);
  });

  it("says when a listing closes today or tomorrow", () => {
    expect(deadlineLabel(listing, at("2026-10-08T10:00:00+03:00"))).toBe("Closes today");
    expect(deadlineLabel(listing, at("2026-10-07T10:00:00+03:00"))).toBe("Closes tomorrow");
  });

  it("closes after the deadline", () => {
    expect(isOpen(listing, at("2026-10-09T12:00:00+03:00"))).toBe(false);
  });
});
`;

const TEST_FILTERS = String.raw`import { describe, it, expect } from "vitest";
import { search } from "../src/search/filters.js";
import { LISTINGS } from "../src/data/listings.js";

const ids = list => list.map(listing => listing.id);

describe("search", () => {
  it("finds listings by English title", () => {
    expect(ids(search(LISTINGS, { query: "data analyst" }))).toContain("petra-data");
  });

  it("ignores case and spaces around the query", () => {
    expect(ids(search(LISTINGS, { query: "  Data Analyst " }))).toContain("petra-data");
  });

  it("combines filters", () => {
    const found = search(LISTINGS, { query: "", city: "Irbid", paid: true });
    expect(found.length).toBeGreaterThan(0);
    expect(found.every(listing => listing.city === "Irbid" && listing.paid)).toBe(true);
  });
});
`;

const TEST_CHECKOUT = String.raw`import { describe, it, expect } from "vitest";
import { checkout } from "../src/billing/checkout.js";
import { createProvider } from "../src/lib/provider.js";

describe("checkout", () => {
  it("charges the plan price", () => {
    const provider = createProvider();
    const result = checkout(provider, { planId: "monthly", student: "stu_1" });
    expect(result.ok).toBe(true);
    expect(provider.charges[0].amount).toBe(4990);
  });

  it("refuses an unknown plan", () => {
    expect(() => checkout(createProvider(), { planId: "gold", student: "stu_1" })).toThrow();
  });
});
`;

// main as the intern finds it on day one, after the mentor's fix (#61) merged that morning.
export const INITIAL_MAIN: Files = {
  "README.md": README,
  "CONTRIBUTING.md": CONTRIBUTING,
  "package.json": PACKAGE,
  "src/config.js": CONFIG,
  "src/lib/money.js": MONEY,
  "src/lib/time.js": TIME,
  "src/lib/arabic.js": ARABIC,
  "src/lib/provider.js": PROVIDER,
  "src/data/listings.js": LISTINGS,
  "src/internships/format.js": FORMAT,
  "src/internships/deadline.js": DEADLINE,
  "src/apply/phone.js": PHONE,
  "src/apply/submit.js": SUBMIT,
  "src/search/normalize.js": NORMALIZE,
  "src/search/filters.js": FILTERS,
  "src/search/query.js": QUERY,
  "src/search/client.js": CLIENT,
  "src/billing/plans.js": PLANS,
  "src/billing/checkout.js": CHECKOUT,
  "tests/money.test.js": TEST_MONEY,
  "tests/format.test.js": TEST_FORMAT,
  "tests/deadline.test.js": TEST_DEADLINE,
  "tests/phone.test.js": TEST_PHONE,
  "tests/arabic.test.js": TEST_ARABIC,
  "tests/filters.test.js": TEST_FILTERS,
  "tests/checkout.test.js": TEST_CHECKOUT,
};

// main as it was before #61: where the mentor's worked fix starts.
export const BEFORE_61: Files = { ...INITIAL_MAIN, "src/apply/phone.js": PHONE_BEFORE, "tests/phone.test.js": TEST_PHONE_BEFORE };

export const ORIGINALS = { phoneBefore: PHONE_BEFORE, phone: PHONE, phoneTestBefore: TEST_PHONE_BEFORE, phoneTest: TEST_PHONE };

// Commit history on main before the internship starts. Each entry lists what it changed, so
// the history view can show real diffs and authors.
export type Change = { path: string; before: string | null; after: string | null };
export type Commit = { id: string; message: string; author: string; when: string; day: number; pr?: number; changes: Change[] };

const add = (path: string): Change => ({ path, before: null, after: INITIAL_MAIN[path] });

export const HISTORY: Commit[] = [
  { id: "a41f0c2", message: "Start the trimmed student app for the engineering internship", author: "swais", when: "21 Sep", day: -13, changes: ["README.md", "CONTRIBUTING.md", "package.json", "src/config.js", "src/lib/money.js", "src/lib/provider.js", "src/data/listings.js", "src/billing/plans.js", "src/billing/checkout.js", "tests/money.test.js", "tests/checkout.test.js", "src/apply/submit.js"].map(add) },
  { id: "c90d317", message: "Search: filter by city, field, paid and remote (#48)", author: "swais", when: "23 Sep", day: -11, pr: 48, changes: ["src/search/normalize.js", "src/search/filters.js", "tests/filters.test.js"].map(add) },
  { id: "5be2a8d", message: "Deadline badges on listing cards (#49)", author: "rami", when: "24 Sep", day: -10, pr: 49, changes: ["src/internships/deadline.js", "tests/deadline.test.js"].map(add) },
  { id: "e17a6f4", message: "Accept 00962 and +962 phone formats (#50)", author: "swais", when: "25 Sep", day: -9, pr: 50, changes: [{ path: "src/apply/phone.js", before: null, after: PHONE_BEFORE }, { path: "tests/phone.test.js", before: null, after: TEST_PHONE_BEFORE }] },
  { id: "4e2c9b1", message: "Arabic text helpers for the employer dashboard (#51)", author: "swais", when: "26 Sep", day: -8, pr: 51, changes: ["src/lib/arabic.js", "tests/arabic.test.js"].map(add) },
  { id: "9d3c55e", message: "Share links, first version (#52)", author: "rami", when: "28 Sep", day: -6, pr: 52, changes: ["src/search/query.js"].map(add) },
  { id: "71af0b9", message: "Amman date helpers for billing receipts (#53)", author: "swais", when: "29 Sep", day: -5, pr: 53, changes: ["src/lib/time.js"].map(add) },
  { id: "f2b6e01", message: "Show stipends on listing cards (#54)", author: "qubti", when: "30 Sep", day: -4, pr: 54, changes: ["src/internships/format.js", "tests/format.test.js"].map(add) },
  { id: "3c8e9aa", message: "Search as you type (#55)", author: "swais", when: "1 Oct", day: -3, pr: 55, changes: ["src/search/client.js"].map(add) },
  { id: "b5d1f7e", message: "Accept phone numbers typed in Arabic digits (#61)", author: "mentor", when: "Sun 4 Oct, 08:40", day: 1, pr: 61, changes: [{ path: "src/apply/phone.js", before: PHONE_BEFORE, after: PHONE }, { path: "tests/phone.test.js", before: TEST_PHONE_BEFORE, after: TEST_PHONE }] },
];
