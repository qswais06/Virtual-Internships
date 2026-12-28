import type { CaseId, LabConfig } from "./types";

// What students see. Anything that would give an answer away lives in story.ts, on the server.

export const SHOP = "Rasif";
export const QUESTION_LIMIT = 18; // only when they type to the owner without the live call
export const CALL_SECONDS = 12 * 60; // talking time with the owner. Pausing stops the clock.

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
export const caseById = (id: string) => CASES.find(c => c.id === id);

// The six chapters of Day 1. Students can do them, and everything inside them, in any order.
export const CHAPTERS = [
  { id: "road", name: "What happens when you tap Buy", short: "The road", goal: "By the end you can follow one order from the phone to the database and back, say where it can get stuck, and measure it.", steps: ["road.quiz", "road.why", "road.code"] },
  { id: "slow", name: "Asking the database well", short: "The slow page", goal: "By the end you can see why a page gets slower every month, and write one that stays fast.", steps: ["slow.spot", "slow.quiz", "slow.try", "slow.why", "slow.code", "slow.deeper"] },
  { id: "lastpair", name: "Two buyers, one pair", short: "The last pair", goal: "By the end you can spot the moment where two buyers get the same pair, and write the code that closes it.", steps: ["lastpair.spot", "lastpair.quiz", "lastpair.try", "lastpair.why", "lastpair.code", "lastpair.deeper"] },
  { id: "twice", name: "Paying exactly once", short: "Paid twice", goal: "By the end you can write a payment that tries again and never charges anybody twice.", steps: ["twice.spot", "twice.quiz", "twice.try", "twice.why", "twice.code", "twice.deeper"] },
  { id: "lab", name: "The gate", short: "The gate", goal: "By the end you can decide who gets in and how often, say who pays the price for that choice, and write a simple gate.", steps: ["lab.tune", "lab.defend", "lab.code"] },
  { id: "line", name: "When everyone comes at once", short: "The rush", goal: "By the end you can keep a small shop calm while everybody arrives at once, with a copy and a line that you wrote yourself.", steps: ["line.try", "line.why", "line.cache", "line.code"] },
] as const;
export const DAY1_STEPS: readonly string[] = [...CHAPTERS.flatMap(c => c.steps as readonly string[]), "wrap"];
export const MORE_ASK: Record<string, string> = {
  "road.why": "This is the code that runs when somebody taps Buy. One buyer watched a circle spin for nine seconds. Pick one line that says await and tell the story of how it could cause that. How would you find out if you are right?",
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

// ── Small pieces of code to write on Day 1, in small steps with the mentor (the steps are in coding.ts).
// A test with step checks that one step, and holds when the later steps are not written yet. The tests
// without step come at the end and have no mercy. A beginner reads what must() says, so it tells in
// plain words what happened. yes: one sentence when the step works.
export const DRILLS: Task[] = [
  { id: "road.code", title: "Find the slow stop", story: "An order took nine seconds, and there are three suspects. Do not guess. Let every stop do its work, look at the clock before and after, and say which one was the slowest.",
    rules: ["steps is a list. Every step in it has a name, and run() does the work", "run() takes time, so wait for it with await", "now() gives the time in milliseconds", "Give back the name of the slowest one"],
    starter: `// steps: a list of { name, run }. now() gives the time in milliseconds.
// Give back the name of the slowest step.
async function slowest(steps, now) {

}`,
    tests: [
      { name: "Every stop does its work, one after another", step: 0, yes: "They run one by one, the way a real order travels.", body: `const seen=[], step=name=>({name,run:async()=>{seen.push(name+" starts"); await aMoment(); seen.push(name+" is done");}}); let t=0; await slowest([step("reserve"),step("createOrder"),step("pay")],()=>++t); must(seen.length>0,"No stop has done anything yet. Go through the list, and call run() for every step."); const early=seen.length<6; await aMoment(); await aMoment(); const ran=seen.filter(x=>/starts$/.test(x)).length; must(ran===3,"There are 3 stops, and "+ran+" of them did something."); must(!early&&seen[1]==="reserve is done"&&seen[3]==="createOrder is done","Your code did not wait. "+(seen[1]==="reserve is done"?"It":"createOrder started, and reserve was not done yet. It")+" needs await in front of run().");` },
      { name: "Looks at the clock before and after every stop", step: 1, yes: "Now you measure, and you do not have to guess.", body: `const log=[], step=name=>({name,run:async()=>{log.push("go"); await aMoment(); log.push("done");}}); let t=0; await slowest([step("reserve"),step("createOrder"),step("pay")],()=>{log.push("look"); return ++t;}); const all=log.join(" "); must(log.includes("look"),"Nobody has looked at the clock yet. now() gives you the time."); must(!/(^|done )go/.test(all),"A stop started, and nobody looked at the clock just before that."); must(!/done( go|$)/.test(all),"A stop was done, and nobody looked at the clock after that.");` },
      { name: "Gives back the name of the slowest", step: 2, yes: "One name, and it comes from a clock. That is where you look first.", body: `let t=0; const step=(name,ms)=>({name,run:async()=>{await null; t+=ms;}}), r=await slowest([step("reserve",40),step("createOrder",900),step("pay",300)],()=>t); must(r!==undefined,"Your function gave back nothing. Is there a return after the loop?"); must(r==="createOrder","This time createOrder was the slowest, with 900 milliseconds. You gave back "+inWords(r)+".");` },
      { name: "Finds it wherever it stands, also when it is close", edge: true, body: `for(const [times,want] of [[[500,20,30],"stop 1"],[[20,30,500],"stop 3"],[[99,100,99],"stop 2"],[[5,9,7,3,12,11,2,8],"stop 5"]]){ let t=1800000000000; const r=await slowest(times.map((ms,i)=>({name:"stop "+(i+1),run:async()=>{await null; t+=ms;}})),()=>t); must(r===want,"The stops took "+times.join(", ")+" milliseconds. The slowest is "+want+", and you gave back "+inWords(r)+"."); }` },
    ] },
  { id: "slow.code", title: "The slow page", story: "Staff want to see the newest orders, each one with its items. The old page went back to the database for every order. Yours needs two questions, however many orders there are.",
    rules: ["The table orders has the columns id, created_at and total", "The table order_items has the columns order_id and name", "created_at is a time in milliseconds. A bigger number is newer", "Give back a list: the 50 newest orders before that time, newest first, and each one has a list called items"],
    starter: `// The table orders has the columns id, created_at and total.
// The table order_items has the columns order_id and name.
async function listOrders(db, before) {

}`,
    tests: [
      { name: "The orders before that time, newest first", step: 0, yes: "The list is there, and the database did the sorting.", body: `const db=createDb({orders:[{id:1,created_at:100,total:95},{id:2,created_at:300,total:95},{id:3,created_at:200,total:95},{id:4,created_at:400,total:95}],order_items:[]}), list=await listOrders(db,400); must(Array.isArray(list),"Your function gave back "+inWords(list)+". It should give back the list of orders."); const ids=list.map(o=>o.id).join(", "); must(!list.some(o=>o.id===4),"Order 4 was made at exactly that time, and not before it. It should not be in the list."); must(ids==="2, 3, 1","The newest order is number 2, then 3, then 1. You gave back "+(ids||"an empty list")+".");` },
      { name: "Only fifty orders make the trip", step: 1, yes: "The shop can grow now, and the page stays the same.", body: `const db=createDb({orders:Array.from({length:120},(_,i)=>({id:i+1,created_at:i+1,total:95})),order_items:[]}), list=await listOrders(db,1000); must(Array.isArray(list),"Your function gave back "+inWords(list)+". It should give back the list of orders."); must(db.biggest<=50,"The screen has room for 50 orders, and the database sent "+db.biggest+". Let the database stop at 50."); must(list.length===50&&list[0].id===120,"There are 120 orders. The list should have the 50 newest, and it has "+list.length+", starting with order "+(list[0]&&list[0].id)+".");` },
      { name: "One more question brings all the items", step: 2, yes: "Two trips. It would be two trips for five thousand orders too.", body: `const db=createDb({orders:[{id:1,created_at:1,total:95},{id:2,created_at:2,total:95},{id:3,created_at:3,total:190}],order_items:[{order_id:1,name:"size 42"},{order_id:3,name:"size 40"},{order_id:9,name:"size 41"},{order_id:3,name:"size 43"}]}), ask=db.query; let came=0; db.query=async function(q){const r=await ask.apply(db,arguments); if(/order_items/i.test(q)) came+=r.length; return r;}; await listOrders(db,1000); await aMoment(); must(db.asked>1,"The database was asked for the orders. Nobody asked for the items yet."); must(db.asked===2,"There are 3 orders, and your code asked the database "+db.asked+" times. Two is enough: once for the orders, and once for all the items."); must(came===3,"These 3 orders have 3 items together. The second question brought "+came+"."+(came?"":" Did the whole list of ids go in as one value, with its own brackets?"));` },
      { name: "Every order has its own items", step: 3, yes: "That is the whole page.", body: `const db=createDb({orders:[{id:1,created_at:1,total:95},{id:2,created_at:2,total:95},{id:3,created_at:3,total:190}],order_items:[{order_id:1,name:"size 42"},{order_id:3,name:"size 40"},{order_id:3,name:"size 43"}]}), list=await listOrders(db,1000), of={}; must(Array.isArray(list)&&list.length===3,"The list of orders got lost. Your function gave back "+inWords(list)+"."); list.forEach(o=>{of[o.id]=o.items;}); must(Array.isArray(of[1])&&Array.isArray(of[3]),"Order 1 should have a list called items. What it has there now is "+inWords(of[1])+"."); must(Array.isArray(of[2])&&of[2].length===0,"Order 2 has no items. It still needs a list, an empty one, and it has "+inWords(of[2])+"."); must(of[1].length===1&&of[3].length===2,"Order 1 has 1 item and order 3 has 2. You gave them "+of[1].length+" and "+of[3].length+"."); must(of[1][0].name==="size 42","Order 1 got an item of somebody else: "+inWords(of[1][0])+".");` },
      { name: "Five thousand orders, and still two questions", edge: true, body: `const orders=[],order_items=[]; for(let i=1;i<=5000;i++){orders.push({id:i,created_at:i,total:95});order_items.push({order_id:i,name:"a"+i},{order_id:i,name:"b"+i});} const db=createDb({orders,order_items}), list=await listOrders(db,4001); must(db.asked===2,"The shop has 5,000 orders, and your page asked the database "+db.asked+" times. It should be 2."); must(list.length===50&&list[0].id===4000&&list[49].id===3951,"The page should start with order 4000 and end with order 3951. Yours has "+list.length+" orders, from "+(list[0]&&list[0].id)+" to "+(list.at(-1)&&list.at(-1).id)+"."); must(list.every(o=>o.items&&o.items.length===2&&o.items.every(i=>i.order_id===o.id)),"Every order has 2 items here, and some orders got something else.");` },
    ] },
  { id: "lastpair.code", title: "The last pair", story: "Somebody taps Buy. Take one pair of their size out of the stock, and tell them if they got it. Two people can ask in the same moment.",
    rules: ["The table is called sizes, with the columns size and stock", "Give back true when the buyer gets a pair, and false when it is sold out", "The stock never goes below zero"],
    starter: `// The table sizes has two columns: size and stock.
// Give back true when the buyer gets a pair, false when it is sold out.
async function reserve(db, size) {

}`,
    tests: [
      { name: "One pair less in the stock", step: 0, yes: "One pair less, and your code never had to know the number.", body: `const db=createDb({sizes:[{size:42,stock:5},{size:43,stock:3}]},aMoment); await reserve(db,43); const [a,b]=db.tables.sizes; must(db.asked>0,"Nobody has asked the database anything yet. Write a db.query inside the function."); if(b.stock===3){await aMoment(); await aMoment(); await aMoment(); must(b.stock===3,"The database did it, but your function was finished before that. Put await in front of db.query, so it waits for the answer.");} must(a.stock===5,"The buyer wanted size 43, and size 42 changed too. The question has to use the size that comes in."); must(b.stock===2,"There were 3 pairs of size 43. Now the database says "+b.stock+". It should say 2.");` },
      { name: "An empty box stays empty", step: 1, yes: "Nobody can take a pair that is not there. The check and the change are one step now.", body: `const db=createDb({sizes:[{size:42,stock:0}]}); await reserve(db,42); await aMoment(); const n=db.tables.sizes[0].stock; must(n===0,"There were 0 pairs in the box, and now the database says "+n+". That pair does not exist, so nothing should change.");` },
      { name: "The database says what it changed", step: 2, yes: "Now the database tells you what it did. You only have to read it.", body: `const db=createDb({sizes:[{size:42,stock:3}]}), ask=db.query; let got=[]; db.query=async function(){const r=await ask.apply(db,arguments); got=got.concat(r); return r;}; await reserve(db,42); await aMoment(); must(got.length>0,"A pair was taken, and the database sent back an empty list. One word at the end of the question makes it tell you what it changed.");` },
      { name: "Yes when they get a pair, no when it is sold out", step: 3, yes: "The buyer gets a clear answer, and it is true.", body: `const db=createDb({sizes:[{size:42,stock:1}]}), a=await reserve(db,42), b=await reserve(db,42); must(a!==undefined,"Your function gave back nothing, so the buyer is still waiting. Is there a return?"); must(a===true,"There was one pair, and the answer was "+inWords(a)+". It should be true."); must(b===false,"The box was empty, and the answer was "+inWords(b)+". It should be false.");` },
      { name: "Fifty people want the last pair, one gets it", edge: true, body: `const db=createDb({sizes:[{size:42,stock:1}]}), all=await Promise.all(Array.from({length:50},()=>reserve(db,42))), yes=all.filter(x=>x===true).length, n=db.tables.sizes[0].stock; must(yes===1,"There was one pair, and "+yes+" people were told that they got it."); must(n===0,"There was one pair. After fifty people the database says "+n+". It should say 0.");` },
    ] },
  { id: "twice.code", title: "Paid twice", story: "Take the money for one order. Sometimes the payment company does not answer, and then you try again. The buyer still pays once.",
    rules: ["order has an id and a total", "bank.charge({ amount, key }) gives back a receipt. When nobody answers, it throws an error", "Try three times at most", "Give back the receipt, or null when it did not work"],
    starter: `// order has an id and a total.
// bank.charge({ amount }) takes the money and gives back a receipt.
async function pay(bank, order) {

}`,
    tests: [
      { name: "The money arrives, and the receipt comes back", step: 0, yes: "The good case works. Most payments go like this.", body: `const bank=createBank(), r=await pay(bank,{id:7,total:95}); await aMoment(); must(bank.calls>0,"Nobody has asked the payment company yet. Call bank.charge inside the function."); must(bank.taken===95,"The order costs 95, and the payment company took "+bank.taken+"."); must(r!==undefined,"The money moved, but your function gave back nothing. Is there a return?"); must(r&&r.paid===95,"Your function gave back "+inWords(r)+". It should be the receipt that came from the payment company.");` },
      { name: "The same order is the same payment", step: 1, yes: "The payment company knows the order now. This is the line that protects the buyer.", body: `const bank=createBank(); await pay(bank,{id:7,total:95}); await pay(bank,{id:7,total:95}); must(bank.taken===95,"The buyer tapped twice for one order, and paid "+bank.taken+". It should be 95. The payment company cannot see yet that both are the same order."); await pay(bank,{id:8,total:40}); must(bank.taken===135,"Order 8 is a new order for 40, and nobody paid for it. Two orders need two different keys.");` },
      { name: "Silence does not break the page", step: 2, yes: "When nobody answers, your code carries on.", body: `const bank=createBank(()=>"down"); try{await pay(bank,{id:7,total:95});}catch(e){must(false,"The payment company did not answer, and your function stopped with this error: "+e.message+" Is the charge inside try, with await in front of it?");} must(bank.calls>0,"The payment company was not asked at all.");` },
      { name: "Asks again, three times at most", step: 3, yes: "A short silence is no problem any more, and you do not ask forever.", body: `let bank=createBank(["down","ok"]); const r=await pay(bank,{id:7,total:95}); must(bank.calls>1,"The first try got no answer, and your function did not try again."); must(r&&r.paid===95,"The second try worked, and your function gave back "+inWords(r)+" and not the receipt."); bank=createBank(()=>"down"); await pay(bank,{id:7,total:95}); must(bank.calls===3,"Nobody answers tonight, and your function asked "+bank.calls+" times. It should stop after 3.");` },
      { name: "Says honestly that it did not work", step: 4, yes: "No receipt, and no false promise either.", body: `const bank=createBank(()=>"down"), r=await pay(bank,{id:7,total:95}); must(r===null,"Three tries, and no answer. Your function gave back "+inWords(r)+". It should give back null, so everybody knows that there is no receipt.");` },
      { name: "Fifty buyers tap twice, every first answer gets lost, everybody pays once", edge: true, body: `const tries={}, bank=createBank((n,ask)=>{tries[ask.key]=(tries[ask.key]||0)+1; return tries[ask.key]===1?"lost":"ok";}), jobs=[]; for(let i=0;i<50;i++) jobs.push(pay(bank,{id:i,total:95}),pay(bank,{id:i,total:95})); const all=await Promise.all(jobs), none=all.filter(r=>!r||r.paid!==95).length; must(bank.taken===50*95,"Fifty orders cost 4750 together, and the payment company took "+bank.taken+"."); must(none===0,none+" times a buyer paid and got no receipt.");` },
    ] },
  { id: "lab.code", title: "The gate", story: "Before anybody may buy, the shop asks the gate: may this account try again? Count the tries of every account, and say no when it is too much.",
    rules: ["limit is how many tries one account has", "windowMs is how long a count lasts, in milliseconds. After that it starts again", "now is the time in milliseconds. It comes in, so you never need a real clock", "allow gives back true or false"],
    starter: `// limit: how many tries one account has.
// windowMs: in how many milliseconds.
function createGate({ limit, windowMs }) {

  return {
    // May this account try? Answer true or false.
    // now is the time in milliseconds.
    allow(account, now) {

    },
  };
}`,
    tests: [
      { name: "Lets you try up to the limit, then says no", step: 0, yes: "The gate remembers, and it can say no.", body: `const g=createGate({limit:2,windowMs:1000}), a=[g.allow("a",0),g.allow("a",10),g.allow("a",20)]; must(a[0]!==undefined,"The gate gave back nothing. It has to answer true or false, so allow needs a return."); must(a[0]===true&&a[1]===true,"The limit is 2, so the first two tries are fine. The gate said "+inWords(a[0])+" and "+inWords(a[1])+"."); must(a[2]===false,"The limit is 2, and the third try got in too. Does the gate still know about the first two?");` },
      { name: "A busy account does not lock out the others", step: 1, yes: "Everybody is counted alone. A script can only use up its own tries.", body: `const g=createGate({limit:1,windowMs:1000}); g.allow("a",0); const b=g.allow("b",1), a=g.allow("a",2); must(b===true,"Account a used its one try. Then account b came for the first time, and the gate said "+inWords(b)+"."); must(a===false,"Account a came back for a second try and got in. The limit is 1.");` },
      { name: "Opens again when the time is over", step: 2, yes: "Nobody is locked out forever.", body: `const g=createGate({limit:1,windowMs:1000}); g.allow("a",0); const soon=g.allow("a",500), late=g.allow("a",1600), next=g.allow("a",1610); must(soon===false,"Only half of the time had passed, and the gate was open again."); must(late===true,"The time was over, and the account is still locked out. It would never get in again."); must(next===false,"Once the time was over, the limit did not hold any more. Did you write down when the new count started?");` },
      { name: "A script tries 3,000 times, and real people still get in", edge: true, body: `const g=createGate({limit:5,windowMs:10000}), T=1800000000000; let script=0, sorry=0; for(let i=0;i<3000;i++){ if(g.allow("script",T+i)===true) script++; for(let k=0;k<3;k++) if(g.allow("buyer "+i,T+i)!==true) sorry++; } must(script===5,"The script got in "+script+" times. The limit is 5."); must(sorry===0,"Real people tried only three times each, and the gate refused them "+sorry+" times.");` },
      { name: "Two gates do not share their memory", edge: true, body: `const g=createGate({limit:1,windowMs:1000}), h=createGate({limit:1,windowMs:1000}); g.allow("a",0); must(h.allow("a",1)===true,"There are two gates. Somebody used the first one, and the second one said no. What a gate remembers has to stand inside createGate.");` },
    ] },
  { id: "line.cache", title: "The number on the wall", story: "On launch night thousands of people look at the same number: how many pairs are left. Ask the database once, and give everybody the copy.",
    rules: ["The table is called sizes, with the columns size and stock", "keepMs is how long a copy may be used, in milliseconds", "now is the time in milliseconds", "Every size has its own number"],
    starter: `// The table sizes has two columns: size and stock.
// keepMs: for how many milliseconds we may give out the same answer.
function createPages(db, keepMs) {

  return {
    // How many pairs of this size are left?
    // now is the time in milliseconds.
    async left(size, now) {

    },
  };
}`,
    tests: [
      { name: "Shows how many pairs are left", step: 0, yes: "The number is right. Now make it cheap.", body: `const db=createDb({sizes:[{size:42,stock:3},{size:43,stock:8}]}), p=createPages(db,1000), a=await p.left(42,0), b=await p.left(43,0); must(a!==undefined,"left gave back nothing. The page would be empty where the number should be. Is there a return?"); must(!Array.isArray(a)&&(a===null||typeof a!=="object"),"left gave back "+inWords(a)+". The page needs only the number in it."); must(a===3&&b===8,"There are 3 pairs of size 42 and 8 of size 43. The page shows "+inWords(a)+" and "+inWords(b)+".");` },
      { name: "A hundred people look, one question", step: 1, yes: "One person waited, and ninety nine got the copy.", body: `const db=createDb({sizes:[{size:42,stock:3},{size:43,stock:8}]}), p=createPages(db,1000); let last; for(let i=0;i<100;i++) last=await p.left(42,i); must(db.asked===1,"A hundred people looked at size 42, and the database was asked "+db.asked+" times. Once is enough."); must(last===3,"The first person saw 3 pairs, and the last one saw "+inWords(last)+"."); const b=await p.left(43,100); must(b===8,"Then somebody looked at size 43. There are 8, and the page shows "+inWords(b)+". Every size needs its own copy.");` },
      { name: "A copy that is too old is thrown away", step: 2, yes: "The number on the page is never older than you allow.", body: `const db=createDb({sizes:[{size:42,stock:3}]}), p=createPages(db,1000); await p.left(42,0); db.tables.sizes[0].stock=1; const young=await p.left(42,900), old=await p.left(42,1100), next=await p.left(42,1200); must(old===1,"Two pairs were sold, the copy was older than keepMs, and people still saw "+inWords(old)+". There was 1 pair left."); must(young===3,"The copy was still young enough, and it was not used. Does it know when it was made?"); must(next===1&&db.asked===2,"After the new question there should be a new copy. The database was asked "+db.asked+" times, and twice was enough.");` },
      { name: "Sold out is an answer too", edge: true, body: `const db=createDb({sizes:[{size:42,stock:0}]}), p=createPages(db,1000), a=await p.left(42,0), b=await p.left(42,1); must(a===0&&b===0,"There are 0 pairs left, and the page shows "+inWords(a)+" and then "+inWords(b)+"."); must(db.asked===1,"There are 0 pairs left. Two people looked, and the database was asked "+db.asked+" times. A copy that says 0 is a copy like any other.");` },
      { name: "Ten thousand looks while shoes are sold", edge: true, body: `const db=createDb({sizes:[{size:42,stock:600}]}), p=createPages(db,1000), T=1800000000000, was=[]; for(let i=0;i<10000;i++){ if(i%20===0) db.tables.sizes[0].stock--; was.push(db.tables.sizes[0].stock); const n=await p.left(42,T+i); must(n<=was[Math.max(0,i-1000)],"Somebody saw "+inWords(n)+" pairs, and that number was more than a second old. keepMs was 1000."); } must(db.asked<=11,"Ten thousand people looked during ten seconds, and the database was asked "+db.asked+" times. About ten is enough.");` },
    ] },
  { id: "line.code", title: "Who leaves the line, and when", story: "After the rush, the payments stand in a line. Say after how many milliseconds each of them may leave.",
    rules: ["place 0 is the first in the line, then 1, 2, 3 and so on", "perSecond is how many may leave in one second", "Give back a number of milliseconds. 1000 of them are one second"],
    starter: `// place: 0 is first in the line, then 1, 2, 3 ...
// perSecond: how many may leave in one second.
// After how many milliseconds may this one leave?
function payAt(place, perSecond) {

}`,
    tests: [
      { name: "One each second", step: 0, yes: "Everybody knows when it is their turn.", body: `const a=[0,1,3].map(p=>payAt(p,1)); must(a[0]!==undefined,"payAt gave back nothing. Is there a return?"); must(a[0]===0,"Place 0 is first in the line, so it leaves right away. You said after "+inWords(a[0])+" milliseconds."); must(a[1]===1000&&a[2]===3000,"When one may leave each second, place 1 leaves after 1000 milliseconds, and place 3 after 3000. You said "+inWords(a[1])+" and "+inWords(a[2])+".");` },
      { name: "Four each second", step: 1, yes: "As fast as they allow, and not faster.", body: `const at=Array.from({length:40},(_,i)=>payAt(i,4)); must(at[39]<=10000,"Four may leave each second, so forty payments need less than ten seconds. Your last one leaves after "+at[39]/1000+" seconds."); for(let i=4;i<40;i++) must(at[i]-at[i-4]>999.9,"The payments at places "+(i-4)+" to "+i+" all leave within one second. That is five, and only four are allowed.");` },
      { name: "A thousand payments, and nobody is refused", edge: true, body: `for(const most of [3,7,25]){ const at=Array.from({length:1000},(_,i)=>payAt(i,most)); must(at.every(t=>typeof t==="number"&&t>=0&&t<1e9),"payAt has to give back a number of milliseconds for every place."); for(let i=most;i<1000;i++) must(at[i]-at[i-most]>999.9,"With "+most+" each second, too many leave within one second. The payments at places "+(i-most)+" to "+i+" are too close together."); must(at[999]<=1000000/most,"With "+most+" each second, the last of a thousand payments waits "+Math.round(at[999]/1000)+" seconds. That is longer than it has to."); }` },
    ] },
];

// ── Day 3
export type Task = { id: string; title: string; story: string; rules: string[]; starter: string; tests: { name: string; edge?: boolean; step?: number; yes?: string; body: string }[] }; // step: which small step of the lesson it checks. yes: what the student reads when it works
export const TASKS: Task[] = [
  {
    id: "limiter", title: "Build the gate",
    story: "The simple gate from Day 1 throws all its counts away at the same moment, and a bot can use that to try twice as often. Write one that is exact at every moment.",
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
function must(ok,text){if(!ok)throw new Error(text);}
function inWords(x){return x===undefined?"nothing":JSON.stringify(x);}
function aMoment(){return new Promise(function(r){setTimeout(r,2);});}
`;
// What the browser says about broken code, in words that help a beginner. Anything else stays as it is.
const PLAIN: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^(\S+) is not defined$/, m => `The code uses the name ${m[1]}, and nothing has that name here. Check the spelling, and where it was made. A name that is made inside curly brackets is only known inside them.`],
  [/^Cannot read propert\S+ of (?:undefined|null) \(reading '(.+?)'\)/, m => `The code asks for ${/^\d+$/.test(m[1]) ? `number ${m[1]} of a list` : `.${m[1]}`}, and there is nothing in front of it yet. Often an await is missing one line before.`],
  [/^(.+?) is not a function/, m => `The code calls ${m[1]}, and that is not a function. Check the spelling. If there should be a list in front of the dot, look for a missing await.`],
  [/^(.+?) is not iterable/, m => `The loop goes through ${m[1]}, and that is not a list. Is an await missing?`],
  [/^Assignment to constant variable/, () => "The code changes something that was made with const. Things that change are made with let."],
  [/^Cannot access '(.+?)' before initialization/, m => `The code uses ${m[1]} before the line that makes it.`],
  [/cannot read this yet: await is only valid/, () => "The computer cannot read this yet. await only works inside a function that has async in front of it."],
  [/cannot read this yet: Identifier '(.+?)' has already been declared/, m => `The computer cannot read this yet. Two things are called ${m[1]} in the same place. If you want to change the first one, leave out const or let.`],
  [/cannot read this yet: Unexpected end of input/, () => "The computer cannot read this yet. The code ends too early, so a closing bracket is missing somewhere."],
  [/cannot read this yet: missing \) after argument list/, () => "The computer cannot read this yet. A round bracket is open and never closed, or a comma is missing inside it."],
  [/cannot read this yet: Invalid or unexpected token/, () => "The computer cannot read this yet. A text in quotes has to end on the same line, so look for a missing quote."],
  [/cannot read this yet: Unexpected token '[)}\]]'/, () => "The computer cannot read this yet. Count your brackets: every { needs a }, and every ( needs a ). One is missing, or there is one too many."],
  [/cannot read this yet: Unexpected (?:identifier|token|string|number)(?: '(.+?)')?/, m => `The computer cannot read this yet. Something is wrong just before ${m[1] ? m[1] : "a text or a number"}. Often it is a missing comma, quote or bracket, or one too many.`],
];
export function plain(error: string): string { for (const [re, say] of PLAIN) { const m = re.exec(error); if (m) return say(m); } return error; }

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
