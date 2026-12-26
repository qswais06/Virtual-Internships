import "server-only";
import { CASE_KEY } from "./story";
import type { Frame, FrameNode } from "./types";

// The mentor's story, server only because the lines after a task give its answer away.
// One line is one recorded clip. A line with a frame is told over the drawing; a line without
// one is spoken while the student's task is on screen. After changing a line: npm run voice

export type Tell = { say: string; frame?: Frame; if?: "right" | "wrong" };
type Extra = Partial<Omit<FrameNode, "id" | "x" | "y" | "w" | "h" | "t">>;
// a box: name, centre, size, text. Boxes with the same name glide from one drawing to the next.
const b = (id: string, x: number, y: number, w: number, h: number, t: string, o: Extra = {}): FrameNode => ({ id, x, y, w, h, t, ...o });

const three = (now: number): Frame => ({
  nodes: [
    b("d1", 115, 200, 170, 170, "Day 1", { s: "Find out why", icon: "bug", tone: now === 1 ? "teal" : "good" }),
    b("d2", 320, 200, 170, 170, "Day 2", { s: "Meet the owner", icon: "message", tone: now === 2 ? "teal" : "plain" }),
    b("d3", 525, 200, 170, 170, "Day 3", { s: "Run the launch", icon: "rocket" }),
  ], wires: [{ a: "d1", b: "d2" }, { a: "d2", b: "d3" }],
});
const orders = (o: Partial<Frame> = {}): Frame => ({ nodes: [b("page", 130, 200, 170, 120, "Orders page", { icon: "laptop", tone: "teal" }), b("db", 510, 200, 170, 120, "Database", { icon: "db" })], ...o });
const buyers = (a: Extra, z: Extra, stock: string, o: Partial<Frame> = {}, st: Extra = {}): Frame => ({
  nodes: [b("A", 120, 110, 180, 130, "Buyer A", { icon: "user", ...a }), b("B", 120, 290, 180, 130, "Buyer B", { icon: "user", ...z }), b("stock", 500, 200, 190, 150, stock, { s: "Size 42", icon: "box", tone: "teal", ...st })], ...o,
});
const pay = (o: Partial<Frame>, right: Extra = {}): Frame => ({ nodes: [b("us", 125, 200, 170, 130, "Rasif", { icon: "store", tone: "teal" }), b("bank", 515, 200, 180, 130, "Payments", { icon: "card", ...right })], ...o });

export const STORY: Record<string, { before: Tell[]; after?: Tell[] }> = {
  brief: { before: [
    { say: "This is Rasif, a sneaker shop in Amman. Last month they launched a new shoe. They had 180 pairs.", frame: { nodes: [b("shop", 120, 200, 170, 130, "Rasif", { icon: "store", tone: "teal" })], dots: [{ id: "have", x: 260, y: 78, cols: 20, n: 180, tone: "teal", at: 6.6 }], tally: { x: 430, y: 330, to: 180, t: "pairs", at: 6.6 } } },
    { say: "The doors opened online, and everybody came at once.", frame: { nodes: [b("p1", 90, 80, 120, 90, "Buyers", { icon: "users" }), b("p2", 90, 200, 120, 90, "Buyers", { icon: "users" }), b("p3", 90, 320, 120, 90, "Buyers", { icon: "users" }), b("shop", 480, 200, 190, 140, "Rasif", { icon: "store", tone: "warn" })], wires: [{ a: "p1", b: "shop", run: true }, { a: "p2", b: "shop", run: true }, { a: "p3", b: "shop", run: true }] } },
    { say: "By the end of the night the website had sold 300 pairs. That is 120 people holding an order for a shoe that does not exist.", frame: { nodes: [b("shop", 120, 200, 170, 130, "Rasif", { icon: "store", tone: "bad" })], dots: [{ id: "have", x: 260, y: 40, cols: 20, n: 180, tone: "teal" }, { id: "over", x: 260, y: 193, cols: 20, n: 120, tone: "bad", at: 4.9 }], tally: { x: 430, y: 355, from: 180, to: 300, t: "sold", tone: "bad", at: 2.2 } } },
    { say: "Three things went wrong. The staff page crawled. The same pair was sold twice. And some people paid twice.", frame: { nodes: [b("w1", 115, 200, 175, 180, "Slow page", { s: "9 seconds", icon: "clock", tone: "bad", at: 2.4 }), b("w2", 320, 200, 175, 180, "Last pair", { s: "Sold twice", icon: "box", tone: "bad", at: 4.4 }), b("w3", 525, 200, 175, 180, "Payment", { s: "Taken twice", icon: "card", tone: "bad", at: 6.7 })] } },
    { say: "The next launch is coming, and it is yours to fix. Today we take those three bugs apart together. I will not hand you the answers. I will ask what you see, and then I will push.", frame: three(1) },
  ] },

  "slow.spot": { before: [
    { say: "First, the orders page. Staff open it all day to pack boxes. In the first month it was instant. Now it takes nine seconds, and nobody has touched the code.", frame: orders({ nodes: [b("staff", 100, 130, 150, 120, "Staff", { icon: "user" }), b("page", 320, 130, 170, 120, "Orders page", { icon: "laptop", tone: "warn" }), b("db", 545, 130, 150, 120, "Database", { icon: "db" })], wires: [{ a: "staff", b: "page", run: true }, { a: "page", b: "db", run: true, both: true }], tally: { x: 320, y: 310, to: 9, t: "seconds", tone: "bad", at: 7.9 } }) },
    { say: "Here is the code. There are two real problems in it. Tap the lines where you think they are. Wrong guesses are part of it." },
  ], after: [
    { say: "That is both of them. Now let me show you what those lines really do." },
    { say: "Imagine a customer wants ten pairs. You walk to the storeroom, bring one box, and walk back. Then you go again. Ten times.", frame: { nodes: [b("you", 130, 200, 170, 130, "You", { icon: "user", tone: "teal" }), b("room", 510, 200, 180, 150, "Storeroom", { icon: "box" })], wires: [{ a: "you", b: "room", run: true, both: true, t: "one box" }], tally: { x: 320, y: 320, to: 10, t: "walks", tone: "warn", at: 7.6 } } },
    { say: "This page does the same. One trip to get the list of orders. Then, for every single order, it goes back to ask who bought it, and again to ask what is in the box.", frame: { nodes: [b("page", 110, 200, 160, 120, "Orders page", { icon: "laptop", tone: "teal" }), b("o1", 325, 80, 130, 70, "Order 1", { at: 4.9 }), b("o2", 325, 200, 130, 70, "Order 2", { at: 5.2 }), b("o3", 325, 320, 130, 70, "Order 3", { at: 5.5 }), b("db", 550, 200, 140, 120, "Database", { icon: "db" })], wires: [{ a: "o1", b: "db", t: "who?", run: true, both: true, at: 7.3, tone: "bad" }, { a: "o2", b: "db", t: "what?", run: true, both: true, at: 9.3, tone: "bad" }, { a: "o3", b: "db", t: "who?", run: true, both: true, at: 11.2, tone: "bad" }, { a: "page", b: "o1", at: 4.9 }, { a: "page", b: "o2", at: 5.2 }, { a: "page", b: "o3", at: 5.5 }] } },
  ] },
  "slow.quiz": { before: [{ say: "Now predict, before you see it run. And tell me how sure you are. Being sure and wrong is the most useful thing that can happen today." }], after: [
    { if: "right", say: "Yes. You counted the trips." }, { if: "wrong", say: "Not quite. Let us count the trips together." },
    { say: "One trip for the list. Then two more for each order. With five thousand orders, that is ten thousand and one trips, for one page.", frame: { nodes: [b("one", 110, 120, 140, 110, "1", { s: "the list", tone: "teal" }), b("plus", 205, 120, 30, 40, "+", { tone: "text" }), b("two", 320, 120, 150, 110, "2", { s: "each order", tone: "warn", at: 2.4 }), b("x", 428, 120, 30, 40, "×", { tone: "text", at: 5 }), b("many", 530, 120, 150, 110, "5,000", { s: "orders", tone: "warn", at: 5.1 })], tally: { x: 320, y: 295, from: 1, to: 10001, t: "trips for one page", tone: "bad", at: 6.9 } } },
  ] },
  "slow.try": { before: [{ say: "Now move time forward. Drag the slider, and watch both pages as the shop grows." }], after: [
    { say: "Nobody broke this page. The shop did well, and the page could not keep up. This kind of bug arrives on your best day.", frame: { nodes: [b("m1", 100, 290, 70, 20, "", { tone: "bad" }), b("m2", 190, 270, 70, 60, "", { tone: "bad", at: 0.9 }), b("m3", 280, 235, 70, 130, "", { tone: "bad", at: 1.8 }), b("m4", 370, 175, 70, 250, "", { tone: "bad", at: 2.7 }), b("n1", 540, 292, 70, 16, "", { tone: "good", at: 4.3 }), b("l1", 235, 340, 320, 40, "Old page, month by month", { tone: "text" }), b("l2", 540, 340, 150, 40, "New page", { tone: "text", at: 4.3 })] } },
  ] },
  "slow.why": { before: [{ say: "This is what the team shipped. Red lines are gone, green lines are new. What did they change, and what problem was each change solving? Tell me in your own words." }], after: [
    { say: "So now the page walks to the storeroom with a list. Two trips, however many orders there are.", frame: orders({ wires: [{ a: "page", b: "db", bend: -60, t: "50 orders", run: true, both: true, tone: "good" }, { a: "page", b: "db", bend: 60, t: "all their items", run: true, both: true, tone: "good", at: 4.4 }], tally: { x: 320, y: 345, to: 2, t: "trips", tone: "good", at: 4.5 } }) },
    { say: "And the index is like labels on the shelves. The database goes straight to the right box, and skips the rest.", frame: { nodes: [b("db", 110, 200, 160, 120, "Database", { icon: "db", tone: "teal" }), ...["Monday", "Tuesday", "Today"].map((t, i) => b(`sh${i}`, 470, 90 + i * 110, 220, 80, t, { icon: "box", tone: i === 2 ? "good" as const : "plain" as const, at: 1.5 + i * 0.4 }))], wires: [{ a: "db", b: "sh2", run: true, tone: "good", at: 4.5 }] } },
  ] },
  "slow.deeper": { before: [{ say: "One more level down. The new page asks for orders before a certain time, not for page two or page three. New orders arrive every minute on launch night. What would go wrong with page numbers?" }], after: [
    { say: "Here is page one, and here is page two.", frame: { nodes: [b("win1", 320, 140, 400, 104, "", { tone: "ghost" }), b("win2", 320, 260, 400, 104, "", { tone: "ghost" }), b("t1", 60, 140, 90, 40, "Page 1", { tone: "text" }), b("t2", 60, 260, 90, 40, "Page 2", { tone: "text" }), b("g1", 320, 140, 360, 74, "Orders 100 to 91", { tone: "teal" }), b("g2", 320, 260, 360, 74, "Orders 90 to 81", { tone: "plain", at: 2.3 })] } },
    { say: "Now ten new orders arrive, and everything slides down. Page two shows you orders you have already seen. A time does not slide.", frame: { nodes: [b("win1", 320, 140, 400, 104, "", { tone: "ghost" }), b("win2", 320, 260, 400, 104, "", { tone: "ghost" }), b("t1", 60, 140, 90, 40, "Page 1", { tone: "text" }), b("t2", 60, 260, 90, 40, "Page 2", { tone: "text" }), b("g1", 320, 260, 360, 74, "Orders 100 to 91", { tone: "bad" }), b("g2", 320, 370, 360, 50, "Orders 90 to 81", { tone: "plain" }), b("g0", 320, 140, 360, 74, "10 new orders", { tone: "good" }), b("again", 565, 260, 80, 40, "again!", { tone: "text", at: 6.6 })] } },
  ] },

  "lastpair.spot": { before: [
    { say: "Second case. Size 42, one pair left. Two people tap Buy in the same second, and both see Order confirmed. Every test passed.", frame: buyers({ s: "Confirmed", tone: "good" }, { s: "Confirmed", tone: "good" }, "1 pair", { wires: [{ a: "A", b: "stock", run: true }, { a: "B", b: "stock", run: true }] }) },
    { say: "This function runs when someone taps Buy. Two problems are hiding in it. Tap the lines." },
  ], after: [{ say: "You have both of them. Keep those lines in mind." }] },
  "lastpair.quiz": { before: [{ say: "Someone on the team has an idea. Run this same code on three servers, so checkout is faster. What happens to overselling?" }], after: [
    { if: "right", say: "Yes, it gets worse. Here is why." }, { if: "wrong", say: "No, it gets worse. This one matters tomorrow, so look closely." },
    { say: "Between reading the stock and writing it back, there is a small gap. More servers means more buyers standing in that gap at the same moment. Adding servers never closes it.", frame: { nodes: [b("s1", 110, 80, 150, 90, "Server 1", { icon: "server" }), b("s2", 110, 200, 150, 90, "Server 2", { icon: "server", at: 5.8 }), b("s3", 110, 320, 150, 90, "Server 3", { icon: "server", at: 6.3 }), b("gap", 335, 200, 110, 330, "The gap", { tone: "bad", at: 4 }), b("stock", 540, 200, 150, 140, "1 pair", { icon: "db", tone: "teal" })], wires: [{ a: "s1", b: "stock", run: true, tone: "bad" }, { a: "s2", b: "stock", run: true, tone: "bad", at: 5.8 }, { a: "s3", b: "stock", run: true, tone: "bad", at: 6.3 }] } },
  ] },
  "lastpair.try": { before: [{ say: "Your turn to break it. You control both buyers, one step at a time. Sell the last pair twice." }], after: [
    { say: "Here is how it goes wrong. Buyer A reads the stock and sees one. Buyer B reads it too, and also sees one.", frame: buyers({ s: "Sees 1", tone: "warn" }, { s: "Sees 1", tone: "warn" }, "1 pair", { wires: [{ a: "stock", b: "A", t: "1", run: true, at: 4.0 }, { a: "stock", b: "B", t: "1", run: true, at: 7.6 }] }) },
    { say: "Both of them think they have it, and both write zero. One pair, two confirmed orders, and one very angry phone call.", frame: buyers({ s: "Confirmed", tone: "bad" }, { s: "Confirmed", tone: "bad" }, "0 pairs", { wires: [{ a: "A", b: "stock", t: "write 0", run: true, tone: "bad" }, { a: "B", b: "stock", t: "write 0", run: true, tone: "bad", at: 3.4 }] }, { tone: "bad" }) },
  ] },
  "lastpair.why": { before: [{ say: "This is what the team shipped. What is different about when the stock is checked, and why does that matter?" }], after: [
    { say: "Think of a person at the counter, holding the last box. You do not ask if there is a pair, walk away, and come back later. You ask, and they hand it to you. One step.", frame: buyers({ s: "Has the box", tone: "good" }, { s: "Sold out", tone: "plain", at: 12.9 }, "Counter", { wires: [{ a: "A", b: "stock", t: "ask and take", run: true, both: true, tone: "good" }, { a: "B", b: "stock", t: "too late", at: 12.9 }] }, { s: "One at a time", icon: "store" }) },
  ] },
  "lastpair.deeper": { before: [{ say: "Another developer wanted to keep the old code and add a lock inside the app, so only one checkout runs at a time. Why might the team have said no?" }], after: [
    { say: "A lock inside the app lives on one server. The next server has its own lock, and knows nothing about the first. The row in the database is the one place they all share.", frame: { nodes: [b("s1", 120, 80, 180, 100, "Server 1", { s: "own lock", icon: "lock", tone: "warn" }), b("s2", 120, 200, 180, 100, "Server 2", { s: "own lock", icon: "lock", tone: "warn", at: 4 }), b("s3", 120, 320, 180, 100, "Server 3", { s: "own lock", icon: "lock", tone: "warn", at: 4.6 }), b("stock", 510, 200, 180, 150, "One row", { s: "shared by all", icon: "db", tone: "good", at: 8.4 })], wires: [{ a: "s1", b: "stock", run: true, at: 9.8 }, { a: "s2", b: "stock", run: true, at: 9.8 }, { a: "s3", b: "stock", run: true, at: 9.8 }] } },
  ] },

  "twice.spot": { before: [
    { say: "Last case. A buyer sends a screenshot. One order, two charges of 95 dinars. The payment company says both requests came from us.", frame: pay({ wires: [{ a: "us", b: "bank", bend: -60, t: "95 JOD", run: true, tone: "bad", at: 4.6 }, { a: "us", b: "bank", bend: 60, t: "95 JOD", run: true, tone: "bad", at: 5.1 }], tally: { x: 320, y: 345, to: 190, t: "JOD taken", tone: "bad", at: 6 } }) },
    { say: "This is the code that takes the money. Find two problems in it. Tap the lines." },
  ], after: [{ say: "That is enough to see the shape of it. Hold on to those lines." }] },
  "twice.quiz": { before: [
    { say: "The fix sends a key with every charge. Think of it as a name tag for the purchase.", frame: pay({ nodes: [b("us", 125, 200, 170, 130, "Rasif", { icon: "store", tone: "teal" }), b("bank", 515, 200, 180, 130, "Payments", { icon: "card" }), b("tag", 320, 110, 150, 80, "order 8841", { icon: "key", tone: "warn", at: 1 })], wires: [{ a: "us", b: "bank", run: true }] }) },
    { say: "Now a teammate moves that key inside the loop, and makes a new random one for every attempt. What happens when a reply gets lost?" },
  ], after: [
    { if: "right", say: "Exactly. The buyer can pay twice again." }, { if: "wrong", say: "Not quite. The buyer can pay twice again." },
    { say: "A new tag means a new purchase. So the tag has to belong to the order, and stay the same on every attempt.", frame: { nodes: [b("t1", 140, 110, 200, 90, "tag 7f2", { s: "first try", icon: "key", tone: "bad" }), b("t2", 140, 290, 200, 90, "tag c91", { s: "second try", icon: "key", tone: "bad" }), b("u1", 500, 110, 220, 90, "order 8841", { s: "first try", icon: "key", tone: "good", at: 4.3 }), b("u2", 500, 290, 220, 90, "order 8841", { s: "second try", icon: "key", tone: "good", at: 5.6 }), b("v1", 140, 200, 200, 40, "two purchases", { tone: "text" }), b("v2", 500, 200, 200, 40, "one purchase", { tone: "text", at: 7 })] } },
  ] },
  "twice.try": { before: [{ say: "You decide where the connection breaks. Find the break that costs the buyer 190 dinars." }], after: [
    { say: "The nasty one is the lost reply. The money moved. The answer got lost on the way back. Our code heard nothing, and charged again.", frame: pay({ wires: [{ a: "us", b: "bank", bend: -60, t: "charge 95", run: true }, { a: "bank", b: "us", bend: -60, t: "reply lost", cut: true, tone: "bad", at: 4.4 }], tally: { x: 320, y: 355, from: 95, to: 190, t: "JOD taken", tone: "bad", at: 8.5 } }, { s: "charged", tone: "warn" }) },
  ] },
  "twice.why": { before: [{ say: "Here is the fix. What does it do that the old code did not, and how does it stop the second charge?" }], after: [
    { say: "Silence does not mean no. With the same tag on both tries, the payment company says: I know this one, here is your first receipt.", frame: pay({ wires: [{ a: "us", b: "bank", bend: -60, t: "same tag", run: true, tone: "good" }, { a: "bank", b: "us", bend: -60, t: "first receipt", run: true, tone: "good", at: 8.9 }], tally: { x: 320, y: 355, to: 95, t: "JOD taken", tone: "good", at: 9.4 } }, { s: "I know this one", tone: "good" }) },
  ] },
  "twice.deeper": { before: [{ say: "The new code waits longer after each failure, and adds a small random amount. Picture 500 buyers whose payments fail in the same second. Why does that wait matter?" }], after: [
    { say: "If all 500 wait the same time, they come back together and knock it over again. A little randomness turns that wall into a stream.", frame: { nodes: [b("wall", 130, 185, 60, 230, "500", { tone: "bad" }), ...[46, 62, 54, 66, 50, 58].map((h, i) => b(`st${i}`, 325 + i * 52, 300 - h / 2, 40, h, "", { tone: "good" as const, at: 7 + i * 0.25 })), b("l1", 130, 340, 220, 40, "Same wait", { tone: "text" }), b("l2", 455, 340, 260, 40, "Random wait", { tone: "text", at: 7 })] } },
  ] },

  "lab.tune": { before: [
    { say: "You have seen what breaks. Now you decide. Next launch, 11,000 requests arrive in the first minute, and most of them are bots.", frame: { nodes: [b("crowd", 110, 200, 160, 150, "11,000", { s: "requests", icon: "users", tone: "warn" }), b("gate", 330, 200, 120, 220, "Gate", { icon: "lock", tone: "teal", at: 2.5 }), b("shop", 540, 200, 150, 130, "Rasif", { icon: "store" })], wires: [{ a: "crowd", b: "gate", run: true }, { a: "gate", b: "shop", run: true }] } },
    { say: "Real buyers sit at home, with one internet address each. But 200 students on campus share one single address.", frame: { nodes: [b("home", 150, 110, 220, 130, "600 at home", { s: "600 addresses", icon: "home", tone: "good" }), b("campus", 150, 290, 220, 130, "200 on campus", { s: "1 address", icon: "school", tone: "good", at: 4.3 }), b("gate", 500, 200, 140, 240, "Gate", { icon: "lock", tone: "teal" })], wires: [{ a: "home", b: "gate", run: true }, { a: "campus", b: "gate", run: true, at: 4.3 }] } },
    { say: "The bots are clever. One uses a single account from 50 addresses. The other uses 400 accounts from 4 addresses.", frame: { nodes: [b("home", 150, 110, 220, 130, "1 account", { s: "50 addresses", icon: "bot", tone: "bad" }), b("campus", 150, 290, 220, 130, "400 accounts", { s: "4 addresses", icon: "bot", tone: "bad" }), b("gate", 500, 200, 140, 240, "Gate", { icon: "lock", tone: "teal" })], wires: [{ a: "home", b: "gate", run: true, tone: "bad" }, { a: "campus", b: "gate", run: true, tone: "bad" }] } },
    { say: "Set your two limits, run launch night, and look at who got hurt. Keep real buyers in, and as many bots out as you can." },
  ], after: [{ say: "Your settings are locked in. Now stand behind them." }] },
  "lab.defend": { before: [{ say: "Defend your settings to me. Who did you decide to protect, who gets hurt by your choice, and what would you watch on launch night to know you were wrong?" }], after: [
    { say: "There is no perfect gate. Every limit hurts somebody. Good engineers say who, and then they watch.", frame: { nodes: [b("g1", 115, 200, 175, 160, "Protect", { s: "real buyers", icon: "home", tone: "good" }), b("g2", 320, 200, 175, 160, "Pay a price", { s: "say who", icon: "users", tone: "warn", at: 2.7 }), b("g3", 525, 200, 175, 160, "Watch", { s: "on the night", icon: "clock", tone: "teal", at: 6.1 })] } },
  ] },
  wrap: { before: [
    { say: "That is Day 1. A loop that walked too much. A gap between asking and taking. And a silence that did not mean no.", frame: { nodes: [b("w1", 115, 200, 175, 180, "The loop", { s: "10,001 to 2", icon: "clock", tone: "good", at: 1.9 }), b("w2", 320, 200, 175, 180, "The gap", { s: "one step", icon: "box", tone: "good", at: 4.2 }), b("w3", 525, 200, 175, 180, "The silence", { s: "one key", icon: "key", tone: "good", at: 6.8 })] } },
    { say: "Tomorrow you meet the owner, who has never heard of a database. Everything you saw today is hiding in that story.", frame: three(2) },
  ] },

  // Day 3: the mentor opens each part and then stays out of the way
  limiter: { before: [{ say: "Today is yours. On Day 1 you chose the limits. Now write the code that enforces them. I can help you think, but I will not write it for you." }] },
  events: { before: [{ say: "The payment company sends us messages. Read what their guide says about them before you write anything." }] },
  incident: { before: [{ say: "Look around before you touch anything. Say what you think is wrong, and then act. Adding things does not always help." }] },
  message: { before: [{ say: "The owner is scared, and they are waiting to hear from you. Remember who you are talking to." }] },
};

// Short reactions while the student is working.
export const REACT = {
  one: "That is one of them. Keep looking.",
  shown: "Here is one. Read it again, and ask yourself why it is a problem.",
  oversold: "There it is. Two confirmed orders, one pair. Now try the same trick on the new code.",
  holds: "That holds. Real buyers get in, and most bots do not. You still let some through, and you should be able to say why.",
  locked: "Real people are locked out. Look at which group it is, and what they share.",
  bots: "Buyers are happy, and so are the bots. Which of your two limits does each bot slip past?",
};
export const spotHint = (lines: [number, number]) => `Read lines ${Math.max(1, lines[0] - 2)} to ${lines[1] + 2} slowly. What happens there when a thousand people arrive?`;

export const allLines = () => [...new Set([
  ...Object.values(STORY).flatMap(s => [...s.before, ...(s.after ?? [])]).map(l => l.say), ...Object.values(REACT),
  ...Object.values(CASE_KEY).flatMap(c => c.problems.map(p => spotHint(p.lines))),
])];
