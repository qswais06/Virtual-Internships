import type { PersonId } from "./people";
import type { TicketId } from "./tickets";
import { HISTORY, type Change } from "./repo";

// Pull requests written by teammates. They arrive on their day, carry real diffs, and some
// carry review threads. #57 is the one the intern reviews; its unfixed money bug is what
// breaks checkout on day 7. #70 is the half finished work the intern inherits on day 9.

export type AuthoredThread = { path: string; line: number; author: PersonId; body: string; kind: "blocking" | "suggestion" | "question" | "nit" | "praise" };
export type PlantedIssue = { id: string; path: string; lines: [number, number]; keywords: string[]; severity: "blocking" | "major" | "minor"; title: string; reply: string; fixed: boolean };

export type AuthoredPR = {
  number: number;
  title: string;
  author: PersonId;
  ticket?: TicketId;
  branch: string;
  body: string;
  opensDay: number;
  mergedDay?: number;
  mergedAt?: string;
  approvedBy?: PersonId;
  changes: Change[];
  conversation?: { author: PersonId; body: string }[];
  threads?: AuthoredThread[];
  planted?: PlantedIssue[];
  draft?: boolean;
};

const PROMOS_DATA = String.raw`// University partner codes for Premium. percent is the discount on the plan price.
// expires is the last day the code works.
export const PROMOS = [
  { code: "PSUT20", percent: 20, expires: "2026-12-31" },
  { code: "UJ15", percent: 15, expires: "2026-10-31" },
  { code: "YU10", percent: 10, expires: "2026-11-15" },
];
`;

export const PROMO_V1 = String.raw`import { PROMOS } from "../data/promos.js";

export function findPromo(code) {
  return PROMOS.find(promo => promo.code === code) || null;
}

// Returns the price after the code's discount, or the original price and an error.
export function applyPromo(price, code, now = new Date()) {
  const promo = findPromo(code);
  if (!promo) return { price, error: "That code does not exist" };
  if (now > new Date(promo.expires)) return { price, error: "That code has expired" };
  return { price: price * (1 - promo.percent / 100), code: promo.code };
}
`;

export const PROMO_V2 = String.raw`import { PROMOS } from "../data/promos.js";

// Codes match however the student typed them: " uj15" works like "UJ15".
export function findPromo(code) {
  const wanted = String(code || "").trim().toUpperCase();
  return PROMOS.find(promo => promo.code === wanted) || null;
}

// Returns the price after the code's discount, or the original price and an error.
export function applyPromo(price, code, now = new Date()) {
  const promo = findPromo(code);
  if (!promo) return { price, error: "That code does not exist" };
  if (now > new Date(promo.expires)) return { price, error: "That code has expired" };
  return { price: price * (1 - promo.percent / 100), code: promo.code };
}
`;

const CHECKOUT_BEFORE = HISTORY[0].changes.find(c => c.path === "src/billing/checkout.js")!.after!;

const CHECKOUT_57 = String.raw`import { PLANS } from "./plans.js";
import { applyPromo } from "./promo.js";
import { CURRENCY, FLAGS } from "../config.js";

// Starts a Premium payment. provider.charge({ amount, currency, student }) asks the
// payment provider and throws when the payment is refused.
export function checkout(provider, { planId, student, code, now = new Date() }) {
  const plan = PLANS[planId];
  if (!plan) throw new Error("Unknown plan " + planId);
  let amount = plan.price;
  if (FLAGS.promoCodes && code) {
    const discounted = applyPromo(plan.price, code, now);
    if (discounted.error) return { ok: false, error: discounted.error };
    amount = discounted.price;
  }
  const charge = provider.charge({ amount, currency: CURRENCY, student });
  return { ok: true, charge: charge.id, amount };
}
`;

const PROMO_TEST_V1 = String.raw`import { describe, it, expect } from "vitest";
import { applyPromo } from "../src/billing/promo.js";

describe("applyPromo", () => {
  it("takes 20 percent off with PSUT20", () => {
    expect(applyPromo(4990, "PSUT20", new Date("2026-10-06T10:00:00+03:00")).price).toBe(3992);
  });
});
`;

const PROMO_TEST_V2 = String.raw`import { describe, it, expect } from "vitest";
import { applyPromo } from "../src/billing/promo.js";
import { formatJod } from "../src/lib/money.js";

const today = new Date("2026-10-06T10:00:00+03:00");

describe("applyPromo", () => {
  it("takes 20 percent off with PSUT20", () => {
    expect(applyPromo(4990, "PSUT20", today).price).toBe(3992);
  });

  it("accepts codes typed in lowercase or with spaces", () => {
    expect(applyPromo(4990, " psut20 ", today).code).toBe("PSUT20");
  });

  it("rejects codes that do not exist", () => {
    expect(applyPromo(4990, "FREE100", today).error).toBeTruthy();
  });

  it("shows the UJ15 price to students", () => {
    expect(formatJod(applyPromo(4990, "UJ15", today).price)).toBe("JOD 4.242");
  });
});
`;

const CONFIG_OFF = HISTORY[0].changes.find(c => c.path === "src/config.js")!.after!;
const CONFIG_ON = CONFIG_OFF.replace("promoCodes: false", "promoCodes: true");

const SUBMIT_BEFORE = HISTORY[0].changes.find(c => c.path === "src/apply/submit.js")!.after!;

const SUBMIT_70 = SUBMIT_BEFORE + String.raw`
let sending = false;

// Wraps submitApplication so a double click sends one application, not two.
export function createApplier(api) {
  return async function apply(form) {
    if (sending) return { ok: false, error: "Already sending" };
    sending = true;
    const result = await submitApplication(api, form);
    sending = false;
    return result;
  };
}
`;

const SUBMIT_TEST_70 = String.raw`import { describe, it, expect } from "vitest";
import { createApplier } from "../src/apply/submit.js";

function fakeApi() {
  const posts = [];
  return {
    posts,
    post(path, body) {
      posts.push(body);
      return new Promise(resolve => setTimeout(() => resolve({ id: "app_" + posts.length }), 50));
    },
  };
}

describe("createApplier", () => {
  it("sends one application when the button is clicked twice", async () => {
    const api = fakeApi();
    const apply = createApplier(api);
    const form = { listingId: "petra-data", phone: "0791234567" };
    await Promise.all([apply(form), apply(form)]);
    expect(api.posts.length).toBe(1);
  });
});
`;

const pr61 = HISTORY.find(c => c.pr === 61)!;

export const AUTHORED_PRS: AuthoredPR[] = [
  {
    number: 61, title: "Accept phone numbers typed in Arabic digits", author: "mentor", ticket: "BAL-140", branch: "fix/arabic-digit-phones", opensDay: 1, mergedDay: 1, mergedAt: "Sun 08:40", approvedBy: "swais",
    body: "Students typing their number on an Arabic keyboard (٠٧٩...) were told it isn't a Jordanian mobile. The \\D regex removed the Arabic digits along with the spaces, so nothing was left.\n\nFix: run the input through toWesternDigits from src/lib/arabic.js (Qais wrote it for the employer dashboard) before stripping everything else, so Arabic and Persian digits become 0 to 9.\n\nTested: a new test with ٠٧٩١٢٣٤٥٦٧ fails without the change and passes with it. All tests pass. Checked the apply form in the preview.",
    changes: pr61.changes,
    conversation: [{ author: "swais", body: "Nice one. Approved, ship it." }],
  },
  {
    number: 57, title: "Promo codes for university partners", author: "swais", branch: "swais/promo-codes", opensDay: 3, mergedDay: 4, mergedAt: "Wed 10:10", approvedBy: "mentor",
    body: "Adds university partner promo codes to Premium checkout, behind FLAGS.promoCodes, so nothing changes until we switch it on for the UJ campaign next week.\n\n- PROMOS in src/data/promos.js (codes from Suhail)\n- applyPromo() in src/billing/promo.js\n- checkout() applies the code when the flag is on\n\nTested: new test for PSUT20, existing checkout tests pass.",
    changes: [
      { path: "src/data/promos.js", before: null, after: PROMOS_DATA },
      { path: "src/billing/promo.js", before: null, after: PROMO_V1 },
      { path: "src/billing/checkout.js", before: CHECKOUT_BEFORE, after: CHECKOUT_57 },
      { path: "tests/promo.test.js", before: null, after: PROMO_TEST_V1 },
    ],
    conversation: [{ author: "qubti", body: "Codes from the partnership agreements: PSUT20 until the end of the year, UJ15 for October, YU10 until mid November. UJ's email goes out next Monday morning." }],
    planted: [
      { id: "fils", path: "src/billing/promo.js", lines: [12, 12], severity: "blocking", title: "The discount can produce half a fils", keywords: ["fils", "whole", "round", "decimal", "fraction", "half", "integer", "float", "4241", "math.round", "rounding", "precision", ".5"], reply: "Prices are in fils, so the result is a whole number, isn't it? PSUT20 gives 3992 in my test. And the checkout page shows the price with formatJod, which rounds it, so students would see JOD 4.242 for UJ15.", fixed: false },
      { id: "expiry", path: "src/billing/promo.js", lines: [11, 11], severity: "major", title: "Expiry is compared at midnight UTC", keywords: ["expire", "expiry", "expires", "utc", "amman", "timezone", "time zone", "midnight", "end of day", "last day", "152", "date"], reply: "Ah, the same thing you fixed in the deadlines. Can I do it as a follow up after the campaign starts? UJ15 runs until the 31st anyway.", fixed: false },
      { id: "case", path: "src/billing/promo.js", lines: [3, 5], severity: "minor", title: "Codes only match exactly as stored", keywords: ["case", "uppercase", "lowercase", "upper", "lower", "trim", "spaces", "space", "touppercase", "exact", "typed", "whitespace"], reply: "Good catch. Fixed: the code is trimmed and uppercased before matching now.", fixed: true },
      { id: "tests", path: "tests/promo.test.js", lines: [4, 7], severity: "minor", title: "One happy path test", keywords: ["test", "tests", "coverage", "uj15", "yu10", "expired", "unknown", "edge", "cases", "only one"], reply: "Fair. I added tests for a code that doesn't exist, for lowercase input, and for the UJ15 price.", fixed: true },
    ],
  },
  {
    number: 66, title: "Turn on promo codes for the UJ campaign", author: "swais", branch: "swais/promo-flag-on", opensDay: 7, mergedDay: 7, mergedAt: "Mon 08:55", approvedBy: "mentor",
    body: "UJ's email goes out at 9. Switching FLAGS.promoCodes on. Suhail signed off on Thursday.",
    changes: [{ path: "src/config.js", before: CONFIG_OFF, after: CONFIG_ON }],
  },
  {
    number: 70, title: "Apply once: stop duplicate applications", author: "swais", ticket: "BAL-188", branch: "swais/apply-once", opensDay: 8, draft: true,
    body: "Employers are getting duplicate applications from double clicks (Salma has the list). This wraps submitApplication so a second click while the first is still sending doesn't send again.\n\nTested: new test for a double click, all tests pass.\n\nTODO before merge: Qais says the API accepts an idempotency key, so a retry after a timeout doesn't create a second application either.\n\nI'm off sick tomorrow, sorry. Back Thursday.",
    changes: [
      { path: "src/apply/submit.js", before: SUBMIT_BEFORE, after: SUBMIT_70 },
      { path: "tests/submit.test.js", before: null, after: SUBMIT_TEST_70 },
    ],
    threads: [
      { path: "src/apply/submit.js", line: 20, author: "mentor", kind: "blocking", body: "If api.post rejects, this line never runs, and every later click says \"Already sending\" until the student reloads the page." },
      { path: "src/apply/submit.js", line: 17, author: "mentor", kind: "question", body: "A second click shows the student an error, even though their application is on its way. Could it get the same result as the first click instead?" },
    ],
  },
];

// Qais's follow up commit on #57 after review: trims codes and adds tests, but the money
// bug and the expiry date stay as they were.
export const PR57_FOLLOW_UP: Change[] = [
  { path: "src/billing/promo.js", before: PROMO_V1, after: PROMO_V2 },
  { path: "tests/promo.test.js", before: PROMO_TEST_V1, after: PROMO_TEST_V2 },
];

export const PR_BY_NUMBER = Object.fromEntries(AUTHORED_PRS.map(p => [p.number, p])) as Record<number, AuthoredPR>;

// Qais's fix for INC-7, shipped only if the intern's fix hasn't merged by the end of day 7.
// The store gives it the next free number.
const PROMO_V3 = PROMO_V2.replace("  return { price: price * (1 - promo.percent / 100), code: promo.code };", "  // The provider only takes whole fils, so round the discounted price to the nearest fils.\n  return { price: Math.round(price * (1 - promo.percent / 100)), code: promo.code };");
const PROMO_TEST_V3 = PROMO_TEST_V2.replace(/\}\);\n$/, "\n  it(\"charges a whole number of fils with UJ15\", () => {\n    expect(applyPromo(4990, \"UJ15\", today).price).toBe(4242);\n  });\n});\n");

export const INC7_HANDOFF: AuthoredPR = {
  number: 0, title: "Round promo discounts to whole fils", author: "swais", ticket: "INC-7", branch: "swais/inc-7-whole-fils", opensDay: 7, mergedDay: 7, mergedAt: "Mon 11:12", approvedBy: "mentor",
  body: "INC-7. UJ15 gave 4241.5 fils on the monthly plan and the payment provider refused it. This rounds the discounted price to whole fils in applyPromo, where the amount is calculated.\n\nTested: a regression test with UJ15 on 4990, and one checkout per partner code.",
  changes: [
    { path: "src/billing/promo.js", before: PROMO_V2, after: PROMO_V3 },
    { path: "tests/promo.test.js", before: PROMO_TEST_V2, after: PROMO_TEST_V3 },
  ],
};
