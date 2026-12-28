import type { Design, PartKind } from "./types";

// Day 2, the code. Four specialisations, one file and one branch each. The same functions are taught
// on Day 1, so what a student wrote there works here. main starts with the code the shop runs today:
// it works on a quiet day and fails on launch night, and gets better with every branch that is merged.
export type TrackId = "stock" | "payments" | "gate" | "pages";
export type FileTest = { name: string; extra?: boolean; body: string };
export type Track = {
  id: TrackId; name: string; file: string; branch: string; job: string; // job: what they answer for
  dig: string[]; // topics to ask the owner about. Never the answer
  day1: { step: string; name: string }[]; // where they wrote something like it
  part: { name: string; kind: PartKind }; // what it is called on the whiteboard
  old: string; template: string; extra: string; // extra: the optional next step
  tests: FileTest[];
};
export const PER_SECOND = 10;
export const TRACKS: Track[] = [
  { id: "stock", name: "The stock", file: "stock.js", branch: "stock", job: "Nobody is promised a pair that does not exist.",
    dig: ["Where the pairs are sold", "Who changes the number, and when", "What happens to a pair when the payment fails"],
    day1: [{ step: "lastpair.code", name: "The last pair" }], part: { name: "Stock", kind: "data" },
    old: `// stock.js: how many pairs are left
async function reserve(db, size) {
  const rows = await db.query("SELECT stock FROM sizes WHERE size = $1", [size]);
  if (rows[0].stock > 0) {
    await db.query("UPDATE sizes SET stock = $1 WHERE size = $2", [rows[0].stock - 1, size]);
    return true;
  }
  return false;
}

// the payment failed
async function giveBack(db, size) {
  // staff fix the number at night
}

// somebody buys a pair in the shop in Amman
async function sellInShop(db, size) {
  // staff fix the number at night
  return true;
}
`,
    template: `// Take one pair of this size. Two people can ask in the same moment.
// Answer true when they got it, false when it is sold out.
async function reserve(db, size) {

}

// The payment failed. The pair has to be free for the next person.
async function giveBack(db, size) {

}

// Somebody buys this size in the shop in Amman.
// What did the owner tell you about those pairs? Answer true or false.
async function sellInShop(db, size) {

}
`,
    extra: "Loyal customers. reserve(db, size, keep) leaves the last keep pairs alone, and without keep it works as before.",
    tests: [
      { name: "Takes one pair and says yes", body: `const db=createDb({sizes:[{size:42,stock:3},{size:43,stock:5}]}); eq(await reserve(db,42),true); eq(db.tables.sizes.map(s=>s.stock),[2,5]);` },
      { name: "Says no when it is sold out", body: `const db=createDb({sizes:[{size:42,stock:0}]}); eq(await reserve(db,42),false); eq(db.tables.sizes[0].stock,0);` },
      { name: "Fifty people want the last pair, one gets it", body: `const db=createDb({sizes:[{size:42,stock:1}]}); const all=await Promise.all(Array.from({length:50},()=>reserve(db,42))); eq(all.filter(x=>x===true).length,1); eq(db.tables.sizes[0].stock,0);` },
      { name: "A pair comes back after a failed payment", body: `const db=createDb({sizes:[{size:42,stock:1}]}); await reserve(db,42); await giveBack(db,42); eq(db.tables.sizes[0].stock,1);` },
      { name: "Two pairs come back at the same moment", body: `const db=createDb({sizes:[{size:42,stock:0}]}); await Promise.all([giveBack(db,42),giveBack(db,42)]); eq(db.tables.sizes[0].stock,2);` },
      { name: "The shop in Amman sells from the same pairs", body: `const db=createDb({sizes:[{size:42,stock:1}]}); eq([await sellInShop(db,42),db.tables.sizes[0].stock,await sellInShop(db,42)],[true,0,false]);` },
      { name: "Keeps pairs back for loyal customers", extra: true, body: `const db=createDb({sizes:[{size:42,stock:3}]}); eq([await reserve(db,42,2),await reserve(db,42,2),await reserve(db,42)],[true,false,true]); eq(db.tables.sizes[0].stock,1);` },
    ] },
  { id: "payments", name: "The payments", file: "payments.js", branch: "payments", job: "Everybody pays exactly once.",
    dig: ["Who paid twice, and what they did just before", "What the payment company allows", "How refunds work today"],
    day1: [{ step: "twice.code", name: "Paid twice" }, { step: "line.code", name: "Who leaves the line, and when" }], part: { name: "Payments", kind: "app" },
    old: `// payments.js: taking the money
async function pay(bank, order) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await bank.charge({ amount: order.total });
    } catch (err) {
      // no answer, just try again
    }
  }
  return null;
}

// payment number 0, 1, 2 ... since we opened: after how many milliseconds may it leave?
function payAt(place) {
  return 0;
}
`,
    template: `// Charge order.total for this order with bank.charge({ amount, key }).
// Try up to three times when nobody answers, and never charge twice.
// Give back the receipt, or null when it did not work.
async function pay(bank, order) {

}

// Payments stand in a line: place 0 is first, then 1, 2, 3 ...
// After how many milliseconds may this one leave?
// The payment company has a rule about this. Look in your notes.
function payAt(place) {

}
`,
    extra: "A declined card. When err.declined is true the bank said no, so do not try that card again.",
    tests: [
      { name: "Takes the money and gives the receipt back", body: `const bank=createBank(); const r=await pay(bank,{id:7,total:95}); eq(r&&r.paid,95); eq(bank.taken,95);` },
      { name: "No answer, tries again, charged once", body: `const bank=createBank(["lost","ok"]); const r=await pay(bank,{id:7,total:95}); eq(r&&r.paid,95); eq([bank.taken,bank.calls],[95,2]);` },
      { name: "The buyer taps twice and pays once", body: `const bank=createBank(); const [a,b]=await Promise.all([pay(bank,{id:7,total:95}),pay(bank,{id:7,total:95})]); eq([a&&a.paid,b&&b.paid,bank.taken],[95,95,95]);` },
      { name: "Two orders are two payments", body: `const bank=createBank(); await pay(bank,{id:7,total:95}); await pay(bank,{id:8,total:95}); eq(bank.taken,190);` },
      { name: "Gives up after three tries and says so", body: `const bank=createBank(["down","down","down","down","down"]); eq(await pay(bank,{id:7,total:95}),null); eq(bank.calls,3);` },
      { name: "The first payment leaves right away", body: `eq(payAt(0),0);` },
      { name: "Never more in one second than the payment company allows", body: `const at=Array.from({length:200},(_,i)=>payAt(i)); if(at.some(t=>typeof t!=="number"||!isFinite(t))) throw new Error("payAt has to give back a number of milliseconds"); for(let i=${PER_SECOND};i<200;i++) if(at[i]-at[i-${PER_SECOND}]<1000) throw new Error("too many payments leave in the same second. What did the payment company write to the owner?");` },
      { name: "The line does not crawl", body: `if(payAt(99)>30000) throw new Error("payment 100 leaves after "+payAt(99)/1000+" seconds. The company allows more than that.");` },
      { name: "A declined card is not tried again", extra: true, body: `const bank=createBank(["no","ok"]); eq(await pay(bank,{id:7,total:95}),null); eq(bank.calls,1);` },
    ] },
  { id: "gate", name: "The gate", file: "gate.js", branch: "gate", job: "Real people get in, and nobody takes everything.",
    dig: ["Who really bought the pairs", "How many pairs one person may have", "How people behave when the page is slow"],
    day1: [{ step: "lab.code", name: "The gate" }], part: { name: "Gate", kind: "guard" },
    old: `// gate.js: who may try to buy
function createGate({ limit, windowMs }) {
  return {
    allow(account, now) {
      return true;
    },

    onePair(phone) {
      return true;
    },
  };
}
`,
    template: `// limit: how many tries one account has. windowMs: in how many milliseconds.
function createGate({ limit, windowMs }) {

  return {
    // May this account try again? now is the time in milliseconds. Answer true or false.
    allow(account, now) {

    },

    // One person can have many accounts, and still only one phone number.
    // true the first time we see this phone, false after that.
    onePair(phone) {

    },
  };
}
`,
    extra: "Tell people when to come back. waitFor(account, now) gives the milliseconds until they may try again, 0 when they may try now.",
    tests: [
      { name: "Lets you try up to the limit, then says no", body: `const g=createGate({limit:2,windowMs:1000}); eq([g.allow("a",0),g.allow("a",10),g.allow("a",20)],[true,true,false]);` },
      { name: "Counts every account on its own", body: `const g=createGate({limit:1,windowMs:1000}); g.allow("a",0); eq([g.allow("b",1),g.allow("a",2)],[true,false]);` },
      { name: "Opens again after a while", body: `const g=createGate({limit:1,windowMs:1000}); g.allow("a",0); eq([g.allow("a",500),g.allow("a",1600)],[false,true]);` },
      { name: "One pair for one phone number", body: `const g=createGate({limit:5,windowMs:1000}); eq([g.onePair("079"),g.onePair("079"),g.onePair("078")],[true,false,true]);` },
      { name: "Two gates do not share their memory", body: `const g=createGate({limit:1,windowMs:1000}),h=createGate({limit:1,windowMs:1000}); g.allow("a",0); g.onePair("079"); eq([h.allow("a",1),h.onePair("079")],[true,true]);` },
      { name: "Says when to come back", extra: true, body: `const g=createGate({limit:1,windowMs:1000}); eq(g.waitFor("a",0),0); g.allow("a",0); eq([g.waitFor("a",400),g.waitFor("a",1500)],[600,0]);` },
    ] },
  { id: "pages", name: "The pages", file: "pages.js", branch: "pages", job: "Everybody can look, and the database stays calm.",
    dig: ["How many people came, and how fast", "What the staff do during the launch", "What was tried that night"],
    day1: [{ step: "line.cache", name: "The number on the wall" }, { step: "slow.code", name: "The slow page" }], part: { name: "Page copies", kind: "data" },
    old: `// pages.js: what people and staff look at
function createPages(db, keepMs) {
  return {
    async left(size, now) {
      const rows = await db.query("SELECT stock FROM sizes WHERE size = $1", [size]);
      return rows[0].stock;
    },
  };
}

// staff print a label for every order
async function labels(db, after) {
  return db.query("SELECT * FROM orders ORDER BY id");
}
`,
    template: `// Thousands of people look at the same number. Ask the database once,
// keep the answer for keepMs milliseconds, and give everybody the copy.
function createPages(db, keepMs) {

  return {
    // How many pairs of this size are left? now is the time in milliseconds.
    async left(size, now) {

    },
  };
}

// Staff print labels while people are buying.
// Give the next orders with an id above after, lowest id first, and not too many at once.
async function labels(db, after) {

}
`,
    extra: "Everybody at the same second. When 100 people ask and there is no copy yet, the database still gets one question.",
    tests: [
      { name: "Shows how many are left", body: `const db=createDb({sizes:[{size:42,stock:3},{size:43,stock:8}]}); const p=createPages(db,1000); eq([await p.left(42,0),await p.left(43,0)],[3,8]);` },
      { name: "A hundred looks, one question", body: `const db=createDb({sizes:[{size:42,stock:3}]}); const p=createPages(db,1000); for(let i=0;i<100;i++) await p.left(42,i); eq(db.asked,1);` },
      { name: "The copy gets thrown away in time", body: `const db=createDb({sizes:[{size:42,stock:3}]}); const p=createPages(db,1000); await p.left(42,0); db.tables.sizes[0].stock=1; eq([await p.left(42,900),await p.left(42,1100)],[3,1]);` },
      { name: "Remembers sold out too", body: `const db=createDb({sizes:[{size:42,stock:0}]}); const p=createPages(db,1000); eq([await p.left(42,0),await p.left(42,1)],[0,0]); eq(db.asked,1);` },
      { name: "Staff get the next labels, never all at once", body: `const db=createDb({orders:Array.from({length:300},(_,i)=>({id:300-i,size:42}))}); const a=await labels(db,0); if(!Array.isArray(a)||!a.length) throw new Error("labels has to give back a list of orders"); if(a.length>100) throw new Error("that was "+a.length+" orders at once. The site freezes when staff do this."); eq(a[0].id,1); const b=await labels(db,a[a.length-1].id); eq(b[0].id,a.length+1);` },
      { name: "A hundred people in the same moment, one question", extra: true, body: `const db=createDb({sizes:[{size:42,stock:3}]}); const p=createPages(db,1000); const all=await Promise.all(Array.from({length:100},()=>p.left(42,5))); eq([all[0],all[99],db.asked],[3,3,1]);` },
    ] },
];
export const trackOf = (id?: string | null) => TRACKS.find(t => t.id === id);
export const trackByFile = (file: string) => TRACKS.find(t => t.file === file);

// The one file that uses all the others. Everybody may change it, so this is where branches meet.
export const SHOP_FILE = "shop.js";
export const SHOP_CODE = `// shop.js: everything that happens when somebody taps Buy
const SETTINGS = {
  limit: 5,        // tries for one account
  windowMs: 10000, // in this many milliseconds
  keepMs: 2000,    // how old the number on the page may be
};

function openShop(db, bank, clock) {
  const gate = createGate(SETTINGS);
  const pages = createPages(db, SETTINGS.keepMs);
  let place = 0, opened = null; // the line for payments opens with the first one

  return {
    pages,

    async buy(buyer) {
      if (!gate.allow(buyer.account, clock.now())) return "wait a moment";
      if (!gate.onePair(buyer.phone)) return "one pair each";
      if (!(await reserve(db, buyer.size))) return "sold out";

      opened = opened ?? clock.now();
      await clock.until(opened + payAt(place++));
      const receipt = await pay(bank, { id: buyer.order, total: 95 });
      if (!receipt) {
        await giveBack(db, buyer.size);
        return "payment failed";
      }

      await db.query("INSERT INTO orders (id, size) VALUES ($1, $2)", [buyer.order, buyer.size]);
      return "confirmed";
    },
  };
}
`;
export const FIRST_FILES: Record<string, string> = { [SHOP_FILE]: SHOP_CODE, ...Object.fromEntries(TRACKS.map(t => [t.file, t.old])) };
// functions first, then the shop that uses them
export const joined = (files: Record<string, string>) => [...Object.keys(files).filter(f => f !== SHOP_FILE).sort(), ...(files[SHOP_FILE] !== undefined ? [SHOP_FILE] : [])].map(f => files[f]).join("\n;\n");
export const conflicted = (code: string) => /^(<<<<<<<|=======|>>>>>>>)/m.test(code);

// ── Launch night again, small enough to play in a second: 40 pairs, 150 real people, one reseller
// with 40 accounts, one script that never stops, staff printing labels, and a shop till in Amman.
// The clock is a pretend one, so everybody really arrives together and nobody has to wait.
export const LAUNCH = String.raw`
async function launchNight() {
  var now = 0, sleeping = [];
  function breathe() { return new Promise(function (ok) { var c = new MessageChannel(); c.port1.onmessage = function () { c.port1.close(); c.port2.close(); ok(); }; c.port2.postMessage(0); }); }
  var clock = { now: function () { return now; }, until: function (t) { return !(t > now) ? Promise.resolve() : new Promise(function (ok) { sleeping.push({ t: t, ok: ok }); }); }, sleep: function (ms) { return clock.until(now + ms); } };
  var PAIRS = 40, first = 5000, orders = []; for (var i = 1; i <= first; i++) orders.push({ id: i, size: 42 });
  var db = createDb({ sizes: [40, 41, 42, 43, 44].map(function (s) { return { size: s, stock: PAIRS / 5 }; }), orders: orders });
  var second = {}, tried = {};
  var bank = createBank(function (n, ask) {
    var s = Math.floor(now / 1000); second[s] = (second[s] || 0) + 1; if (second[s] > 10) return "busy";
    var id = whose.get(ask) || n; tried[id] = (tried[id] || 0) + 1;
    return id % 11 === 0 ? "no" : id % 13 === 0 && tried[id] === 1 ? "lost" : "ok";
  });
  // the bank knows which order a request belongs to, also when the code forgot to send a key
  var whose = new Map(), charge = bank.charge, current = null, shop = openShop(db, bank, clock);
  bank.charge = function (ask) { if (ask && typeof ask === "object") { var m = /\d+/.exec(String(ask.key === undefined ? "" : ask.key)); whose.set(ask, m ? Number(m[0]) : bank.calls); } return charge(ask); };
  var out = { confirmed: 0, reseller: 0, till: 0, away: 0, gone: 0, wrong: 0, looks: 0, wait: 0 }, jobs = [], seen = new Set();
  function real(size) { return db.tables.sizes.find(function (s) { return s.size === size; }).stock; }
  async function look(size, script) { var n = await shop.pages.left(size, now); if (!script) { out.looks++; if (n > 0 && real(size) <= 0) out.wrong++; } return n; }
  async function buy(b) { var t = now, r = await shop.buy(b); out.wait = Math.max(out.wait, now - t); if (r === "confirmed") { if (!seen.has(b.order)) out.confirmed++; else out.double = (out.double || 0) + 1; seen.add(b.order); if (b.reseller) out.reseller++; } return r; }
  function person(i) { return async function () {
    var size = 40 + (i * 7) % 5, start = (i % 25) * 320, b = { account: "a" + i, phone: "p" + i, size: size, order: 6000 + i };
    for (var k = 0; k < 3; k++) { await clock.until(start + k * 400); await look(size); }
    var taps = [buy(b)]; if (i % 12 === 0) { await clock.sleep(100); taps.push(buy(b)); }
    for (k = 3; k < 6; k++) { await clock.sleep(400); await look(size); }
    var r = await Promise.all(taps); if (r.indexOf("confirmed") < 0) { if (r[0] === "sold out") out.gone++; else out.away++; }
  }; }
  function bot(i) { return async function () { for (var k = 0; k < 2; k++) { await clock.until(1300 + (i % 20) * 330 + k * 300); await buy({ reseller: true, account: "bot" + i, phone: "0790000000", size: 40 + (i + k) % 5, order: 7000 + i * 2 + k }); } }; }
  async function script() { for (var k = 0; k < 60; k++) { await clock.until(k * 100); await Promise.all([0, 1, 2, 3, 4].map(function (s) { return look(40 + s, true); })); } }
  async function staff() { for (var k = 0; k < 3; k++) { await clock.until(1000 + k * 2000); var after = first - 60, n = 0; while (n++ < 20) { var rows = await labels(db, after); if (!rows || !rows.length || !(rows[rows.length - 1].id > after) || rows.length > 1000) break; after = rows[rows.length - 1].id; } } }
  async function till() { for (var k = 0; k < 6; k++) { await clock.until(1500 + k * 500); if (await sellInShop(db, 42)) out.till++; } }
  for (i = 0; i < 40; i++) jobs.push(bot(i)()); for (i = 0; i < 150; i++) jobs.push(person(i)()); jobs.push(script(), staff(), till());
  var over = false, broke = null; Promise.all(jobs).then(function () { over = true; }, function (e) { broke = e; });
  for (var turns = 0; !over && !broke && turns < 4000; turns++) {
    await breathe(); if (over || broke) break;
    if (!sleeping.length) { await breathe(); await breathe(); if (!sleeping.length && !over && !broke) throw new Error("Something waits for an answer that never comes."); continue; }
    now = Math.min.apply(null, sleeping.map(function (s) { return s.t; })); if (now > 600000) throw new Error("The line is so long that launch night never ends.");
    var up = sleeping.filter(function (s) { return s.t <= now; }); sleeping = sleeping.filter(function (s) { return s.t > now; }); up.forEach(function (s) { s.ok(); });
  }
  if (broke) throw broke;
  var stock = db.tables.sizes.reduce(function (n, s) { return n + Math.max(0, s.stock); }, 0), sold = out.confirmed + (out.double || 0) + out.till;
  return { pairs: PAIRS, sold: sold, oversold: Math.max(0, sold - PAIRS), lost: Math.max(0, PAIRS - sold - stock), left: stock, extra: Math.max(0, bank.charges.length - out.confirmed), reseller: out.reseller, refused: bank.refused, asked: db.asked, biggest: db.biggest, wrong: out.wrong, looks: out.looks, away: out.away, gone: out.gone, wait: Math.round(out.wait / 100) / 10, minutes: Math.round(now / 1000) };
}
`;
export type Night = { pairs: number; sold: number; oversold: number; lost: number; left: number; extra: number; reseller: number; refused: number; asked: number; biggest: number; wrong: number; looks: number; away: number; gone: number; wait: number };
// what has to be right, and what is worth a discussion
export const CHECKS: { id: keyof Night; name: string; ok: (n: Night) => boolean; say: (n: Night) => string; track: TrackId }[] = [
  { id: "oversold", name: "No pair is sold that does not exist", ok: n => n.oversold === 0, say: n => (n.oversold ? `${n.oversold} orders to cancel` : `${n.sold} of ${n.pairs} sold`), track: "stock" },
  { id: "lost", name: "No pair disappears", ok: n => n.lost === 0, say: n => (n.lost ? `${n.lost} pairs nobody can buy` : "all accounted for"), track: "stock" },
  { id: "extra", name: "Everybody pays once", ok: n => n.extra === 0, say: n => (n.extra ? `${n.extra} payments too many` : "no payment too many"), track: "payments" },
  { id: "refused", name: "The payment company says yes", ok: n => n.refused <= 3, say: n => (n.refused ? `${n.refused} requests refused` : "nothing refused"), track: "payments" },
  { id: "reseller", name: "The reseller gets one pair at most", ok: n => n.reseller <= 1, say: n => `${n.reseller} ${n.reseller === 1 ? "pair" : "pairs"}`, track: "gate" },
  { id: "asked", name: "The database stays calm", ok: n => n.asked < 700, say: n => `${n.asked.toLocaleString("en")} questions`, track: "pages" },
  { id: "biggest", name: "Labels do not freeze the site", ok: n => n.biggest <= 100, say: n => `${n.biggest.toLocaleString("en")} orders at once`, track: "pages" },
];
export const TALK_ABOUT: { id: keyof Night; name: string; say: (n: Night) => string }[] = [
  { id: "left", name: "Pairs still in the box", say: n => String(n.left) },
  { id: "wait", name: "Longest wait after tapping Buy", say: n => `${n.wait} s` },
  { id: "wrong", name: "Times the page said there are pairs when there were none", say: n => String(n.wrong) },
  { id: "away", name: "Real people sent away for another reason than sold out", say: n => String(n.away) },
];
export const nightGood = (n: Night) => CHECKS.every(c => c.ok(n));

// ── The whiteboard. Parts to drag in, and the file each of them makes.
export type Palette = { name: string; kind: PartKind; file?: string; hint: string };
export const PALETTE: Palette[] = [
  { name: "Buyers", kind: "people", hint: "People on their phones" },
  { name: "Staff", kind: "people", hint: "Who works at the shop" },
  { name: "Website", kind: "app", file: SHOP_FILE, hint: "What happens after a tap" },
  { name: "Gate", kind: "guard", file: "gate.js", hint: "Decides who may try" },
  { name: "Waiting line", kind: "guard", file: "payments.js", hint: "Lets people through at a steady speed" },
  { name: "Payments", kind: "app", file: "payments.js", hint: "Takes the money" },
  { name: "Stock", kind: "data", file: "stock.js", hint: "How many pairs are left" },
  { name: "Orders", kind: "data", file: SHOP_FILE, hint: "Who bought what" },
  { name: "Page copies", kind: "data", file: "pages.js", hint: "One answer for many people" },
  { name: "Payment company", kind: "outside", hint: "Not ours. It has its own rules" },
];
const GUESS: [RegExp, string][] = [[/\bgate|limit|\bbots?\b|guard|captcha|one pair|per (person|phone)/i, "gate.js"], [/payment company|\bbank\b/i, ""], [/pay|charge|receipt|queue|waiting line|\bline\b/i, "payments.js"], [/copies|copy|cache|page|label|export|cdn/i, "pages.js"], [/stock|reserv|inventor|pairs|till|shop in amman/i, "stock.js"], [/website|server|app|checkout|order/i, SHOP_FILE]];
type Part = Design["parts"][number];
export function fileOf(p: Part): string | null {
  if (p.kind === "people" || p.kind === "outside") return null;
  const known = PALETTE.find(x => x.name === p.name); if (known) return known.file ?? null;
  for (const [re, f] of GUESS) if (re.test(p.name)) return f || null;
  const words = p.name.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim().split(/\s+/).slice(0, 3); if (!words[0]) return null;
  return `${words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join("")}.js`;
}
const around = (d: Design, file: string) => {
  const name = (id: string) => d.parts.find(p => p.id === id)?.name ?? "", mine = new Set(d.parts.filter(p => fileOf(p) === file).map(p => p.id));
  return d.links.filter(l => mine.has(l.from) !== mine.has(l.to)).slice(0, 6).map(l => `//   ${name(l.from)} -> ${name(l.to)}${l.label ? `: ${l.label}` : ""}`);
};
// The first version of a file, made from what is on the board.
export function templateFor(d: Design, file: string): string {
  const t = trackByFile(file), arrows = around(d, file), plan = d.edgeCases.filter(e => e.part && d.parts.some(p => p.id === e.part && fileOf(p) === file)).slice(0, 4).map(e => `//   ${e.what}: ${e.handling}`.slice(0, 160));
  const head = [`// ${file}${t ? `: ${t.job}` : ""}`, ...(arrows.length ? ["// On your whiteboard:", ...arrows] : []), ...(plan.length ? ["// You wanted to handle:", ...plan] : [])].join("\n");
  if (t) return `${head}\n\n${t.template}`;
  const fn = file.replace(/\.js$/, "").replace(/[^A-Za-z0-9_$]/g, "") || "part", name = /^\d/.test(fn) ? `part${fn}` : fn;
  return `${head}\n\n// What goes in, and what comes out?\nasync function ${name}(input) {\n\n}\n`;
}
export const filesOf = (d: Design) => [...new Set(d.parts.map(fileOf).filter((f): f is string => Boolean(f)))];
