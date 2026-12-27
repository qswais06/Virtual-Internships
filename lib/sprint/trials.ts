import "server-only";
import type { Design, Trial } from "./types";

// Things to try on a design. A trial that would give away one of the owner's secrets only shows up
// once somebody found that secret in the call. truth is what really happens; needs is the spare
// check for when no AI is there: every line has to be answered somewhere in the design.
export type TrialKey = { id: string; name: string; fact?: string; truth: string; needs: { say: string; test: RegExp }[]; path: RegExp[] };
export const TRIALS: TrialKey[] = [
  { id: "lastpair", name: "Two people want the last pair", truth: "One pair of size 42 is left. Two buyers tap Buy in the same second, on two different servers. It holds only if checking and taking the stock is one step in one shared place, such as a conditional update in the database. A cache of the stock number or a lock inside one server does not hold.", needs: [{ say: "Nothing says that checking and taking the stock is one step.", test: /one (database )?step|atomic|same step|condition|transaction|single step|in one (go|update)|where stock/i }], path: [/buyer/i, /site|web|app|server/i, /database|stock/i] },
  { id: "silence", name: "The payment reply gets lost", truth: "The payment company charges the card, and the reply never arrives. The code tries again. It holds only if every order carries its own key that stays the same on each try, or the shop asks the payment company before charging again.", needs: [{ say: "The second try looks like a new purchase.", test: /key|idempot|same (order|purchase)|once|order (id|number)/i }], path: [/buyer/i, /site|web|app/i, /payment|pay/i] },
  { id: "bots", name: "A bot with 400 accounts", truth: "One reseller sends 4,000 requests in a minute from 400 accounts and 4 addresses. It holds if requests are limited in front of the expensive work, by more than the account alone, or if there is a rule on pairs for each person, card or delivery address. Counting must be in one shared place when there are several servers. A limit that also locks out 200 students on one campus address is only a half answer, so say so.", needs: [{ say: "Nothing in front of the shop slows the bot down.", test: /limit|gate|bot|captcha|per (person|account|address|card)/i }], path: [/buyer/i, /limit|gate|balanc/i, /site|web|app/i] },
  { id: "rush", name: "Everybody opens the page at eight", truth: "Thousands of people open the same product page in the first minutes. It holds if the pages that are the same for everyone come from a cache, or are otherwise kept away from the one database. Adding servers alone does not hold, because they all share the one database.", needs: [{ say: "Every visitor still goes to the one database.", test: /cache|copy|cdn|static|replica|waiting room/i }], path: [/buyer/i, /site|web|app/i, /database/i] },
  { id: "till", name: "The shop sells a pair at the same time", fact: "shop_stock", truth: "While the launch is running, the shop in Amman sells 35 of the same pairs over the counter. Staff only correct the website's number at night. It holds if the till takes from the same stock number as the website, or if pairs are set aside for the shop before the launch.", needs: [{ say: "The website does not know what the shop sells.", test: /till|same stock|shop|set aside|hold back|reserve(d)? .*shop/i }], path: [/till|staff|shop/i, /site|web|app/i, /database|stock/i] },
  { id: "ten", name: "300 people pay in one second", fact: "payment_limit", truth: "The payment company accepts 10 requests a second and refuses the rest. 300 orders arrive in one second. It holds if payments wait in a queue and leave at 10 a second or slower. 300 orders then take 30 seconds, so buyers must see that their order is waiting.", needs: [{ say: "300 payments arrive at once, and 290 are refused.", test: /queue|line|10 (a|per) second|steady|slow(ly)? send/i }], path: [/buyer/i, /site|web|app/i, /queue/i, /payment|pay/i] },
  { id: "export", name: "Staff download all orders during the launch", fact: "export", truth: "In the middle of the launch an employee downloads every order to print labels, every few minutes. It reads the whole table on the one database and everything freezes. It holds if the export reads from a copy, loads only new orders, or waits until after the launch.", needs: [{ say: "The download still reads the whole main database.", test: /export|label|download|report|read only|replica|copy/i }], path: [/staff|till/i, /site|web|app/i, /database/i] },
  { id: "servers", name: "The hosting company adds two servers", fact: "more_servers", truth: "Two more servers are added during the launch. Each opens its own connections to the one database, which accepts a limited number. It gets worse unless the connections are limited in total, or the design takes reading work away from the database first.", needs: [{ say: "Each new server asks the one database for more.", test: /connection|pool|cache|replica|copy/i }], path: [/balanc|site|web|app/i, /database/i] },
];
export const words = (d: Design) => [d.summary, ...d.parts.map(p => p.name), ...d.links.map(l => l.label), ...d.flow, ...d.decisions.map(x => `${x.choice} ${x.why}`), ...d.edgeCases.filter(e => e.handling).map(x => `${x.what} ${x.handling}`)].join(". ");
// Without a model: follow the parts, and look for the one thing that would save it.
export function basicTrial(d: Design, k: TrialKey | undefined, what: string): Trial {
  const found = (k?.path ?? [/buyer/i, /site|web|app/i, /database/i]).map(r => d.parts.find(p => r.test(p.name))).filter((p, i, a) => p && a.indexOf(p) === i) as Design["parts"], parts = found.length ? found : d.parts.slice(0, 3), missing = k?.needs.find(n => !n.test.test(words(d)));
  const verdict = !k ? "unclear" as const : missing ? "breaks" as const : "holds" as const;
  return { id: k?.id ?? "own", name: k?.name ?? what, verdict, headline: !k ? "I cannot try your own idea without AI. Walk it through together." : missing ? missing.say : "Your design has an answer for this. Read it again and check that it really is enough.",
    steps: parts.map((p, i) => ({ part: p.id, text: i === 0 ? k?.name ?? what : i === parts.length - 1 ? (missing ? missing.say : "It is handled here.") : "It passes through." })), ask: missing ? "What would you change, and where?" : "What does this answer cost you?" };
}
// How each fact looks in the student's notebook when no model writes it.
export const JOTTED: Record<string, [string, string]> = {
  shop_stock: ["The shop", "The shop sells from the same boxes. About 35 pairs that night, fixed by hand at 10"],
  payment_limit: ["Payments", "Payment company only takes 10 payments a second. They refused many"],
  bots: ["The buyers", "One person got 40 pairs with many accounts, resold for double"],
  budget: ["Money", "Pays 60 dinars a month now. 150 at most, for everything"],
  double_paid: ["Payments", "23 people paid twice. The page was stuck, so they pressed again"],
  next_launch: ["What comes next", "Three weeks. 400 pairs. Maybe five times more people"],
  traffic: ["The buyers", "200 people on a normal day. 12,000 in the first five minutes"],
  export: ["The shop", "Staff download all orders every few minutes, and the site freezes"],
  priority: ["What matters most", "Better to show sold out than to cancel an order. 120 were cancelled"],
  more_servers: ["That night", "A second server was added in the middle, and it got worse"],
};
export const TOPICS = ["That night", "The buyers", "The shop", "Payments", "Money", "What matters most", "What comes next"];

// When somebody is alone in a team, a practice teammate brings another view. Always labelled as AI.
export const MATE = "Practice teammate (AI)";
export const MATE_DESIGN: Design = {
  summary: "More servers behind a load balancer, so the site stays fast. Everything people look at comes from a cache.",
  parts: [{ id: "buyers", name: "Buyers", kind: "people" }, { id: "lb", name: "Load balancer", kind: "guard" }, { id: "app", name: "Shop website, 3 servers", kind: "app" }, { id: "cache", name: "Cache", kind: "data" }, { id: "db", name: "Database", kind: "data" }, { id: "pay", name: "Payment company", kind: "outside" }],
  links: [{ from: "buyers", to: "lb", label: "visits" }, { from: "lb", to: "app", label: "shares them out" }, { from: "app", to: "cache", label: "photos, price, stock" }, { from: "app", to: "db", label: "orders" }, { from: "app", to: "pay", label: "charge" }],
  flow: ["Buyer opens the page from the cache", "Buyer taps Buy", "The website charges the card", "The website saves the order"],
  decisions: [{ choice: "Three servers", why: "Many people come at the same time." }, { choice: "Keep the stock number in the cache", why: "Reading it from the database every time is slow." }, { choice: "Hold a pair for ten minutes while someone pays", why: "Nobody should lose a pair while typing a card number." }],
  edgeCases: [{ what: "A buyer closes the page while paying", handling: "The pair goes back after ten minutes." }], openQuestions: ["Is three servers enough?"],
};
export const MATE_WHY = "I wanted it to stay fast. I am least sure about keeping the stock in the cache.";
export const MATE_SPARE = ["Hmm, I see it a bit differently. I kept the stock number in the cache so the page stays fast. What goes wrong with that?", "Okay, that makes sense. But what does the buyer see while that is happening?", "I can live with that. Can we test it, before we agree?", "Fine with me. What would the owner say about the cost?"];
