import type { PersonId } from "./people";

// Work that reaches the intern: bug reports in the reporter's own words, product briefs, an
// incident and a pull request to review. Facts that are not in the report sit with a person
// (requestables) and arrive as attachments when the intern asks with a reason. CI runs the
// hidden acceptance tests for the ticket plus every ticket already shipped.

export type TicketId = "BAL-140" | "BAL-141" | "BAL-152" | "PR-57" | "BAL-160" | "BAL-170" | "INC-7" | "BAL-181" | "BAL-188";

export type Attachment =
  | { kind: "table"; title: string; columns: string[]; rows: (string | number)[][]; note?: string }
  | { kind: "text"; title: string; body: string }
  | { kind: "log"; title: string; lines: string[] }
  | { kind: "phone"; title: string; time: string; card: { title: string; company: string; stipend: string; badge: string; warn?: boolean } };

export type Requestable = { id: string; ticket: TicketId; from: PersonId; title: string; keywords: string[]; reply: string; attachment: Attachment; delay: "minutes" | "nextDay" };

export type ReviewRule = { path: string; kind: "blocking" | "suggestion" | "question" | "nit"; comment: string; touched?: boolean; added?: string; missing?: string };

export type Ticket = {
  id: TicketId;
  title: string;
  kind: "bug" | "feature" | "incident" | "review";
  from: PersonId;
  day: number;
  priority: "Medium" | "High" | "Urgent";
  report: string[];
  acceptance?: string[];
  branch: string;
  hidden?: { path: string; code: string };
  teaching: string;
  hints: string[];
  rules: ReviewRule[];
};

const BAL_141_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { stipendLabel } from "../src/internships/format.js";

describe("BAL-141 stipends", () => {
  it("shows a monthly stipend in whole dinars", () => {
    expect(stipendLabel({ paid: true, stipend: 200000 })).toBe("JOD 200 a month");
  });
  it("keeps the fils when a stipend is not a whole dinar", () => {
    expect(stipendLabel({ paid: true, stipend: 87500 })).toBe("JOD 87.500 a month");
  });
  it("does not show an amount the employer did not share", () => {
    const label = stipendLabel({ paid: true, stipend: null });
    expect(label).toMatch(/paid/i);
    expect(label).not.toMatch(/JOD/);
  });
  it("still shows unpaid listings as unpaid", () => {
    expect(stipendLabel({ paid: false, stipend: null })).toBe("Unpaid");
  });
});
`;

const BAL_152_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { daysLeft, deadlineLabel, isOpen } from "../src/internships/deadline.js";

const at = iso => new Date(iso);

describe("BAL-152 deadlines", () => {
  it("is closed at 00:40 Amman time the night after the deadline", () => {
    expect(isOpen({ deadline: "2026-10-04" }, at("2026-10-05T00:40:00+03:00"))).toBe(false);
    expect(deadlineLabel({ deadline: "2026-10-04" }, at("2026-10-05T00:40:00+03:00"))).toBe("Closed");
  });
  it("counts days by the Amman calendar just after midnight", () => {
    expect(deadlineLabel({ deadline: "2026-10-08" }, at("2026-10-07T01:00:00+03:00"))).toBe("Closes tomorrow");
    expect(daysLeft("2026-10-08", at("2026-10-06T02:30:00+03:00"))).toBe(2);
  });
  it("stays open until the end of the deadline day in Amman", () => {
    expect(deadlineLabel({ deadline: "2026-10-08" }, at("2026-10-08T23:50:00+03:00"))).toBe("Closes today");
  });
  it("works across the end of a month", () => {
    expect(isOpen({ deadline: "2026-10-31" }, at("2026-11-01T00:20:00+03:00"))).toBe(false);
  });
});
`;

const BAL_160_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { search } from "../src/search/filters.js";
import { LISTINGS } from "../src/data/listings.js";

const ids = query => search(LISTINGS, { query }).map(listing => listing.id);

describe("BAL-160 Arabic search", () => {
  it("finds a listing by its Arabic title", () => {
    expect(ids("تصميم جرافيك")).toContain("wadi-design");
  });
  it("ignores the different ways of writing alef with hamza", () => {
    expect(ids("امن سيبراني")).toContain("qalaa-security");
    expect(ids("اداره اعمال")).toContain("aqaba-business");
  });
  it("treats taa marbuta and haa at the end of a word the same", () => {
    expect(ids("محاسبه")).toContain("zarqa-accounting");
  });
  it("treats alef maqsura and yaa the same", () => {
    expect(ids("تسويق رقمى")).toContain("souq-marketing");
    expect(ids("مستشفي")).toContain("rahma-hospital");
  });
  it("ignores tashkeel and tatweel", () => {
    expect(ids("تعلم الاله")).toContain("petra-ml");
    expect(ids("هَندسة")).toContain("jabal-civil");
    expect(ids("تـسويق")).toContain("souq-marketing");
  });
  it("searches Arabic company names and tags", () => {
    expect(ids("مختبر برمجيات")).toContain("rakwa-ux");
    expect(ids("برمجه")).toContain("mawj-software");
  });
  it("matches every word, in any order", () => {
    expect(ids("بيانات تحليل")).toContain("petra-data");
    expect(ids("تحليل  بيانات")).toContain("petra-data");
    expect(ids("تحليل طبخ")).toEqual([]);
  });
  it("keeps English search working", () => {
    expect(ids("data analyst")).toContain("petra-data");
    expect(ids("DATA")).toEqual(expect.arrayContaining(["petra-data", "zarqa-data-entry"]));
  });
});
`;

const BAL_170_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { toQuery, fromQuery } from "../src/search/query.js";

const all = { query: "برمجة ويب", city: "Irbid", field: "software", paid: true, remote: false };

describe("BAL-170 share links", () => {
  it("keeps every filter in the link", () => {
    expect(fromQuery(toQuery(all))).toMatchObject(all);
  });
  it("keeps search text with & + # and spaces", () => {
    const query = "R&D + design #1";
    expect(fromQuery(toQuery({ ...all, query })).query).toBe(query);
  });
  it("leaves empty filters out of the link", () => {
    const link = toQuery({ query: "", city: "", field: "", paid: false, remote: false });
    expect([...new URLSearchParams(link).keys()]).toEqual([]);
  });
  it("reads a hand edited link without breaking", () => {
    const back = fromQuery("?city=Paris&paid=maybe&utm_source=whatsapp&q=data");
    expect(back.city).toBe("");
    expect(back.paid).toBe(false);
    expect(back.query).toBe("data");
  });
  it("reads paid and remote from 1 or true", () => {
    const back = fromQuery("?paid=1&remote=true");
    expect(back.paid).toBe(true);
    expect(back.remote).toBe(true);
  });
  it("returns all five filters even from an empty link", () => {
    expect(fromQuery("")).toEqual({ query: "", city: "", field: "", paid: false, remote: false });
  });
});
`;

const INC_7_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { checkout } from "../src/billing/checkout.js";
import { applyPromo } from "../src/billing/promo.js";
import { createProvider } from "../src/lib/provider.js";
import { PLANS } from "../src/billing/plans.js";
import { PROMOS } from "../src/data/promos.js";

const when = new Date("2026-10-12T09:00:00+03:00");

describe("INC-7 Premium checkout", () => {
  it("charges a whole number of fils for every plan and partner code", () => {
    for (const plan of Object.values(PLANS)) {
      for (const promo of PROMOS) {
        const provider = createProvider();
        const result = checkout(provider, { planId: plan.id, student: "stu_1", code: promo.code, now: when });
        expect(result.ok).toBe(true);
        expect(Number.isInteger(provider.charges[0].amount)).toBe(true);
      }
    }
  });
  it("keeps the discount within one fils of the exact amount", () => {
    const price = applyPromo(4990, "UJ15", when).price;
    expect(Number.isInteger(price)).toBe(true);
    expect(Math.abs(price - 4241.5)).toBeLessThanOrEqual(0.5);
  });
  it("still charges the full price without a code", () => {
    const provider = createProvider();
    checkout(provider, { planId: "monthly", student: "stu_1", now: when });
    expect(provider.charges[0].amount).toBe(4990);
  });
});
`;

const BAL_181_TESTS = String.raw`import { describe, it, expect, vi } from "vitest";
import { createSearch } from "../src/search/client.js";

const later = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms));

describe("BAL-181 search on slow networks", () => {
  it("shows the newest search when an older one finishes last", async () => {
    const render = vi.fn();
    const search = createSearch(query => later(query === "برم" ? 120 : 20, [query]), render);
    await Promise.allSettled([search("برم"), search("برمجة")]);
    expect(render.mock.calls.at(-1)[1]).toBe("برمجة");
    expect(render.mock.calls.map(call => call[1])).not.toContain("برم");
  });
  it("handles three searches finishing in reverse order", async () => {
    const render = vi.fn();
    const delays = { d: 90, da: 60, dat: 10 };
    const search = createSearch(query => later(delays[query], [query]), render);
    await Promise.allSettled([search("d"), search("da"), search("dat")]);
    expect(render.mock.calls.map(call => call[1])).toEqual(["dat"]);
  });
  it("lets the caller see a failed search", async () => {
    const search = createSearch(() => Promise.reject(new Error("offline")), vi.fn());
    await expect(search("data")).rejects.toThrow("offline");
  });
});
`;

const BAL_188_TESTS = String.raw`import { describe, it, expect } from "vitest";
import { createApplier } from "../src/apply/submit.js";

function fakeApi({ failFirst = false } = {}) {
  const posts = [];
  const seen = new Map();
  return {
    posts,
    post(path, body, options = {}) {
      posts.push({ body, key: options.idempotencyKey });
      if (failFirst && posts.length === 1) return new Promise((_, reject) => setTimeout(() => reject(new Error("network timeout")), 30));
      const key = options.idempotencyKey;
      if (key && seen.has(key)) return Promise.resolve({ id: seen.get(key) });
      const id = "app_" + posts.length;
      if (key) seen.set(key, id);
      return new Promise(resolve => setTimeout(() => resolve({ id }), 40));
    },
  };
}

const form = listingId => ({ listingId, phone: "0791234567" });

describe("BAL-188 apply once", () => {
  it("sends one application for a double click and gives both clicks its id", async () => {
    const api = fakeApi();
    const apply = createApplier(api);
    const [a, b] = await Promise.all([apply(form("petra-data")), apply(form("petra-data"))]);
    expect(api.posts.length).toBe(1);
    expect(a.ok && b.ok).toBe(true);
    expect(a.id).toBe(b.id);
  });
  it("lets the student try again after a failed request", async () => {
    const api = fakeApi({ failFirst: true });
    const apply = createApplier(api);
    await apply(form("petra-data")).catch(() => null);
    const second = await apply(form("petra-data"));
    expect(second.ok).toBe(true);
  });
  it("sends two different listings at the same time", async () => {
    const api = fakeApi();
    const apply = createApplier(api);
    await Promise.all([apply(form("petra-data")), apply(form("rakwa-ux"))]);
    expect(api.posts.length).toBe(2);
  });
  it("reuses the idempotency key when retrying after a failure", async () => {
    const api = fakeApi({ failFirst: true });
    const apply = createApplier(api);
    await apply(form("petra-data")).catch(() => null);
    await apply(form("petra-data"));
    expect(api.posts[0].key).toBeTruthy();
    expect(api.posts[1].key).toBe(api.posts[0].key);
  });
});
`;

export const TICKETS: Ticket[] = [
  {
    id: "BAL-140", title: "Phone number rejected when typed in Arabic digits", kind: "bug", from: "nsour", day: 1, priority: "High", branch: "fix/arabic-digit-phones",
    report: [
      "A student from Yarmouk University wrote to support: \"I type my number and it says enter a Jordanian mobile number. It IS Jordanian.\" Their screenshot shows ٠٧٩١٢٣٤٥٦٧ in the phone field.",
      "Two more students reported the same this week. All three were using an Arabic keyboard on their phones.",
    ],
    teaching: "Your mentor fixed this one in the worked walkthrough (#61). Arabic digits are removed by the \\D regex, so the number becomes empty. Before writing anything clever he searched the code for Arabic, found toWesternDigits in src/lib/arabic.js (Qais's helper for the employer dashboard), ran the input through it first, and added a test that fails without the change.",
    hints: ["This one is already fixed; open #61 to see how your mentor did it."],
    rules: [],
  },
  {
    id: "BAL-141", title: "Stipends on listing cards look wrong", kind: "bug", from: "nsour", day: 1, priority: "High", branch: "fix/stipend-label",
    report: [
      "Two messages from students this morning.",
      "A student at PSUT: \"The app studio listing says JOD 0.200 a month for the frontend internship. Is that a typo? 200 fils??\"",
      "A student at UJ: \"The payments startup finance internship says JOD 0 a month. Is it unpaid? The description says it's paid.\"",
      "Employers have noticed too. It makes paid internships look unpaid. If an employer didn't share the amount, Suhail says the card should say \"Paid, amount not shared\" rather than a number.",
    ],
    teaching: "Good work: reproduces both complaints in the preview or with a test; reads money.js and the README to learn that stipend is already in fils and formatJod expects fils, so dividing by 1000 first converts twice; handles stipend null before formatting; adds tests for a paid amount and the null case; leaves money.js alone because billing shares it. Traps: editing formatJod, multiplying back, special casing one listing, fixing only one of the two complaints, a pull request description without how it was tested.",
    hints: [
      "Start by seeing it yourself: the preview's internship cards show stipends. Find the app studio and payments startup listings. What does each card say, and what does the listing data say?",
      "Search the code for stipendLabel and read it next to src/lib/money.js. What unit does formatJod expect, and what unit is listing.stipend in? The README has a line about this.",
      "Write the test first: a paid listing with stipend 200000 should read JOD 200 a month. Run it and watch it fail for the reason you expect.",
      "There are two complaints. Once the first test passes, what happens to a paid listing whose stipend is null?",
    ],
    rules: [
      { path: "src/lib/money.js", kind: "blocking", touched: true, comment: "formatJod is shared with billing, and the money tests describe how it should behave. The bug is in how format.js calls it. Can you fix the call instead and leave money.js as it is?" },
      { path: "src/internships/format.js", kind: "question", missing: "null", comment: "What does this show for a paid listing with stipend null, like the payments startup? The UJ student's complaint was about that one." },
    ],
  },
  {
    id: "BAL-152", title: "Students rejected as late although the app said \"Closes today\"", kind: "bug", from: "nsour", day: 2, priority: "Urgent", branch: "fix/amman-deadlines",
    report: [
      "Three students applied to the Junior QA tester role at the app studio (deadline Sunday 4 October) and were auto rejected as late. All three say the app showed \"Closes today\" when they applied.",
      "A student sent this: \"I applied at 12:40 at night and it literally said Closes today. Now it says I was late??\"",
      "The app studio says anything after Sunday is late, which is fair. Something is off on our side. Can you find out what, and fix it before more deadlines pass this week?",
    ],
    teaching: "Good work: reproduces with the preview clock set to just after midnight on 5 October; asks for the application times and how deadlines and server clocks work; finds that dayNumber() counts UTC days while deadlines are Amman dates, so between 00:00 and 03:00 Amman time the app is a day behind; notices that src/lib/time.js already has ammanDate() and daysBetween() and uses them; writes a test at 00:40 that fails first. Traps: adding three hours by hand (works today, breaks if Jordan ever changes its offset, and ignores config.TIMEZONE), changing the test times so they pass, fixing isOpen but not the labels.",
    hints: [
      "Reproduce it before reading code. The preview has a clock: set it to the night the student applied, 5 October at 00:40 Amman time, and look at the Junior QA tester card.",
      "What time is 00:40 in Amman in UTC? Now read dayNumber() in deadline.js. Which calendar is it counting days in?",
      "Search the codebase for Amman or TIMEZONE. Someone may have solved this problem already, somewhere else.",
      "Write the failing test at 00:40 on 5 October first. Then check the labels just after midnight on other days, not only isOpen().",
    ],
    rules: [
      { path: "src/internships/deadline.js", kind: "question", added: "(\\+\\s*3\\b|3\\s*\\*\\s*60|10800000|\\+03:00)", comment: "This hard codes Amman's offset. It's right today, but config.js already has TIMEZONE and src/lib/time.js has ammanDate(). Is there a reason not to use those?" },
    ],
  },
  {
    id: "PR-57", title: "Review Qais's promo codes (#57)", kind: "review", from: "swais", day: 3, priority: "High", branch: "",
    report: [
      "Hey, could you review my pull request #57? It adds university partner promo codes to Premium checkout, behind a flag. Your manager wants it merged this week so it's ready for the UJ campaign next Monday.",
      "Be honest, I'd rather hear it now than in production.",
    ],
    teaching: "A strong review finds the money bug: price * (1 - percent / 100) can produce half a fils (UJ15 on 4990 gives 4241.5), and the payment provider only accepts whole fils; flags that expires is compared as midnight UTC at the start of the last day, the same Amman date mistake as BAL-152; notices codes are matched exactly, so \" uj15\" fails; and asks for tests beyond the one PSUT20 case. Good reviews say what breaks and suggest a fix, mark what blocks the merge, and stay kind.",
    hints: [
      "Start with the description, then read the diff file by file. For each change ask: what input would break this?",
      "Money is in fils. Try the three codes in your head, or in a quick test: what does UJ15 do to a price of 4990?",
      "You fixed a date bug yesterday. Is there anything familiar in how this compares expiry dates?",
      "Mark the comment that must be fixed before merging as blocking, and approve or request changes at the end.",
    ],
    rules: [],
  },
  {
    id: "BAL-160", title: "Arabic searches return nothing", kind: "feature", from: "qubti", day: 4, priority: "High", branch: "feat/arabic-search",
    report: [
      "Problem: students who search in Arabic often get no results, even for internships we have. Qais's numbers say about 31 percent of Arabic searches last month returned nothing; for English it is 6 percent. Most of those students leave without applying.",
      "Example from support: someone searched \"اداره اعمال\" and got nothing, although we have \"متدرب إدارة أعمال\" at the logistics company.",
      "Not now: spelling mistakes, transliteration (knafeh for كنافة), synonyms.",
      "Please write a short design doc first, so your mentor can comment before you build. A flag is fine if you want one.",
    ],
    acceptance: [
      "Arabic searches find the listings a person would expect, whichever way they write common letters.",
      "Searching by company name works in Arabic too.",
      "English search keeps working exactly as today.",
    ],
    teaching: "Good work: asks Qais for the zero result searches before designing; discovers that search only looks at the English title and company, while listings also have titleAr, companyAr and tags; designs normalisation for alef with hamza or madda, taa marbuta, alef maqsura, tashkeel, tatweel and repeated spaces, reusing stripTashkeel from src/lib/arabic.js for the marks; matches every word in any order; keeps English behaviour; tests each rule with the real queries from the data; keeps out of scope items out. Traps: only adding titleAr without normalising, normalising one side of the comparison only, stripping all non Latin characters, building stemming or fuzzy search nobody asked for, one giant pull request.",
    hints: [
      "Before designing anything, ask Qais what students actually searched for. Real queries make the best test cases.",
      "Open src/data/listings.js and src/search/filters.js side by side. Which fields does a listing have, and which ones does search look at?",
      "Take one failing query from Qais's list and the title it should match. Write both down letter by letter. Which letters differ?",
      "Normalise both sides the same way: the query and the text you search in. src/lib/arabic.js already has stripTashkeel for the marks some keyboards add, and the handbook page on Arabic text lists the letters students type differently.",
      "Then think about words in a different order: split the query into words and check every one.",
    ],
    rules: [
      { path: "src/search/filters.js", kind: "blocking", missing: "titleAr", comment: "This still only searches the English title and company. Where would an Arabic title like متدرب إدارة أعمال be matched?" },
      { path: "src/search/normalize.js", kind: "question", missing: "064[Bb]|065[0-2]|[\\u064B-\\u0652]|[Tt]ashkeel|harakat|diacritic", comment: "Do queries with tashkeel, like هَندسة, still match? Suhail mentioned phones that add them from autocomplete." },
    ],
  },
  {
    id: "BAL-170", title: "Share a search as a link", kind: "feature", from: "qubti", day: 6, priority: "Medium", branch: "feat/share-links",
    report: [
      "Career centres at YU and HU want to send students one link on WhatsApp, for example \"paid software internships in Irbid\". They tried copying the address bar and students got different results.",
      "A former intern started share links before leaving, but they only keep the search text and the city.",
    ],
    acceptance: [
      "A link keeps every filter: search text, city, field, paid only, remote only.",
      "Arabic search text survives being pasted into WhatsApp.",
      "A link someone edited by hand, or an old link, still opens. Ignore anything we don't understand instead of showing nothing.",
    ],
    teaching: "Good work: reads the former intern's version and explains why it breaks (no encoding, two filters, empty values written into the link); asks how the app writes booleans; uses URLSearchParams both ways; leaves empty filters out; validates city and field against CITIES and FIELDS; treats anything else as unset; tests round trips with Arabic text and & + #. Traps: hand building strings with encodeURIComponent in some places only, trusting city values from the link, throwing on unknown parameters, changing the parameter names old links already use (q and city).",
    hints: [
      "Open the preview, pick a few filters and press Share. Then open the link. What survived?",
      "What happens to a search like R&D in the old toQuery? Write the link out by hand.",
      "Old links already use q and city. What should happen to a link from a career centre that was made last month?",
      "When reading a link, what are the only values a city can have? Where is that list kept?",
    ],
    rules: [
      { path: "src/search/query.js", kind: "suggestion", missing: "URLSearchParams\\(\\)|new URLSearchParams\\(\\s*\\)|\\.set\\(|\\.append\\(", comment: "Building the link by hand means every special character is your problem. URLSearchParams can write it for you as well as read it." },
      { path: "src/search/query.js", kind: "question", missing: "CITIES", comment: "What happens if someone opens ?city=Paris? Should we trust whatever city is in the link?" },
    ],
  },
  {
    id: "INC-7", title: "Premium checkout failing since this morning", kind: "incident", from: "swais", day: 7, priority: "Urgent", branch: "fix/promo-whole-fils",
    report: [
      "Pager: billing checkout errors are above the 2 percent threshold since 09:01, six minutes after deploy #66 (Turn on promo codes for the UJ campaign).",
      "Qais: Morning. Checkout errors are up since promo codes went live at 08:55. I'm on call but stuck with the payment provider until 11. Can you investigate and propose a fix? Don't switch the flag off without telling Suhail: UJ sent their email to students at 9.",
    ],
    teaching: "Good work: starts from what changed (deploy #66 turned on code that was dark until today), filters the logs to errors and sees that only UJ15 fails with half fils amounts (4241.5, 16991.5); traces it to price * (1 - percent / 100) in promo.js from #57; mitigates or fixes fast; rounds to whole fils with an explicit, tested rule and a regression test with UJ15; keeps notes with times. In the postmortem: blameless, with the review comment on #57 (if there was one) as a lesson about following up, not about Qais. Traps: rounding in formatJod (display only, the charge still fails), changing the provider fake so it accepts decimals, turning the flag off without telling Suhail, no regression test.",
    hints: [
      "Start with what changed. Open its Evidence tab: when did the errors start, and what was deployed just before?",
      "Filter the logs to ERROR. Which codes fail and which succeed? Look closely at the amounts in the failing lines.",
      "Can a payment be 4241.5 fils? Find where that number is calculated. Search for applyPromo.",
      "Write the failing test with UJ15 and a price of 4990 first. Then decide how to round, and say why in the pull request.",
    ],
    rules: [
      { path: "src/lib/money.js", kind: "blocking", touched: true, comment: "The display was never the problem: the provider rejects the amount we charge. Is formatJod the right place for this?" },
      { path: "src/lib/provider.js", kind: "blocking", touched: true, comment: "The real provider will still reject half a fils. Changing our fake makes the tests pass but production keeps failing." },
      { path: "src/billing/promo.js", kind: "question", missing: "Math\\.(round|floor|ceil|trunc)", comment: "How do we make sure the discounted price is a whole number of fils, and which way does it round?" },
    ],
  },
  {
    id: "BAL-181", title: "Search results jump back to an older search on slow connections", kind: "bug", from: "nsour", day: 8, priority: "High", branch: "fix/newest-search-wins",
    report: [
      "Testing on a throttled connection (Slow 3G). Steps: open Internships, switch the network to Slow 3G, type برمجة quickly, then wait.",
      "Expected: results for what's in the box. Actual: the list settles on results for an earlier, shorter search. The header even says \"Results for برم\". Happens about half the time. On office wifi I can't reproduce it.",
      "Salma has two complaints from students in Irbid on mobile data, so this is real.",
    ],
    teaching: "Good work: reproduces with Slow 3G; explains that requests finish in any order and every response calls render; chooses either a request counter (only the latest may render) or cancellation with AbortController (plus a check, since a loader may ignore the signal); keeps the signature of createSearch; lets errors reach the caller; tests with controlled delays instead of real timing. Traps: debouncing alone (reduces requests, does not stop a slow old one finishing last), adding delays, swallowing errors, rendering in order of sending.",
    hints: [
      "Reproduce it first: Slow 3G in the preview, then type fast. Watch the header that says which search the results are for.",
      "Read createSearch. If two requests are in flight, which one calls render last?",
      "How could a response know whether it is still the newest one when it arrives?",
      "Test it without real networks: a fake load that resolves after a delay you choose lets you make the old search finish last on purpose.",
    ],
    rules: [
      { path: "src/search/client.js", kind: "question", added: "setTimeout|debounce", comment: "A debounce or delay makes this rarer, but does it stop an old request that is already in flight from finishing last?" },
    ],
  },
  {
    id: "BAL-188", title: "Duplicate applications (take over #70)", kind: "bug", from: "nsour", day: 9, priority: "Urgent", branch: "swais/apply-once",
    report: [
      "The telecom provider received two copies of 9 applications this week, and the software lab 4. Employers think students are spamming them.",
      "Students say they clicked once. Some double click out of habit; some click again when nothing seems to happen on slow data.",
      "Qais has a pull request for this (#70), but he's off sick today.",
    ],
    teaching: "Good work: reads #70, your mentor's comments and the TODO in its description before changing anything; checks the branch out instead of starting again; fixes the stuck flag with try and finally or by tracking the promise; keeps state per listing rather than one module level flag; gives the second click the same result as the first; sends an idempotency key that is reused on retry, as Qais described; updates Qais's test and adds the failure case; writes in the pull request what changed from Qais's approach and why. Traps: starting a new branch and ignoring #70, a global lock, showing an error on the second click, a new key on every retry.",
    hints: [
      "Read #70 first: the description, your mentor's two comments and the TODO. What did Qais already decide?",
      "Check out the branch from the pull request page, then run the tests. What does the double click test prove, and what doesn't it check?",
      "Follow sending through a request that fails. When does it go back to false?",
      "Ask Qais how the API avoids duplicates when a request times out and the student tries again.",
    ],
    rules: [
      { path: "src/apply/submit.js", kind: "blocking", missing: "finally|\\.finally|catch", comment: "If api.post rejects, what resets the in flight state? Students on slow data would be stuck until they reload." },
      { path: "src/apply/submit.js", kind: "question", missing: "idempotencyKey", comment: "Qais said the API accepts an idempotency key. What happens when a request times out and the student clicks again?" },
    ],
  },
];

export const TICKET_BY_ID = Object.fromEntries(TICKETS.map(t => [t.id, t])) as Record<TicketId, Ticket>;

// Acceptance suites CI runs. A pull request runs the suite for its own ticket and every
// suite for tickets already merged, so later changes cannot quietly break earlier fixes.
export const HIDDEN_TESTS: Partial<Record<TicketId, { path: string; code: string }>> = {
  "BAL-141": { path: "ci/bal-141.test.js", code: BAL_141_TESTS },
  "BAL-152": { path: "ci/bal-152.test.js", code: BAL_152_TESTS },
  "BAL-160": { path: "ci/bal-160.test.js", code: BAL_160_TESTS },
  "BAL-170": { path: "ci/bal-170.test.js", code: BAL_170_TESTS },
  "INC-7": { path: "ci/inc-7.test.js", code: INC_7_TESTS },
  "BAL-181": { path: "ci/bal-181.test.js", code: BAL_181_TESTS },
  "BAL-188": { path: "ci/bal-188.test.js", code: BAL_188_TESTS },
};

export const REQUESTABLES: Requestable[] = [
  {
    id: "r141-record", ticket: "BAL-141", from: "nsour", delay: "minutes", title: "What the admin panel stores for both listings",
    keywords: ["record", "admin", "stored", "store", "database", "value", "data", "saved", "raw"],
    reply: "Here's what the admin panel has for both listings, copied as is.",
    attachment: { kind: "table", title: "Admin panel: listing records", columns: ["id", "paid", "stipend (as stored)", "employer note"], rows: [["nashmi-frontend", "true", 200000, "We pay 200 a month"], ["sanad-finance", "true", "null", "Paid, amount discussed at interview"]] },
  },
  {
    id: "r141-unit", ticket: "BAL-141", from: "swais", delay: "minutes", title: "How stipends are stored",
    keywords: ["unit", "fils", "dinar", "stored", "format", "schema", "column", "money", "store", "database"],
    reply: "Stipend is an integer, monthly, in fils. 1 JOD is 1000 fils, so 200000 is JOD 200. null means the employer pays but didn't share the amount. We never store dinars with decimals; it's in the README too.",
    attachment: { kind: "text", title: "listings.stipend", body: "type: integer or null\nunit: fils per month (1 JOD = 1000 fils)\nnull: paid, amount not shared by the employer\nwritten by: employer dashboard, which converts dinars to fils with toFils()" },
  },
  {
    id: "r141-shot", ticket: "BAL-141", from: "nsour", delay: "minutes", title: "The PSUT student's screenshot",
    keywords: ["screenshot", "screen", "see", "picture", "image", "card", "show", "looks"],
    reply: "This is what the PSUT student sent.",
    attachment: { kind: "phone", title: "Screenshot from the PSUT student", time: "09:12", card: { title: "Frontend developer intern", company: "App studio · Amman", stipend: "JOD 0.200 a month", badge: "17 days left", warn: true } },
  },
  {
    id: "r152-times", ticket: "BAL-152", from: "nsour", delay: "minutes", title: "The rejected applications, with times",
    keywords: ["time", "times", "when", "timestamp", "applications", "rejected", "list", "applied", "students"],
    reply: "Here are the three, with the times the app recorded. I converted them to Amman time.",
    attachment: { kind: "table", title: "Applications auto rejected as late", columns: ["student", "listing", "applied (Amman time)", "stored timestamp (UTC)", "status"], rows: [["Student 1", "Junior QA tester, App studio", "Mon 5 Oct, 00:40", "2026-10-04T21:40:12Z", "rejected: late"], ["Student 2", "Junior QA tester, App studio", "Mon 5 Oct, 01:15", "2026-10-04T22:15:47Z", "rejected: late"], ["Student 3", "Junior QA tester, App studio", "Mon 5 Oct, 02:05", "2026-10-04T23:05:03Z", "rejected: late"]] },
  },
  {
    id: "r152-shot", ticket: "BAL-152", from: "nsour", delay: "minutes", title: "The student's screenshot",
    keywords: ["screenshot", "screen", "see", "picture", "image", "show", "proof"],
    reply: "The student's screenshot. Look at the clock at the top.",
    attachment: { kind: "phone", title: "Screenshot from the student", time: "00:40", card: { title: "Junior QA tester", company: "App studio · Amman", stipend: "JOD 150 a month", badge: "Closes today" } },
  },
  {
    id: "r152-clock", ticket: "BAL-152", from: "swais", delay: "minutes", title: "How deadlines and server clocks work",
    keywords: ["timezone", "time zone", "utc", "server", "clock", "stored", "store", "format", "deadline", "how", "database"],
    reply: "Deadlines are a date string, the last day students can apply. It means the end of that day in Amman. Our servers and every stored timestamp are UTC. Jordan has been UTC+3 all year since 2022, no daylight saving.",
    attachment: { kind: "text", title: "Deadlines and clocks", body: "listings.deadline: \"YYYY-MM-DD\", last day to apply, end of day in Amman\nserver clock: UTC\nstored timestamps: UTC, ISO 8601\nAmman: UTC+3 all year since October 2022\nconfig: TIMEZONE = \"Asia/Amman\" in src/config.js" },
  },
  {
    id: "r160-queries", ticket: "BAL-160", from: "swais", delay: "minutes", title: "Zero result searches, last 30 days",
    keywords: ["searches", "zero", "log", "data", "queries", "query", "analytics", "numbers", "what students", "searched", "results"],
    reply: "Top searches with zero results over the last 30 days. Counts are searches, not students.",
    attachment: { kind: "table", title: "Searches that returned nothing, 4 Sep to 3 Oct", columns: ["search", "times", "language"], rows: [["برمجة", 41, "Arabic"], ["برمجه", 24, "Arabic"], ["امن سيبراني", 19, "Arabic"], ["اداره اعمال", 16, "Arabic"], ["تسويق رقمى", 12, "Arabic"], ["محاسبه", 11, "Arabic"], ["تعلم الاله", 9, "Arabic"], ["تصميم جرافيك", 7, "Arabic"], ["مستشفي", 6, "Arabic"], ["data analyst amman", 5, "English"], ["تحليل  بيانات", 4, "Arabic"], ["شبكات اربد", 3, "Arabic"]], note: "Arabic searches: 1,912, of which 593 returned nothing (31 percent). English: 2,404, of which 141 returned nothing (6 percent)." },
  },
  {
    id: "r160-fields", ticket: "BAL-160", from: "swais", delay: "minutes", title: "What a listing contains and what search looks at",
    keywords: ["fields", "field", "columns", "schema", "tags", "covers", "looks at", "index", "data", "contains"],
    reply: "Every listing has an English and an Arabic title and company name, plus tags that employers pick in either language. Search today only looks at the English title and company; it was built before we had Arabic titles.",
    attachment: { kind: "text", title: "Listing fields", body: "title, titleAr: job title in English and Arabic\ncompany, companyAr: employer name in English and Arabic\ncity, field: fixed lists (CITIES, FIELDS)\ntags: keywords chosen by the employer, Arabic or English\n\nsearch today: title + company (English only)" },
  },
  {
    id: "r160-typing", ticket: "BAL-160", from: "qubti", delay: "minutes", title: "How students type in Arabic",
    keywords: ["type", "typing", "students", "interviews", "how", "behaviour", "behavior", "users", "keyboard", "write"],
    reply: "From our interviews and support messages: students rarely type hamza, often type ه instead of ة at the end of a word and ي instead of ى, and some phones add tashkeel from autocomplete. People also type two spaces without noticing.",
    attachment: { kind: "text", title: "Notes from student interviews", body: "أ إ آ: usually typed as ا\nة at the end of a word: often typed as ه\nى at the end of a word: often typed as ي\ntashkeel (مُ هَ): added by some keyboards' autocomplete\nـ (tatweel): pasted from posters and social media\ndouble spaces: common\nmixed searches: \"data تحليل\" happens, but rarely" },
  },
  {
    id: "r170-link", ticket: "BAL-170", from: "qubti", delay: "minutes", title: "The links the career centres sent",
    keywords: ["link", "links", "example", "sent", "url", "career", "centre", "center", "whatsapp", "address"],
    reply: "Here are the two links YU sent, and what students saw when they opened them.",
    attachment: { kind: "table", title: "Links from YU career centre", columns: ["link they shared", "what they meant", "what students saw"], rows: [["/internships?q=برمجة&city=Irbid&field=software&paid=1", "paid software internships in Irbid", "every Irbid listing, paid or not"], ["/internships?q=R&D design&city=irbid", "R&D design roles in Irbid", "no results at all"]] },
  },
  {
    id: "r170-format", ticket: "BAL-170", from: "swais", delay: "minutes", title: "How the app writes flags in links",
    keywords: ["format", "flag", "boolean", "true", "convention", "params", "parameters", "url", "names"],
    reply: "Convention across the app: 1 for true (paid=1), leave anything empty out, and only accept cities and fields from CITIES and FIELDS. Keep q and city: old links use them.",
    attachment: { kind: "text", title: "Query string conventions", body: "booleans: paid=1, remote=1 (accept true as well when reading)\nempty values: leave the parameter out\ncity, field: must be in CITIES and FIELDS (src/data/listings.js)\nnames: q, city, field, paid, remote (q and city already in old links)\nunknown parameters (utm_source, fbclid): ignore" },
  },
  {
    id: "r7-export", ticket: "INC-7", from: "swais", delay: "minutes", title: "Payment provider export of refused charges",
    keywords: ["provider", "export", "payments", "refused", "failed", "charges", "dashboard", "declined", "errors"],
    reply: "Export from the provider's dashboard, 08:30 to 09:40. Refused charges only.",
    attachment: { kind: "table", title: "Refused charges, Mon 12 Oct", columns: ["time", "amount sent", "plan", "code", "reason"], rows: [["09:01:12", "4241.5", "monthly", "UJ15", "invalid_amount: must be a whole number of minor units"], ["09:01:40", "4241.5", "monthly", "UJ15", "invalid_amount"], ["09:02:55", "16991.5", "semester", "UJ15", "invalid_amount"], ["09:04:31", "4241.5", "monthly", "UJ15", "invalid_amount"], ["09:06:02", "4241.5", "monthly", "UJ15", "invalid_amount"], ["09:07:19", "16991.5", "semester", "UJ15", "invalid_amount"], ["09:09:48", "4241.5", "monthly", "UJ15", "invalid_amount"]], note: "Approved in the same window: 23 charges, codes PSUT20, YU10 and no code." },
  },
  {
    id: "r7-students", ticket: "INC-7", from: "nsour", delay: "minutes", title: "Students who could not pay",
    keywords: ["students", "affected", "how many", "complaints", "impact", "users", "messages", "who"],
    reply: "41 students have written in since 9:00. Every one of them mentions the UJ code. Some tried three or four times. I'm telling them we're on it.",
    attachment: { kind: "text", title: "Support inbox, 09:00 to 09:40", body: "41 messages, all from UJ students\nall mention UJ15\nnobody mentions PSUT20 or YU10\n\"It says payment failed but I have money on my card\" (19 messages)\n\"Is the code fake?\" (7 messages)" },
  },
  {
    id: "r7-email", ticket: "INC-7", from: "qubti", delay: "minutes", title: "The UJ campaign email",
    keywords: ["campaign", "email", "uj", "marketing", "announcement", "sent", "promo"],
    reply: "This went to UJ students at 9:00 this morning.",
    attachment: { kind: "text", title: "Email to UJ students, Mon 12 Oct 09:00", body: "Subject: Premium for UJ students, 15 percent off\n\nUse code UJ15 at checkout for 15 percent off Premium, monthly or for the whole semester. Valid until 31 October." },
  },
  {
    id: "r181-trace", ticket: "BAL-181", from: "nsour", delay: "minutes", title: "Salma's timings from a slow run",
    keywords: ["timings", "timing", "log", "network", "profile", "recording", "slow", "reproduce", "steps", "trace"],
    reply: "Here's one run, with the network panel open. Look at the order the responses come back in.",
    attachment: { kind: "log", title: "Slow 3G, typing برمجة", lines: ["10:02:01.100  load(\"ب\") sent", "10:02:01.260  load(\"بر\") sent", "10:02:01.410  load(\"برم\") sent", "10:02:01.590  load(\"برمج\") sent", "10:02:01.750  load(\"برمجة\") sent", "10:02:02.310  response \"بر\" (1050 ms), rendered", "10:02:02.950  response \"برمجة\" (1200 ms), rendered", "10:02:03.020  response \"برمج\" (1430 ms), rendered", "10:02:03.400  response \"برم\" (1990 ms), rendered   <- what the student sees", "10:02:03.610  response \"ب\" (2510 ms), rendered"] },
  },
  {
    id: "r181-abort", ticket: "BAL-181", from: "swais", delay: "minutes", title: "Can requests be cancelled?",
    keywords: ["cancel", "abort", "signal", "api", "server", "order", "newest", "abortcontroller"],
    reply: "load(query, { signal }) accepts an AbortSignal, and aborting makes the promise reject with an AbortError. But the server can't tell you which request is the newest; that has to be decided in the client.",
    attachment: { kind: "text", title: "load(query, options)", body: "options.signal: an AbortSignal; aborting rejects with an AbortError\nresponses: may arrive in any order\nthe server does not know which request is the newest" },
  },
  {
    id: "r188-key", ticket: "BAL-188", from: "swais", delay: "minutes", title: "Idempotency keys on the applications API",
    keywords: ["idempotency", "key", "api", "retry", "retries", "duplicate", "duplicates", "server", "timeout", "header"],
    reply: "POST /applications takes options.idempotencyKey. If we've already accepted that key, we return the same application id instead of creating another. Keys live for 24 hours. Use one key per student per listing attempt, and reuse it when retrying.",
    attachment: { kind: "text", title: "api.post(\"/applications\", body, options)", body: "options.idempotencyKey: string, one per application attempt\nsame key again: returns the existing application, creates nothing\nkeys expire after 24 hours\nwithout a key: every request creates an application" },
  },
  {
    id: "r188-list", ticket: "BAL-188", from: "nsour", delay: "minutes", title: "The duplicate applications this week",
    keywords: ["duplicates", "duplicate", "list", "which", "applications", "employers", "data", "copies"],
    reply: "Here's what employers flagged this week. Look at the gap between the copies.",
    attachment: { kind: "table", title: "Duplicate applications, 11 to 13 Oct", columns: ["employer", "listing", "copies", "seconds between copies"], rows: [["Telecom provider", "Customer support intern", 2, "0.3"], ["Telecom provider", "DevOps intern", 2, "0.2"], ["Telecom provider", "Network engineering intern", 2, "11.8"], ["Software lab", "UX design intern", 2, "0.4"], ["Software lab", "Mobile developer intern", 3, "0.3 and 9.6"], ["Data analytics firm", "Data analyst intern", 2, "14.1"]], note: "Gaps under a second look like double clicks. Gaps of 10 seconds or more look like retries on slow data after a timeout." },
  },
];
