import type { CaseId, LabConfig } from "./types";

// What students see. Anything that would give an answer away lives in story.ts, on the server.

export const SHOP = "Rasif";
export const QUESTION_LIMIT = 18;

export type Case = {
  id: CaseId; tag: string; title: string; story: string; file: string;
  old: string; fresh: string; findCount: number;
  quiz: { ask: string; options: string[] };
  why: string; deeper: string;
};

export const CASES: Case[] = [
  {
    id: "slow", tag: "Case 1", title: "The orders page that takes nine seconds",
    story: "Staff at Rasif, a sneaker shop, open this page all day. In the first month it was instant. Now it takes nine seconds, and nobody has touched the code.",
    file: "staff/orders.js",
    old: `// GET /staff/orders
async function listOrders(req, res) {
  const orders = await db.query(
    "SELECT * FROM orders ORDER BY created_at DESC"
  );

  for (const order of orders) {
    order.customer = await db.queryOne(
      "SELECT * FROM customers WHERE id = $1", [order.customer_id]
    );
    order.items = await db.query(
      "SELECT * FROM order_items WHERE order_id = $1", [order.id]
    );
  }

  res.json(orders);
}`,
    fresh: `// GET /staff/orders?before=<time>
async function listOrders(req, res) {
  const before = req.query.before ?? new Date();
  const orders = await db.query(\`
    SELECT o.id, o.status, o.total, o.created_at, c.name AS customer
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.created_at < $1
    ORDER BY o.created_at DESC
    LIMIT 50\`, [before]);

  const ids = orders.map(o => o.id);
  const items = await db.query(
    "SELECT * FROM order_items WHERE order_id = ANY($1)", [ids]
  );
  attachItems(orders, items);

  res.json(orders);
}

// and in the database:
// CREATE INDEX ON orders (created_at DESC);
// CREATE INDEX ON order_items (order_id);`,
    findCount: 2,
    quiz: { ask: "The shop now has 5,000 orders. How many times does the old page ask the database for something, for one visit?", options: ["1", "3", "5,001", "10,001"] },
    why: "Here is what the team shipped. What did they change, and what problem was each change solving?",
    deeper: "The new page asks for orders before a certain time, not for page 2 or page 3. New orders arrive every minute on launch night. What would go wrong with page numbers?",
  },
  {
    id: "lastpair", tag: "Case 2", title: "One pair left, two happy buyers",
    story: "Size 42, one pair in stock. Two people tap Buy in the same second and both see Order confirmed. Every test passed.",
    file: "checkout/reserve.js",
    old: `// called when someone taps Buy
async function reserve(productId, size) {
  const row = await db.queryOne(
    "SELECT stock FROM sizes WHERE product_id = $1 AND size = $2",
    [productId, size]
  );

  if (row.stock > 0) {
    await db.query(
      "UPDATE sizes SET stock = $3 WHERE product_id = $1 AND size = $2",
      [productId, size, row.stock - 1]
    );
    return { ok: true };
  }

  return { ok: false, reason: "sold out" };
}`,
    fresh: `// called when someone taps Buy
async function reserve(productId, size) {
  const rows = await db.query(
    \`UPDATE sizes
     SET stock = stock - 1
     WHERE product_id = $1 AND size = $2 AND stock > 0
     RETURNING stock\`,
    [productId, size]
  );

  if (rows.length === 0) {
    return { ok: false, reason: "sold out" };
  }

  return { ok: true, left: rows[0].stock };
}`,
    findCount: 2,
    quiz: { ask: "Someone suggests running the old code on three servers so checkout is faster. What happens to overselling?", options: ["It stops, the load is spread out", "It stays exactly the same", "It gets more likely", "It only happens on one of the servers"] },
    why: "Compare the two versions. What is different about when the stock is checked, and why does that matter?",
    deeper: "Another developer wanted to keep the old code and add a lock inside the app, so only one checkout runs at a time. Why might the team have said no?",
  },
  {
    id: "twice", tag: "Case 3", title: "Charged twice for one pair",
    story: "A buyer sends a screenshot: one order, two charges of 95 JOD. The payment company says both requests came from Rasif.",
    file: "checkout/pay.js",
    old: `async function pay(order, card) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const charge = await payments.charge({
        amount: order.total,
        card,
      });
      await db.query("UPDATE orders SET status = 'paid' WHERE id = $1", [order.id]);
      return charge;
    } catch (err) {
      // network problem, just try again
      continue;
    }
  }
  throw new Error("Payment failed");
}`,
    fresh: `async function pay(order, card) {
  const key = \`order-\${order.id}\`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const charge = await payments.charge(
        { amount: order.total, card },
        { idempotencyKey: key }
      );
      await markPaid(order.id, charge.id);
      return charge;
    } catch (err) {
      if (!isTemporary(err)) throw err;
      await wait(200 * 2 ** attempt + Math.random() * 100);
    }
  }
  // we do not know if it went through: a job checks later
  throw new PaymentUnknown(order.id);
}`,
    findCount: 2,
    quiz: { ask: "A teammate moves the key inside the loop and makes it random for every attempt. What happens when a reply gets lost?", options: ["Nothing changes, a key is a key", "The buyer can be charged twice again", "The payment company refuses all attempts", "The order is cancelled"] },
    why: "What does the new version do that the old one did not, and how does it stop the second charge?",
    deeper: "The new code waits longer after each failure and adds a small random amount. Picture 500 buyers whose payments fail in the same second. Why does that wait matter?",
  },
];
// A reply is spoken in parts, so the first words are heard quickly.
export function spoken(text: string): string[] {
  const out: string[] = [];
  for (const s of text.replace(/\s+/g, " ").trim().match(/[^.!?]+(?:[.!?]+["')]*|$)\s*/g) ?? []) {
    if (out.length > 1 && out[out.length - 1].length + s.length < 240) out[out.length - 1] += s; else out.push(s);
  }
  return out.map(s => s.trim()).filter(Boolean);
}
export const caseById = (id: string) => CASES.find(c => c.id === id);

// The six chapters of Day 1. Students can do them, and everything inside them, in any order.
export const CHAPTERS = [
  { id: "road", name: "What happens when you tap Buy", short: "The road", steps: ["road.quiz", "road.why"] },
  { id: "slow", name: "Asking the database well", short: "The slow page", steps: ["slow.spot", "slow.quiz", "slow.try", "slow.why", "slow.code", "slow.deeper"] },
  { id: "lastpair", name: "Two buyers, one pair", short: "The last pair", steps: ["lastpair.spot", "lastpair.quiz", "lastpair.try", "lastpair.why", "lastpair.deeper"] },
  { id: "twice", name: "Paying exactly once", short: "Paid twice", steps: ["twice.spot", "twice.quiz", "twice.try", "twice.why", "twice.code", "twice.deeper"] },
  { id: "lab", name: "The gate", short: "The gate", steps: ["lab.tune", "lab.defend"] },
  { id: "line", name: "When everyone comes at once", short: "The rush", steps: ["line.try", "line.why", "line.code"] },
] as const;
export const DAY1_STEPS: readonly string[] = [...CHAPTERS.flatMap(c => c.steps as readonly string[]), "wrap"];
export const MORE_ASK: Record<string, string> = {
  "road.why": "A buyer taps Buy and watches a circle spin for nine seconds. Pick one of the waits in this file and tell the story of how it could cause that. How would you find out if you are right?",
  "line.why": "Rasif is quiet all month and then has five crazy minutes. A friend tells the owner: just rent ten servers. What do you ask before you say yes, and which tool would you try first?",
};
export const ROAD_QUIZ_ASK = { ask: "The server crashes right after the payment, before the answer goes back to the phone. What is true now?", options: ["Nothing happened, the buyer can try again", "The buyer has paid and does not know it", "The payment cancels itself", "The database undoes everything"] };

export const LAB = {
  title: "Set the gate yourself",
  story: "Next launch, 11,000 requests arrive in the first minute. Most of them are bots. Decide who gets through, and live with the result.",
  defend: "Defend your settings to me. Who did you decide to protect, who gets hurt by your choice, and what would you watch on launch night to know you were wrong?",
};

// ── Launch traffic for the rate limiter lab. One minute, four groups.
export const TRAFFIC = [
  { id: "home", name: "Buyers at home", real: true, accounts: 600, addresses: 600, each: 5 },
  { id: "campus", name: "Students on campus wifi", real: true, accounts: 200, addresses: 1, each: 5 },
  { id: "one", name: "Bot: one account, 50 addresses", real: false, accounts: 1, addresses: 50, each: 3000 },
  { id: "many", name: "Bot: 400 accounts, 4 addresses", real: false, accounts: 400, addresses: 4, each: 10 },
];
export const SERVERS = 3;
export function runLab(c: LabConfig) {
  const k = c.shared ? 1 : SERVERS; // counting per server lets each server hand out the full limit
  const groups = TRAFFIC.map(g => {
    const sent = g.accounts * g.each;
    let through = c.perAccount > 0 ? g.accounts * Math.min(g.each, c.perAccount * k) : sent;
    if (c.perAddress > 0) through = Math.min(through, g.addresses * c.perAddress * k);
    return { ...g, sent, through: Math.round(through) };
  });
  const pct = (real: boolean, f: (g: (typeof groups)[number]) => number) => {
    const set = groups.filter(g => g.real === real);
    return Math.round((100 * set.reduce((n, g) => n + f(g), 0)) / set.reduce((n, g) => n + g.sent, 0));
  };
  return { groups, buyersBlocked: pct(true, g => g.sent - g.through), botsThrough: pct(false, g => g.through) };
}
export const labGood = (r: { buyersBlocked: number; botsThrough: number }) => r.buyersBlocked <= 2 && r.botsThrough <= 30;

// ── Small pieces of code to write on Day 1. Same runner as Day 3, as many tries as you like.
export const DRILLS: Task[] = [
  { id: "slow.code", title: "Put the items back with their orders", story: "One trip brought the orders. A second trip brought all their items in one flat list. Now give every order its own items.",
    rules: ["Every order gets an items list, also when it is empty", "An item belongs to the order whose id equals its order_id", "Go through the items once, not once for each order"],
    starter: `function attachItems(orders, items) {

}`,
    tests: [
      { name: "gives each order its own items", body: `const o=[{id:1},{id:2}]; attachItems(o,[{order_id:2,n:"a"},{order_id:1,n:"b"},{order_id:2,n:"c"}]); eq(o.map(x=>x.items.map(i=>i.n).join("")),["b","ac"]);` },
      { name: "an order without items gets an empty list", body: `const o=[{id:1}]; attachItems(o,[]); eq(o[0].items,[]);` },
      { name: "stays fast with 20,000 orders", edge: true, body: `const o=[],t=[]; for(let i=0;i<20000;i++){o.push({id:i});t.push({order_id:i});} const a=Date.now(); attachItems(o,t); if(Date.now()-a>250) throw new Error("too slow: does it look through all items for every order?"); eq(o[19999].items.length,1);` },
    ] },
  { id: "twice.code", title: "Charge once, whatever happens", story: "charge() moves money every time it is called. store remembers things between calls. Make payOnce safe to repeat.",
    rules: ["store.get(key) gives what was saved, or undefined", "store.set(key, value) saves it", "The same order always gives back the same receipt"],
    starter: `function payOnce(store, order, charge) {
  return charge(order.total);
}`,
    tests: [
      { name: "charges the first time", body: `let n=0; const s=new Map(); eq(payOnce(s,{id:7,total:95},t=>{n++;return {paid:t}}),{paid:95}); eq(n,1);` },
      { name: "the second call does not charge again", body: `let n=0; const s=new Map(),c=t=>{n++;return {paid:t,n}}; payOnce(s,{id:7,total:95},c); eq(payOnce(s,{id:7,total:95},c),{paid:95,n:1}); eq(n,1);` },
      { name: "two different orders are two charges", body: `let n=0; const s=new Map(),c=()=>{n++;return n}; payOnce(s,{id:1,total:95},c); payOnce(s,{id:2,total:95},c); eq(n,2);` },
      { name: "a charge that failed can be tried again", edge: true, body: `let n=0; const s=new Map(),c=()=>{n++; if(n===1) throw new Error("down"); return "ok"}; try{payOnce(s,{id:1,total:95},c)}catch(e){} eq(payOnce(s,{id:1,total:95},c),"ok");` },
    ] },
  { id: "line.code", title: "Who leaves the line, and when", story: "Orders arrive together and leave at a steady speed. Tell every order in which second it is sent, starting from second 0.",
    rules: ["waiting is a list of order ids, first come first served", "At most perSecond orders leave in one second", "Give back an object from order id to second"],
    starter: `function plan(waiting, perSecond) {
  const when = {};

  return when;
}`,
    tests: [
      { name: "the first ones leave at second 0", body: `eq(plan(["a","b"],2),{a:0,b:0});` },
      { name: "the next ones wait a second", body: `eq(plan(["a","b","c","d","e"],2),{a:0,b:0,c:1,d:1,e:2});` },
      { name: "nobody waiting, nothing to send", edge: true, body: `eq(plan([],5),{});` },
      { name: "the same order in the line twice is sent once", edge: true, body: `eq(plan(["a","a","b"],1),{a:0,b:1});` },
    ] },
];

// ── Day 3
export type Task = { id: string; title: string; story: string; rules: string[]; starter: string; tests: { name: string; edge?: boolean; body: string }[] };
export const TASKS: Task[] = [
  {
    id: "limiter", title: "Build the gate",
    story: "On Day 1 you chose the limits. Now write the code that enforces them.",
    rules: ["At most limit requests per key in any stretch of windowMs milliseconds", "Each key is counted on its own", "allow returns true or false", "now is the time in milliseconds, so you never need a real clock"],
    starter: `function createLimiter({ limit, windowMs }) {
  // keep whatever you need here

  return {
    allow(key, now) {
      return true;
    },
  };
}`,
    tests: [
      { name: "lets requests through under the limit", body: `const l = createLimiter({limit:3,windowMs:1000}); eq([l.allow("a",0),l.allow("a",1),l.allow("a",2)],[true,true,true]);` },
      { name: "refuses the request over the limit", body: `const l = createLimiter({limit:2,windowMs:1000}); l.allow("a",0); l.allow("a",1); eq(l.allow("a",2),false);` },
      { name: "counts each key on its own", body: `const l = createLimiter({limit:1,windowMs:1000}); l.allow("a",0); eq(l.allow("b",1),true);` },
      { name: "opens again when the window has passed", body: `const l = createLimiter({limit:1,windowMs:1000}); l.allow("a",0); eq(l.allow("a",1500),true);` },
      { name: "holds when a burst crosses the edge of a window", edge: true, body: `const l = createLimiter({limit:3,windowMs:1000}); l.allow("a",900); l.allow("a",950); l.allow("a",990); eq(l.allow("a",1010),false);` },
      { name: "a refused request does not make the wait longer", edge: true, body: `const l = createLimiter({limit:1,windowMs:1000}); l.allow("a",0); l.allow("a",900); eq(l.allow("a",1001),true);` },
    ],
  },
  {
    id: "events", title: "Messages from the payment company",
    story: "The payment company calls this function whenever something happens to a payment. Their guide says: events can arrive more than once, and not always in order.",
    rules: ["state.orders[id] has status, total, paid and sku. state.stock[sku] is the number of pairs", "Every event has id, orderId, type and amount. Types are pending, paid and refunded", "If the amount paid does not match the total, set status to review and leave the stock alone", "You may keep extra information on state"],
    starter: `function handleEvent(state, event) {
  const order = state.orders[event.orderId];
  order.status = event.type;

  if (event.type === "paid") {
    order.paid += event.amount;
    state.stock[order.sku] -= 1;
  }
  if (event.type === "refunded") {
    order.paid -= event.amount;
    state.stock[order.sku] += 1;
  }
}`,
    tests: [
      { name: "marks an order paid and takes one pair", body: `const s=make(); handleEvent(s,ev("e1","paid")); eq([s.orders.o1.status,s.orders.o1.paid,s.stock.p42],["paid",95,4]);` },
      { name: "a refund puts the pair back", body: `const s=make(); handleEvent(s,ev("e1","paid")); handleEvent(s,ev("e2","refunded")); eq([s.orders.o1.status,s.orders.o1.paid,s.stock.p42],["refunded",0,5]);` },
      { name: "the same event twice counts once", edge: true, body: `const s=make(); handleEvent(s,ev("e1","paid")); handleEvent(s,ev("e1","paid")); eq([s.orders.o1.paid,s.stock.p42],[95,4]);` },
      { name: "a late pending does not undo a payment", edge: true, body: `const s=make(); handleEvent(s,ev("e2","paid")); handleEvent(s,ev("e1","pending")); eq(s.orders.o1.status,"paid");` },
      { name: "an unknown order does not crash", edge: true, body: `const s=make(); handleEvent(s,{id:"e9",orderId:"nope",type:"paid",amount:95}); eq(s.stock.p42,5);` },
      { name: "a wrong amount goes to review", edge: true, body: `const s=make(); handleEvent(s,{id:"e1",orderId:"o1",type:"paid",amount:9}); eq([s.orders.o1.status,s.stock.p42],["review",5]);` },
    ],
  },
];
export const TEST_HELPERS = `
function eq(a,b){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error("expected "+y+", got "+x);}
function make(){return{orders:{o1:{status:"new",total:95,paid:0,sku:"p42"}},stock:{p42:5}};}
function ev(id,type){return{id:id,orderId:"o1",type:type,amount:95};}
`;

// The incident. Panels are what the student can open; the cause is in story.ts.
export const INCIDENT = {
  title: "20:04. Launch night is going wrong",
  story: "The launch opened four minutes ago. Half the buyers see an error page. Orders are being lost while you read this.",
  lostPerSecond: 2,
  panels: [
    { id: "errors", name: "Errors", lines: ["20:00   0.2% of requests fail", "20:01   0.4%", "20:02   31%", "20:03   48%", "20:04   52%"] },
    { id: "servers", name: "Servers", lines: ["web 1   processor 34%   memory 41%", "web 2   processor 22%   memory 38%", "web 3   processor 19%   memory 37%"] },
    { id: "database", name: "Database", lines: ["processor 46%", "slowest query 12 ms", "connections in use 100 of 100", "each web server opens up to 40 connections"] },
    { id: "changes", name: "Recent changes", lines: ["19:20   payment library updated on web 1", "19:45   product photos made smaller", "20:01   web 2 and web 3 added by the hosting company, asked for by the owner"] },
    { id: "logs", name: "Logs", lines: ["20:02:11  web 3  error: sorry, too many clients already", "20:02:12  web 2  error: sorry, too many clients already", "20:02:12  web 1  order 8841 paid", "20:02:13  web 3  error: sorry, too many clients already", "20:02:15  web 1  payment slow, 1.9 s"] },
    { id: "payments", name: "Payments", lines: ["requests a second   7 of 10 allowed", "failed   1.1%", "usual   0.9%"] },
  ],
  actions: [
    { id: "more", name: "Add two more servers" },
    { id: "restart", name: "Restart the database" },
    { id: "lower", name: "Lower each server to 25 connections" },
    { id: "one", name: "Go back to one server" },
    { id: "pause", name: "Pause the launch page" },
    { id: "payments", name: "Undo the payment library update" },
  ],
};
export const DAY3_STEPS = ["limiter", "events", "incident", "message"] as const;
