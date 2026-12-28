import "server-only";
import { OWNER_OPENING } from "./course";
import type { CaseId } from "./types";

// Server only: answers, the client's one true story, and what good reasoning looks like.

export type Problem = { id: string; lines: [number, number]; name: string };
type Concept = { name: string; test: RegExp };
type Open = { concepts: Concept[]; push: string; explain: string };

export const CASE_KEY: Record<CaseId, { problems: Problem[]; quiz: number; quizWhy: string; why: Open; deeper: Open }> = {
  slow: {
    problems: [
      { id: "loop", lines: [7, 14], name: "Two database questions for every single order" },
      { id: "all", lines: [3, 5], name: "It loads every order ever made" },
    ],
    quiz: 3, quizWhy: "One question for the list, then two for each order: 1 + 2 × 5,000 = 10,001. It gets slower with every sale, even when the code never changes.",
    why: {
      concepts: [
        { name: "one query, not one per order", test: /loop|n ?\+ ?1|each order|every order|per order|join|one query|single query|fewer quer|less quer|round trip/i },
        { name: "only loads a small page of rows", test: /limit|50|pagina|page|not all|fewer rows|all (the )?orders/i },
        { name: "an index so the database does not read the whole table", test: /index/i },
      ],
      push: "You are on the right track. Look again at how many times the old code talks to the database, and at the last lines of the new file. What does each of those save?",
      explain: "Three things changed. The loop is gone, so 10,001 questions became 2. Only 50 orders load at a time. And the indexes let the database jump to the right rows and skip reading the whole table.",
    },
    deeper: {
      concepts: [
        { name: "rows shift between pages", test: /shift|move|push|duplicate|twice|again|repeat|skip|miss|same order/i },
        { name: "new orders arriving is the cause", test: /new order|arriv|insert|while|between/i },
        { name: "a time or id stays fixed", test: /fixed|stable|cursor|timestamp|time (does|stays|is)|anchor|same point/i },
      ],
      push: "Try it by hand. You are on page 1 with orders 100 to 51. Ten new orders arrive. What is on page 2 now?",
      explain: "Page numbers count from the newest order. When ten orders arrive, everything slides down, and page 2 repeats ten orders you already saw. A time does not move.",
    },
  },
  lastpair: {
    problems: [
      { id: "gap", lines: [3, 8], name: "A gap between checking the stock and taking it" },
      { id: "stale", lines: [9, 12], name: "It writes back a number it read earlier" },
    ],
    quiz: 2, quizWhy: "More servers means more buyers inside the gap at the same moment. The gap is between the app and the database, so extra servers never close it. Remember this one tomorrow.",
    why: {
      concepts: [
        { name: "check and change happen in one step", test: /one (step|query|statement|go)|same (time|step|query|statement)|atomic|single|together|at once/i },
        { name: "nobody can get in between", test: /between|gap|race|concurren|simultaneous|two (people|buyers|users)|same second|both/i },
        { name: "the database decides, from the current number", test: /database|db |stock > 0|stock - 1|current|latest|lock|row/i },
      ],
      push: "What happens in the old code if a second buyer reads the stock after the first buyer has read it, but before they have saved? Now find that moment in the new code.",
      explain: "The old code asks, thinks, then writes. The new code asks the database to check and take in a single step, so there is no moment for a second buyer to slip in.",
    },
    deeper: {
      concepts: [
        { name: "a lock in one app does not cover other servers", test: /server|instance|process|multiple|several|other machine|scale/i },
        { name: "everyone waits, also for other shoes", test: /slow|wait|queue|bottleneck|one at a time|block|performance/i },
        { name: "a crash can leave it locked", test: /crash|stuck|deadlock|never release|fail|die/i },
      ],
      push: "Think about where that lock lives. What if Rasif runs three servers? And what does a buyer of size 38 wait for?",
      explain: "A lock inside the app only exists on one server, so a second server ignores it. It also makes every buyer wait in line, even for different shoes. The database row is the one place everyone shares.",
    },
  },
  twice: {
    problems: [
      { id: "blind", lines: [10, 13], name: "It retries without knowing if the first try worked" },
      { id: "nokey", lines: [4, 7], name: "Nothing tells the payment company it is the same purchase" },
      { id: "dbfail", lines: [8, 8], name: "If saving fails after the charge, it charges again" },
    ],
    quiz: 1, quizWhy: "A new key means a new purchase. The key has to belong to the order, not to the attempt.",
    why: {
      concepts: [
        { name: "the key marks it as the same purchase", test: /key|idempot|same (purchase|payment|order|request)|unique|identif|recogni/i },
        { name: "a lost reply does not mean a failed charge", test: /reply|response|timeout|time out|lost|already (charged|went|paid)|network|did ?n.t (know|hear)/i },
        { name: "it only retries problems that can pass", test: /temporary|only retr|not all|declined|unknown|job|check later/i },
      ],
      push: "Suppose the charge went through but the reply got lost on the way back. What does our code believe? And what does the payment company see on the second try, in each version?",
      explain: "Silence is not failure. The first charge may have worked. With a key per order, the payment company sees the second try is the same purchase and returns the first charge.",
    },
    deeper: {
      concepts: [
        { name: "everyone retrying together makes a second spike", test: /same time|all (at|retry|together)|spike|again at once|flood|overload|wave|thunder|simultaneous/i },
        { name: "waiting gives the service time to recover", test: /recover|breath|time to|overwhelm|less load|slow down|rate limit|limit/i },
        { name: "randomness spreads them out", test: /random|spread|jitter|different time|scatter|stagger/i },
      ],
      push: "All 500 wait exactly 400 milliseconds. Then what happens?",
      explain: "Without the random part, all 500 come back in the same instant and knock it over again. Waiting longer gives it room to recover, and the randomness turns a wall into a stream.",
    },
  },
};
// The first and the last chapter have open questions too.
export const MORE_KEY: Record<string, Open> = {
  "road.why": {
    concepts: [
      { name: "names one wait and who is slow there", test: /reserve|createorder|pay|database|payment|await|line [0-9]/i },
      { name: "tells how it becomes nine seconds", test: /slow|wait|many|busy|queue|loop|again|retry|full|each|everyone/i },
      { name: "measures each stop to find out", test: /measure|log|time (each|it|how)|timer|print|trace|how long|record|start and end/i },
    ],
    push: "Okay, that could be it. But how would you prove it? You have three waits, and only one of them is guilty.",
    explain: "Any of the three could do it. You don't guess, you measure. Write down the time before and after each wait, for one real order, and the slow stop shows itself.",
  },
  "line.why": {
    concepts: [
      { name: "asks where the narrow door is", test: /bottleneck|narrow|where|database|which part|what is slow|connection/i },
      { name: "more servers share one database", test: /same database|one database|connection|kitchen|share/i },
      { name: "picks a calm tool and says why", test: /cache|queue|line/i },
      { name: "names the cost of the choice", test: /old|wait|cost|money|pay|budget|stale|tell (them|the buyer)/i },
    ],
    push: "Say they rent the ten servers. All ten talk to the same database. What does the database feel?",
    explain: "First ask what is slow. If it's the one database, ten servers make it worse. A cache takes the looking away from it, and a queue lets the buying happen at a speed it can take. Both have a price: old copies, and people who wait.",
  },
};
export const ROAD_QUIZ = { right: 1, why: "The money moved, and nobody told the buyer. The order exists and the phone shows an error. This is the silent ending, and you will meet it again." };
export const LAB_KEY: Open = {
  concepts: [
    { name: "names who is protected", test: /campus|student|real (buyer|customer|people)|buyers|home/i },
    { name: "names who is hurt or gets through", test: /hurt|block|lose|get through|still pass|cost|trade|bots? (still|can|with)/i },
    { name: "says what to watch", test: /watch|monitor|measure|track|metric|complain|refus|log|alert|look at/i },
    { name: "counts in one shared place", test: /shared|one place|all servers|three servers|per server|redis|central/i },
  ],
  push: "Every setting hurts someone. Who loses with yours, and what number would tell you on the night?",
  explain: "There is no perfect setting. An address limit punishes the campus, and account limits let a bot with 400 accounts through. Good engineers name the cost, and decide what to watch.",
};

export const OPENING = OWNER_OPENING;

export type Fact = { id: string; name: string; truth: string; when: string; test: RegExp; say: string };
export const FACTS: Fact[] = [
  { id: "shop_stock", name: "The physical shop sells from the same stock", truth: "The shop in Amman sells the same pairs. Staff change the website numbers by hand after closing, around 10 at night. On launch night the shop sold 35 pairs that the website did not know about.", when: "asked where stock is kept, whether pairs are sold anywhere else, or how the website knows the number", test: /stock|inventory|store|physical|in person|shop sell|sell (them )?(anywhere|elsewhere)|other (place|channel)|instagram/i, say: "Of course we also sell in the shop, from the same boxes! My staff fix the numbers on the website at night, after we close, around 10. I think the shop sold 35 pairs that evening." },
  { id: "payment_limit", name: "The payment company accepts 10 requests a second", truth: "The payment company sent an email saying the shop may send at most 10 payment requests a second, and that many were refused on launch night.", when: "asked about the payment company, payment errors, or limits from other companies", test: /payment (company|provider|gateway|error|fail)|who (handles|processes)|refus|gateway|provider|card/i, say: "The payment company sent me an email after. They say we can only send 10 payments in a second and they refused many. I did not understand it, is that important?" },
  { id: "bots", name: "Resellers used bots and many accounts", truth: "About 40 pairs went to one reseller using many accounts. They were on sale online the next morning for double the price. Loyal customers were angry.", when: "asked who bought, about unusual buyers, many orders from one person, or fairness", test: /bot|resell|who bought|same person|one person|many accounts|suspicious|fake|limit per|fair|loyal/i, say: "Ah, this made me so angry. The next morning I see 40 of my pairs online for double the price! One person, with many accounts. My loyal customers got nothing." },
  { id: "budget", name: "The budget is 150 JOD a month", truth: "The owner can pay at most 150 JOD a month for everything that keeps the site running.", when: "asked about budget, cost or what they pay now", test: /budget|cost|spend|afford|pay (for|now|each|per|a) |how much money|price range/i, say: "I pay 60 dinar a month now. I can go to 150 a month for everything, not more. Sneakers are not gold." },
  { id: "double_paid", name: "23 people were charged twice", truth: "Exactly 23 buyers were charged twice. They pressed the button again because the page was stuck. Refunds took a week and were done by hand.", when: "asked how many paid twice, what those buyers did, or how refunds worked", test: /twice|two times|double|refund|how many (people )?paid|press|click/i, say: "23 people. I counted, I did all the refunds by hand, one week! They told me the page was stuck so they pressed Pay again." },
  { id: "next_launch", name: "The next launch is in three weeks and much bigger", truth: "The next launch is in three weeks, 400 pairs, with a famous football player posting about it. The owner expects at least five times more people.", when: "asked about the next launch, deadline, size or marketing", test: /next (launch|one|drop|time)|when|deadline|how (big|many pairs)|market|advert|influenc|expect/i, say: "In three weeks! 400 pairs, and a famous football player will post about it. I think five times more people. That is why I am scared." },
  { id: "traffic", name: "Quiet all month, then 12,000 people in five minutes", truth: "A normal day has about 200 visitors. At the launch 12,000 people came in the first five minutes, then it was quiet again after half an hour.", when: "asked how many visitors, normal days or when the site is busy", test: /visitor|traffic|how many (people|users|customers)|normal day|busy|peak|usually|at (the )?same time/i, say: "On a normal day maybe 200 people. That night 12,000 came in the first five minutes! After half an hour, quiet again." },
  { id: "export", name: "Staff export all orders during the launch", truth: "An employee presses Download all orders every few minutes on launch night to print labels. The site freezes each time.", when: "asked what staff do during the launch, about freezing moments, or what else uses the system", test: /staff|employee|team (do|does)|during the launch|freeze|froze|report|download|print|label|spreadsheet|excel|what happen/i, say: "My employee was downloading all the orders to print labels, every few minutes. Now that you ask, he always says the website freezes when he presses it." },
  { id: "priority", name: "Would rather lose a sale than sell a pair that does not exist", truth: "If they must choose, the owner prefers a buyer sees sold out over cancelling a confirmed order. Cancelling 120 orders hurt the shop's name.", when: "asked what matters most, or to choose between slow and wrong", test: /matter|important|priorit|prefer|rather|worst|choose|cancel|trust/i, say: "The worst was cancelling 120 orders. People trusted me. I prefer someone sees sold out, even by mistake, than I promise shoes I do not have." },
  { id: "more_servers", name: "Adding servers was tried, and it got worse", truth: "The hosting company added a second server in the middle of the launch. The site got worse, not better. There is one database.", when: "asked about hosting, servers, or what was already tried", test: /server|host|tried|before|already|database|cloud|technical/i, say: "The hosting people added a second server in the middle of it. They said it would help. It became worse! They could not explain it to me." },
  { id: "loyal", name: "About 60 loyal customers", truth: "The owner knows about 60 loyal customers who have bought there since the first day. Most of them got nothing. The owner would like to keep a few pairs of every size for them.", when: "asked about regular or loyal customers, or whether some people should have a better chance", test: /loyal|regular|better chance|same chance|first (customers|day)|special|favou?rite|vip/i, say: "I have maybe 60 people who buy from me since the first day. I know them by name! I would love to keep a few pairs for them." },
  { id: "declined", name: "The site tried refused cards again", truth: "One customer's bank blocked the card, because the site tried it three times in a row after the bank had already said no.", when: "asked about trouble with a card or a bank, or what happens when a card is refused", test: /bank|declin|blocked|refused card|card.*(refus|problem|trouble|work)/i, say: "One customer called me, very angry. His bank blocked his card! They said my website tried it three times, and they had said no the first time." },
  { id: "refresh", name: "People pressed refresh all the time", truth: "People who saw an error pressed refresh again and again, because the page never said when to try again.", when: "asked what people did when they saw an error or were told to wait", test: /refresh|reload|error|try again|come back|wait(ing)?\b|told (them|people)/i, say: "What would you do? They pressed refresh, refresh, refresh. The page only said error. It never said when to come back." },
  { id: "countdown", name: "A countdown made everybody arrive in the same second", truth: "There was a countdown on the page. At eight o'clock exactly every open page asked for the number of pairs in the same second.", when: "asked what was on the page before the launch opened, or about the first second", test: /countdown|before (it )?(opened|eight|8)|just before|first second|eight o|sharp|open(ed|ing) (exactly|moment)/i, say: "We had a countdown, very beautiful! Three, two, one, and at eight o'clock every page asked for the shoes by itself. All of them, in the same second." },
];

export const INCIDENT_KEY: Record<string, { good: number; result: string; stops: boolean }> = {
  more: { good: 0, stops: false, result: "Errors jump to 71%. The new servers ask for connections the database does not have." },
  restart: { good: 0, stops: false, result: "Every order in progress is dropped. Thirty seconds later the connections are full again." },
  lower: { good: 3, stops: true, result: "3 servers × 25 = 75 connections. Errors fall to 0.3% within a minute, and all three servers keep working." },
  one: { good: 2, stops: true, result: "40 connections. Errors stop. Pages are slow, but orders go through." },
  pause: { good: 1, stops: true, result: "No more broken orders, and no new ones either. The owner is calling." },
  payments: { good: 0, stops: false, result: "Nothing changes. Payments were working normally." },
};
export const INCIDENT_CAUSE = "The two servers added at 20:01 each open up to 40 database connections. 3 × 40 = 120, but the database accepts 100, so requests are refused. More servers made it worse.";
export const DIAGNOSIS: Concept[] = [
  { name: "database connections are full", test: /connection|too many clients|100 of 100|pool/i },
  { name: "the new servers caused it", test: /new server|web 2|web 3|added|three servers|3 servers|20:01|more servers|two servers/i },
  { name: "does the sum", test: /120|3 ?(x|\*|×) ?40|40 (each|per)/i },
];
export const PLAIN: Concept[] = [
  { name: "says what happened", test: /site|website|page|orders|buyers|customers/i },
  { name: "says what was done and that it is stable", test: /fixed|now|working|stopped|back|again|solved/i },
  { name: "says what comes next or who is affected", test: /next|tomorrow|will|contact|refund|check|before the/i },
];
export const JARGON = /connection pool|postgres|latency|cpu|instance|throughput|query|idempot|socket|max_conn/i;
