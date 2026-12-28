import "server-only";
import type { Block, CaseId, Ink, Script, Shape, Sketch } from "./types";

// Day 1: six pages, and what the mentor says and draws about them. Server only, so the replies
// prepared for each question stay out of the browser. After changing a spoken line: npm run voice.

const h = (id: string, t: string): Block => ({ id, k: "h", t });
const p = (id: string, t: string): Block => ({ id, k: "p", t });
const like = (id: string, t: string): Block => ({ id, k: "like", t });
const code = (id: string, file: string, t: string): Block => ({ id, k: "code", file, t });
type Opt = { at?: string | number; d?: number; ink?: Ink; w?: number; h?: number; bend?: number; dash?: boolean; size?: number; left?: boolean; id?: string };
const box = (id: string, x: number, y: number, t: string, o: Opt = {}): Shape => ({ k: "box", id, x, y, w: 180, h: 110, t, ...o });
const db = (id: string, x: number, y: number, t = "Database", o: Opt = {}): Shape => ({ k: "db", id, x, y, w: 160, h: 150, t, ...o });
const person = (id: string, x: number, y: number, t: string, o: Opt = {}): Shape => ({ k: "person", id, x, y, t, ...o });
const text = (x: number, y: number, t: string, o: Opt = {}): Shape => ({ k: "text", x, y, t, ...o });
const arrow = (a: string, b: string, t = "", o: Opt = {}): Shape => ({ k: "arrow", a, b, t, ...o });
const go = (path: string[], t = "", o: Opt = {}): Shape => ({ k: "go", path, t, ...o });

export const COURSE: Record<string, { blocks: Block[]; beats: Script[] }> = {
  road: {
    blocks: [
      h("h1", "One tap, four stops"),
      p("a", "When a buyer taps Buy, the phone does not touch the shelf with the shoes. It sends a request. A request is a small message that says who you are and what you want. It travels over the internet to a program that is always awake and always listening. We call that program the server."),
      p("b", "The server does not remember much by itself. For that it has a database: the one place where the shop keeps what is true. How many pairs are left, who ordered what, who has paid. The server asks the database, waits for the answer, and then decides what to tell the buyer."),
      like("c", "Think of a restaurant. You do not walk into the kitchen. You tell the waiter, the waiter tells the kitchen, and the waiter comes back with your plate. The phone is you. The server is the waiter. The database is the kitchen."),
      h("h2", "Three ways a stop can go wrong"),
      p("d", "Every stop on this road can do three things to you. It can be slow. It can be shared, and answer somebody else at the same moment. Or it can go silent, and leave you guessing."),
      h("h3", "The code behind the tap"),
      code("e", "checkout/buy.js", `// POST /buy
async function buy(req, res) {
  const { productId, size, card } = req.body;

  const held = await reserve(productId, size);
  if (!held.ok) return res.status(409).json({ message: "Sold out" });

  const order = await createOrder(req.user, productId, size);
  await pay(order, card);

  res.status(201).json({ order: order.id });
}`),
      p("f", "The word await means: this function stops here until the other side answers. Each await in this function is one trip to somebody else."),
      p("g", "The number we send back is part of the answer too. 201 means created. 409 means conflict, like a pair somebody else just took. The phone only knows what we tell it, so this small agreement between the two sides has a name: the API."),
      h("h4", "The night at Rasif"),
      { id: "i", k: "case", t: "Rasif is a sneaker shop in Amman. Last month they put 180 pairs of a new shoe online at eight in the evening. The site sold about 300. Pages took nine seconds to open. Some buyers paid twice. The next launch is coming, and it is yours to fix." },
    ],
    beats: [
      { on: "a", say: "Good to have you here. I'll be your mentor for these three days, and we'll be working on an online sneaker shop. Before we fix anything, I want you to see how one order travels through it. Stop me whenever something isn't clear. That's what I'm here for." },
      { on: "a", marks: [{ on: "a", text: "It sends a request.", at: "sends a message" }], say: "When somebody taps Buy, the phone can't touch the stock itself. It sends a message that says who they are and what they want. That message is called a request." },
      { on: "a", marks: [{ on: "a", text: "always awake and always listening", at: "day and night" }], say: "On the other side, a program is waiting for messages like that, day and night. That's the server. It reads the request, and it decides what should happen." },
      { on: "b", marks: [{ on: "b", text: "the one place where the shop keeps what is true", at: "the one place" }], say: "To decide, the server needs facts, and it gets them from the database. That's the one place where the shop keeps them. How many pairs are left, who ordered, who has paid." },
      { on: "c", say: "A restaurant works in a similar way. You talk to the waiter, and the waiter talks to the kitchen. So here's a question for you. Your food is forty minutes late. Whose fault is it, and how would you find out?", ask: { q: "Your food is forty minutes late. Whose fault is it, and how would you find out?", then: "You can't tell from your table. It could be the waiter, or the kitchen, or an order that was never written down. You'd have to follow the order and see where it stopped. Finding a slow page is the same work." } },
      { scene: "road", say: "Let me draw the path. This is the phone, and this is our server in the middle.", draw: [{ k: "phone", id: "phone", x: 110, y: 300, w: 86, h: 150, at: "the phone" }, text(110, 405, "phone"), box("server", 390, 300, "Server", { at: "our server", ink: "teal" })] },
      { scene: "road", say: "Behind it is the database. And down here is another company, the one that charges the card. We don't run it, so when it has a bad day, we can only wait or work around it.", draw: [db("db", 780, 160, "Database", { at: "the database" }), box("bank", 780, 440, "Payment company", { at: "another company", w: 210, ink: "amber" })] },
      { scene: "road", say: "Now follow one order. The phone asks the server to buy. The server asks the database if a pair is left. Then it asks the payment company to charge 95 dinars. When that's done, the answer goes back to the phone.", draw: [arrow("phone", "server", "buy", { at: "phone asks" }), arrow("server", "db", "a pair left?", { at: "asks the database" }), arrow("server", "bank", "95 JOD", { at: "payment company" }), go(["bank", "server", "phone"], "done", { at: "goes back", ink: "green", d: 1.8 })] },
      { scene: "road", say: "Every arrow here can go wrong in three ways. The first one is that it can be slow.", draw: [text(565, 178, "slow", { at: "be slow", ink: "red", size: 34 })] },
      { scene: "road", say: "It can also be shared, so somebody else is using the same thing in the same second. And it can go silent. You asked, nothing came back, and you don't know if it happened or not. That last one is the hardest to handle.", draw: [text(860, 268, "shared", { at: "be shared", ink: "red", size: 34 }), text(545, 432, "silent", { at: "go silent", ink: "red", size: 34 }), { k: "ring", on: "bank", at: "don't know", ink: "red" }] },
      { on: "e", marks: [{ on: "e", lines: [5, 5], at: "the word await" }, { on: "e", lines: [8, 9], at: "Each time" }], say: "This is the same path as code. Look for the word await. Each time you see it, this order waits there until somebody else answers. The server can work on other orders in the meantime." },
      { on: "e", say: "Read it from top to bottom and count the waits. Then tell me which one you would worry about most, and why.", ask: { q: "How many times does this code wait, and which wait would you worry about most?", then: "There are three. I'd worry most about the payment. The first two go to our own database, and we can look inside it. The payment goes to another company. If they go silent, we don't know whether the money moved." } },
      { on: "g", marks: [{ on: "g", text: "201 means created.", at: "201" }, { on: "g", text: "409 means conflict", at: "409" }], say: "The server also sends a number with its answer. 201 means the order was created. 409 means there was a conflict. Here, somebody else took the last pair first. The phone and the server have to agree on what these mean, and that agreement is part of the API." },
      { on: "e", marks: [{ on: "e", lines: [5, 5], at: "three waits" }, { on: "e", lines: [8, 9], at: "three waits" }], say: "Look at these three waits once more, because you'll write your first code about them. An order was slow, and nobody knows which wait it was. First you tell me in your own words how you'd find out. Then you write it, in a few small lines, and I'll be right next to you." },
      { on: "i", marks: [{ on: "i", text: "180 pairs", at: "180" }, { on: "i", text: "about 300", at: "300" }], say: "And this is the shop you'll be working on. They had 180 pairs, they sold about 300, and pages took nine seconds to open. Below are two short questions about the path we just followed, and then your first lines of code. Work through them, and talk to me if you get stuck." },
    ],
  },

  slow: {
    blocks: [
      h("h1", "Every question is a walk"),
      p("a", "Asking the database costs a trip. The question itself may take one thousandth of a second. What you really pay for is the walk there and back, again and again. So the first way to make a page faster is to make fewer trips."),
      like("b", "You are making tea for ten friends. You can walk to the shop once and buy ten tea bags. Or you can walk ten times and buy one each time. The tea is the same, and one way takes ten times as long."),
      code("c", "party/tea.js", `const friends = await db.query("SELECT * FROM friends");

for (const f of friends) {
  f.tea = await db.queryOne(
    "SELECT * FROM tea WHERE friend_id = $1", [f.id]
  );
}`),
      p("d", "Many slow pages look like this: a loop with a question inside it. One question gets the list, then one more for every row. Engineers call it the N plus one problem. With ten friends nobody notices. With five thousand rows the page becomes too slow to use, and nobody has changed a line."),
      { ...code("e", "party/tea.js, one trip", `const friends = await db.query(\`
  SELECT f.name, t.kind
  FROM friends f
  JOIN tea t ON t.friend_id = f.id\`);`), from: 7 },
      h("h2", "Finding one row in a million"),
      p("f", "The second cost is the search. Without help, the database reads the table from the first row to the last, every time. An index is a sorted list it keeps on the side, like the pages at the back of a book. It jumps straight to the right place. It is not free: every new row now has to be written twice, once in the table and once in the index."),
      h("h3", "Only take what you will show"),
      p("g", "Nobody reads five thousand orders on one screen. Ask for fifty, and offer the next fifty when someone wants them. One careful detail: say where the next fifty start by naming the last order you saw, and not by counting pages. You will find out why in the last exercise."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "the walk there and back", at: "the trip" }], say: "Let's start with slow pages, because many of them have the same cause. A database can answer a simple question in about a thousandth of a second. What adds up is the trip there and back, when the code makes it again and again." },
      { on: "b", say: "Say you're making tea for ten friends, and you walk to the shop ten times, for one tea bag each time. You'd never do that. In code it happens a lot, because the walking is hard to see.", marks: [{ on: "b", text: "walk ten times and buy one each time", at: "ten times" }] },
      { on: "c", marks: [{ on: "c", lines: [1, 1], at: "gets the list" }, { on: "c", lines: [3, 7], at: "inside the loop" }], say: "Here's what it looks like. The first line gets the list of friends. Then, inside the loop, the code goes back to the database for every single friend." },
      { scene: "walk", say: "Let me draw the trips. This is our page, and the database is over here.", draw: [box("page", 170, 260, "Page", { at: "our page", ink: "teal" }), db("db", 780, 260, "Database", { at: "the database" })] },
      { scene: "walk", say: "One trip brings the list. Then there's a trip for the first friend, one for the second, and one for the third. It goes on like that until the list ends.", draw: [arrow("page", "db", "who is coming?", { at: "One trip", bend: -90 }), arrow("page", "db", "tea 1", { at: "the first friend", bend: -30, ink: "red" }), arrow("page", "db", "tea 2", { at: "the second", bend: 30, ink: "red" }), arrow("page", "db", "tea 3", { at: "the third", bend: 90, ink: "red" })] },
      { scene: "walk", say: "For ten friends that's eleven trips, and nobody notices. For five thousand friends it's five thousand and one. The code is still the same. There's just more data in it now. People call this the N plus one problem.", draw: [{ k: "count", x: 475, y: 500, from: 11, to: 5001, t: "trips", at: "For five", ink: "red" }] },
      { on: "c", say: "Now think about how you'd fix it. Forget the syntax for a moment and use plain words. What would you ask the database for, so that one trip is enough?", ask: { q: "What would you ask the database for, so that one trip is enough? Plain words are fine.", then: "You ask for everything in one sentence: my friends, together with the tea each of them drinks. In SQL that's a join. The database matches the two lists and sends back one answer." } },
      { on: "e", marks: [{ on: "e", lines: [2, 4], at: "one query" }], say: "And this is that sentence in SQL. It's one query. It names both tables, and the last line tells the database which tea belongs to which friend." },
      { on: "f", marks: [{ on: "f", text: "reads the table from the first row to the last", at: "row by row" }], say: "The second cost is the search itself. Without help, the database may read the whole table, row by row, until it has what you asked for." },
      { scene: "index", say: "Picture the orders as one long list. To find the orders of one customer, the database checks the rows one by one. With a million rows, that's a million checks.", draw: [text(230, 60, "orders", { size: 30, at: "the orders" }), { k: "dots", id: "rows", x: 230, y: 310, cols: 1, n: 14, gap: 32, at: "long list", ink: "ink" }, { k: "line", pts: [[320, 96], [320, 300], [320, 520]], at: "one by one", ink: "red", d: 2.4 }, text(405, 310, "reads all", { ink: "red", at: "million checks" })] },
      { scene: "index", say: "An index is a second list that's kept in order. You look up the value you want, it tells you where the row is, and you go straight there. The index at the back of a book works the same way.", draw: [box("ix", 720, 300, "sorted list", { at: "second list", ink: "teal", w: 200, h: 260 }), text(720, 465, "index", { ink: "teal", at: "kept in order" }), arrow("ix", "rows", "jump", { at: "go straight", ink: "green", bend: 60 })] },
      { on: "f", marks: [{ on: "f", text: "every new row now has to be written twice", at: "to the index" }], say: "An index has a price. Every new order is written to the table, and then to the index as well. So suppose someone on your team says: let's put an index on every column. What would you answer?", ask: { q: "Someone on your team wants an index on every column. What would you answer?", then: "I'd ask which searches are slow. Each index makes some reads faster and makes every new row a little slower to save, and on a launch night we save a lot of rows. So add an index for a search you know you need, and be able to say which one it is." } },
      { on: "g", marks: [{ on: "g", text: "naming the last order you saw", at: "the last order" }], say: "One more habit. Load only what you're going to show. Fifty orders are enough for a screen. For the next fifty, ask for the ones that come after the last order you saw. You could also ask for page two, but that causes a problem. I'd like you to find that one yourself, a bit later." },
      { on: "c", marks: [{ on: "c", lines: [4, 6], at: "the question inside" }], say: "Today you'll also write a page like this yourself, the fast version. So look at the slow one again. This is the part that matters, the question inside the loop. Whenever you see one there, stop, and ask yourself if a single question could bring everything." },
      { on: "g", say: "Below is the staff page from Rasif, the one that takes nine seconds. We'll read it together first. Then you tell me where the time goes." },
    ],
  },

  lastpair: {
    blocks: [
      h("h1", "A thousand cashiers, one shelf"),
      p("a", "A shop with one cashier never sells the same box twice. A website has a thousand cashiers, and they all look at the same shelf at the same time. When two of them act on the same number, and the result depends on who was a little faster, we have a race condition."),
      like("b", "Two friends share one bank card with 50 dinars on it. They are in two different shops. In the same second, both check the balance, and both want to buy something for 50."),
      h("h2", "The shape to look for"),
      p("c", "Read, then decide, then write. Between the read and the write there is a gap. It may be a few thousandths of a second."),
      code("d", "cinema/seat.js", `const seat = await db.queryOne(
  "SELECT taken FROM seats WHERE id = $1", [id]
);

if (!seat.taken) {
  await db.query("UPDATE seats SET taken = true WHERE id = $1", [id]);
}`),
      h("h3", "Close the gap"),
      p("e", "The cure is to make looking and taking one single step that nobody can enter. We call a step like that atomic. The database can do it for you. Put the condition inside the update, then ask how many rows changed. One row means the seat is yours. Zero means somebody was faster."),
      code("f", "cinema/seat.js, one step", `const mine = await db.query(\`
  UPDATE seats SET taken = true
  WHERE id = $1 AND taken = false
  RETURNING id\`, [id]);

if (mine.length === 0) return "Somebody was faster";`),
      p("g", "This works because every server asks the same database, and the database lets only one of them change the same row at a time. Whatever you keep inside one server, the other servers cannot see."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "a thousand cashiers", at: "a thousand" }], say: "This next bug passes the tests, and it still sells shoes you don't have. With one cashier, a shop can't sell the same box twice. A website is more like a thousand cashiers in front of one shelf, all working at the same time." },
      { on: "b", say: "Here's a small version of it. You and a friend share a bank card with 50 dinars on it. You're in different shops, and in the same second you both check the balance. You both want to spend 50, and nobody checks again. What does each of you see, and what happens next?", ask: { q: "You both check the card in the same second, and nobody checks again. What does each of you see, and what happens next?", then: "You both see 50, so you both pay, and the card has paid out a hundred. Neither of you did anything careless. The balance was correct when you looked at it. By the time you paid, it was out of date." } },
      { on: "c", marks: [{ on: "c", text: "Read, then decide, then write.", at: "read a value" }, { on: "c", text: "there is a gap", at: "there's a gap" }], say: "The pattern has three steps. You read a value, you decide something, and you write the result. Between the read and the write there's a gap, and in that gap somebody else can change the value." },
      { scene: "race", say: "Let me slow it down. A cinema has one seat left, and two people want it. I'll call them A and B.", draw: [{ k: "db", id: "seat", x: 480, y: 300, w: 170, h: 150, t: "1 seat", at: "one seat" }, person("A", 130, 160, "A", { at: "them A" }), person("B", 830, 160, "B", { at: "and B" })] },
      { scene: "race", say: "A asks if the seat is free, and the answer is yes. Before A takes it, B asks the same question. The answer is still yes, because nobody has taken it yet.", draw: [arrow("A", "seat", "free?", { at: "A asks", bend: -40 }), text(130, 290, "sees: free", { at: "answer is yes", ink: "green" }), arrow("B", "seat", "free?", { at: "B asks", bend: 40 }), text(830, 290, "sees: free", { at: "still yes", ink: "green" })] },
      { scene: "race", say: "Then A takes the seat. And B takes the seat. The database does what it's told both times, and now two people have a ticket for one chair. This is called a race condition.", draw: [arrow("A", "seat", "take it", { at: "A takes the", bend: 60, ink: "red" }), arrow("B", "seat", "take it", { at: "B takes", bend: -60, ink: "red" }), { k: "count", x: 480, y: 500, from: 1, to: 2, t: "tickets, 1 chair", at: "two people", ink: "red" }] },
      { on: "d", marks: [{ on: "d", lines: [1, 3], at: "The first query" }, { on: "d", lines: [6, 6], at: "the second one" }], say: "Here is that pattern in code. The first query reads the seat. Further down, the second one writes it. Each line looks fine by itself. When I review code like this, I ask what could happen between the two." },
      { on: "d", say: "If you test this on your laptop, it passes every time. On launch night it fails. What's different?", ask: { q: "This passes every test on your laptop and fails on launch night. What's different?", then: "On your laptop you're the only user, so nothing ever happens inside the gap. On launch night there are thousands of requests, and sooner or later two of them meet there. The bug was in the code the whole time. A test with one user can't show it." } },
      { scene: "one", say: "The fix is to stop asking first. You send one instruction: take this seat, but only if it's still free.", draw: [{ k: "db", id: "seat", x: 480, y: 240, w: 170, h: 150, t: "1 seat", at: 0.2 }, person("A", 130, 240, "A"), person("B", 830, 240, "B"), arrow("A", "seat", "take it, if free", { at: "take this", ink: "teal" })] },
      { scene: "one", say: "A sends it, and one row changes. B sends the same instruction at almost the same moment. The database makes B wait until buyer A is finished. Then it checks again for buyer B, finds the seat taken, and changes zero rows. Between the check and the change, there's no gap left.", draw: [text(130, 370, "1 row", { at: "one row", ink: "green", size: 30 }), arrow("B", "seat", "take it, if free", { at: "B sends", ink: "teal" }), text(830, 370, "0 rows", { at: "zero rows", ink: "red", size: 30 }), text(480, 440, "one step, no gap", { at: "no gap", size: 34, ink: "teal" })] },
      { on: "f", marks: [{ on: "f", lines: [2, 3], at: "in one statement" }], say: "This is how you write it. The condition and the change are in one statement, and the database treats it as a single step. A step like that is called atomic, which means nobody can see it half done." },
      { on: "g", marks: [{ on: "g", text: "Whatever you keep inside one server, the other servers cannot see.", at: "one server" }], say: "Remember one more thing, because it comes back later today. If you keep something inside one server, the other servers can't see it. This fix works because all of them use the same database." },
      { on: "f", marks: [{ on: "f", lines: [2, 4], at: "these three lines" }], say: "Keep these three lines in mind, because you'll write something like them yourself. The change and the condition stand together, and the database tells you which rows it changed. We'll do it for the shoes, in four small steps." },
      { on: "g", say: "Next is the real checkout code from Rasif. I'll take you through it line by line. After that, you tell me what can go wrong." },
    ],
  },

  twice: {
    blocks: [
      h("h1", "Three possible endings"),
      p("a", "When you call another company, there are three possible endings. It worked. It failed. Or you never heard back. The third one is the dangerous one, because silence looks like failure, and often it is not."),
      p("b", "If you try again after silence, you might make things worse. If you stop, that might be wrong too. The way out is to make trying again safe. Something you can repeat without changing the result is called idempotent. You will see this word in most payment guides."),
      like("c", "You press the button for the lift. Nothing lights up, so you press it again. The lift still comes once. Now imagine a button that sends you a new lift every time you press it, and a bill for each one."),
      code("d", "sms/send.js", `// the reply gets lost, so we send again
await sms.send({ to: phone, text: code });
await sms.send({ to: phone, text: code });              // two messages

// the same, but every message has a name
await sms.send({ to: phone, text: code }, { messageId });
await sms.send({ to: phone, text: code }, { messageId }); // still one`),
      h("h2", "When they call you"),
      p("e", "Some answers come late. The payment company then calls your server when it knows more. That call is a webhook. Their promise is: we will tell you at least once, and maybe not in order. So the same news can arrive twice, and old news can arrive after new news. Your code has to handle both."),
      h("h3", "Try again, but gently"),
      p("f", "When something fails for a moment, trying again is good. Trying again a hundred times in one second is not. Wait a little, then a little longer each time, and add a small random amount to the wait. And some failures should never be tried again. A card that was refused a second ago will most likely be refused again."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "Or you never heard back.", at: "you hear nothing" }], say: "That was the stock. Next is the payment, and I go more slowly with this part, because a mistake here takes real money from somebody. When your code calls another company, it can end in three ways. It worked. It failed. Or you hear nothing at all." },
      { on: "a", marks: [{ on: "a", text: "silence looks like failure", at: "no answer means" }], say: "Think of texting a friend: are you coming tonight? If nothing comes back, you don't know. Maybe they never saw it. Maybe they answered, and the answer didn't reach you. Code is in the same position, and a lot of code assumes that no answer means no." },
      { scene: "pay", say: "This is our shop, and this is the payment company. We ask them to charge 95 dinars. They do it, and the money moves.", draw: [box("shop", 180, 290, "Rasif", { at: "our shop", ink: "teal" }), box("bank", 760, 290, "Payment company", { at: "the payment", w: 220 }), arrow("shop", "bank", "charge 95", { at: "charge 95", bend: -80 }), text(760, 400, "charged", { at: "money moves", ink: "green", size: 30 })] },
      { scene: "pay", say: "Then their answer gets lost on the way back. On our side, it looks like nothing happened. Imagine you're the code. What do you do now, and what could go wrong with that?", draw: [arrow("bank", "shop", "done!", { at: "gets lost", bend: -80, dash: true, ink: "red", id: "lost" }), text(470, 452, "lost", { at: "nothing happened", ink: "red", size: 34 })], ask: { q: "You sent the charge and heard nothing back. What do you do, and what could go wrong with that?", then: "If you charge again, the buyer may pay twice. If you give up, they may have paid and get no shoes. Both are bad. So we need a way to try again that can't do any harm." } },
      { scene: "pay", say: "Suppose we simply try again. The payment company sees a second request for 95, and nothing in it says that it's the same purchase. So it charges the card again.", draw: [arrow("shop", "bank", "charge 95", { at: "try again", bend: -160, ink: "red" }), { k: "count", x: 760, y: 500, from: 95, to: 190, t: "JOD", at: "charges the card", ink: "red" }] },
      { on: "c", say: "Now think of the button for a lift. You can press it five times, and only one lift comes. The first press did the work, and the others changed nothing. We want a payment to behave like that.", marks: [{ on: "c", text: "The lift still comes once.", at: "one lift" }] },
      { scene: "key", say: "So we give the purchase a name. This is order 8841. Every time we try to charge it, we send that same name.", draw: [box("shop", 180, 260, "Rasif", { at: 0.2, ink: "teal" }), box("bank", 760, 260, "Payment company", { w: 220 }), arrow("shop", "bank", "95, order 8841", { at: "order 8841", bend: -80 }), arrow("shop", "bank", "95, order 8841", { at: "Every time", bend: 80 })] },
      { scene: "key", say: "On the second try, the payment company recognises the name. It doesn't charge the card. It sends us the receipt from the first time. That's one charge, however many times we ask.", draw: [{ k: "ring", on: "bank", at: "recognises the name", ink: "green" }, { k: "count", x: 470, y: 470, from: 0, to: 95, t: "JOD, once", at: "one charge", ink: "green" }] },
      { on: "b", marks: [{ on: "b", text: "make trying again safe", at: "you can repeat" }], say: "An action you can repeat without changing the result is called idempotent. You'll see that word in most payment guides. Let's check that it's clear. Is adding one to a counter safe to repeat? And what about setting the counter to five?", ask: { q: "Is adding one to a counter safe to repeat? What about setting it to five?", then: "Setting it to five is safe. Do it ten times and it's still five. Adding one isn't, because the number changes with every repeat. So when some code might run twice, look for the lines that add or subtract. Those are the ones to protect." } },
      { on: "e", marks: [{ on: "e", text: "at least once, and maybe not in order", at: "at least once" }], say: "Sometimes the payment company calls us, to say what happened to a payment. That's called a webhook. They promise to tell us at least once, so it can also be twice. And the messages can arrive in the wrong order. Your code has to handle both." },
      { on: "f", marks: [{ on: "f", text: "a little longer each time", at: "longer each time" }], say: "When you do try again, do it slowly. Wait a little, and wait longer each time, so a service in trouble gets the chance to recover. And some errors aren't worth a second try. If the bank has just refused the card, asking again a second later won't help." },
      { on: "d", marks: [{ on: "d", lines: [6, 7], at: "the name in it" }], say: "You'll write this one yourself too. It's a short function that asks for the money, and asks again when nobody answers. The part that matters is the name in it. Here, every message has its own name. Think about what should have a name when it's about money." },
      { on: "f", say: "A buyer at Rasif was charged twice for one pair. The code that did it is below. We'll go through it together, and then you tell me which lines allowed it to happen." },
    ],
  },

  lab: {
    blocks: [
      h("h1", "Who may come in, and how often"),
      p("a", "Some visitors are not people. A bot is a program that can send three thousand requests while you read this line. You cannot stop it from knocking. You can decide how often each visitor may knock. That is a rate limit: at most so many requests, for each key, in a stretch of time."),
      p("b", "The hard word in that sentence is key. Who is one visitor? You can count by account. You can count by internet address. Each choice is wrong about somebody. One person can own many accounts, and a whole dormitory can share one address."),
      like("c", "A bakery puts up a sign: two breads for each person. Then somebody comes back in four different hats, and gets two more breads each time."),
      h("h2", "Say no, kindly and early"),
      code("d", "login/limit.js", `const key = \`login:\${account.id}\`;

if (!(await limiter.allow(key))) {
  return res.status(429).json({
    message: "Too many tries. Wait a minute.",
  });
}

await checkPassword(account, req.body.password);`),
      p("e", "429 means: slow down. Look at the order of the lines in this code. And notice that the message is kind, because sometimes the one you stop is a real person in a hurry."),
      h("h3", "Count in one place"),
      p("f", "There is one more trap. If the shop runs three servers and each one counts alone, every visitor gets the limit three times. The count has to live in one place that all the servers ask."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "You cannot stop it from knocking.", at: "can't stop" }], say: "On a launch night, part of the traffic isn't people. It's bots, small programs that can send thousands of requests a minute. You can't stop them from sending. You can decide how many requests you accept from each visitor." },
      { on: "c", say: "Look at the bakery on the page. The sign says two breads for each person, and one man keeps coming back in a different hat. What rule would you make, and who could it hurt?", ask: { q: "One man keeps coming back in a different hat. What rule would you make, and who could it hurt?", then: "Every rule has a cost here. If you count hats, the man gets extra each time he changes his. If you count families, a big family goes home without enough. So you decide who you want to protect most, and you know what that decision costs." } },
      { on: "b", marks: [{ on: "b", text: "Who is one visitor?", at: "who counts as" }], say: "Choosing the number is the easy part of a rate limit. The harder question is who counts as one visitor." },
      { scene: "gate", say: "Let me draw it. This is our gate. Every request has to pass it before it reaches the shop.", draw: [{ k: "box", id: "gate", x: 520, y: 300, w: 70, h: 420, t: "", at: "our gate", ink: "teal" }, text(520, 62, "gate", { ink: "teal", size: 30 }), box("shop", 800, 300, "Shop", { at: "the shop" })] },
      { scene: "gate", say: "Here's a student at home, with one internet address. That's easy to count. And this is a dormitory with two hundred students. They share one connection, so to us they look like one address too.", draw: [person("home", 150, 110, "home", { at: "at home" }), arrow("home", "gate", "1 address", { at: "one internet", ink: "green" }), { k: "dots", id: "dorm", x: 130, y: 300, cols: 6, n: 18, gap: 24, at: "a dormitory", ink: "ink" }, text(130, 372, "dormitory", { size: 24 }), arrow("dorm", "gate", "also 1 address", { at: "look like one", ink: "green" })] },
      { scene: "gate", say: "And this is a bot. It's one machine that uses four hundred accounts. If you only count accounts, it gets the full limit four hundred times.", draw: [box("bot", 130, 490, "bot", { at: "a bot", w: 120, h: 80, ink: "red" }), arrow("bot", "gate", "400 accounts", { at: "four hundred", ink: "red" }), go(["bot", "gate", "shop"], "hi", { at: "it gets", ink: "red", d: 1.8 })] },
      { on: "d", marks: [{ on: "d", lines: [3, 7], at: "comes first" }, { on: "d", lines: [9, 9], at: "expensive work" }], say: "In the code, look at the order of things. The check for the limit comes first, and the expensive work comes after it. Now three thousand requests arrive at once. Why does that order matter?", ask: { q: "Three thousand requests arrive at once. Why does the limit check come before the expensive work?", then: "Because refusing has to be cheap. If you check the password first and refuse afterwards, the server has already done the heavy work three thousand times. A bot doesn't have to get in to slow you down." } },
      { scene: "count", say: "There's a trap here, and I want you to see it before you start. We run three servers, and the limit is five requests. Each server keeps its own count.", draw: [box("s1", 480, 110, "Server 1", { at: "three servers" }), box("s2", 480, 300, "Server 2"), box("s3", 480, 490, "Server 3"), person("v", 130, 300, "visitor"), text(680, 110, "5", { size: 44, at: "its own count", ink: "amber" }), text(680, 300, "5", { size: 44, ink: "amber" }), text(680, 490, "5", { size: 44, ink: "amber" })] },
      { scene: "count", say: "One visitor's requests are spread over all three. Each server lets five of them through, so the visitor gets fifteen. Every server followed the rule, and the limit still didn't work. So the count has to be in one place that all three can see.", draw: [arrow("v", "s1", "", { at: "spread over" }), arrow("v", "s2", ""), arrow("v", "s3", ""), { k: "count", x: 830, y: 300, from: 5, to: 15, t: "let in", at: "gets fifteen", ink: "red" }] },
      { on: "d", marks: [{ on: "d", lines: [3, 3], at: "behind this line" }], say: "At the end of this chapter, you'll write the small thing behind this line. It gets an account and a time, and it answers yes or no. For that, it has to remember who came, and how often. We'll build that memory together, in three small steps." },
      { on: "f", say: "Now you set the limits, one for accounts and one for addresses. Run a launch night below, look at who gets in and who doesn't, and adjust. When you're happy with it, explain your choice to me the way you'd explain it to a team." },
    ],
  },

  line: {
    blocks: [
      h("h1", "Staying calm in a rush"),
      p("a", "A shop that is quiet all month and full for five minutes does not need to be big. It needs to stay calm. Three things help: a queue, a cache, and knowing which part is the narrow door."),
      h("h2", "A queue"),
      p("b", "A queue is a line for work. Work arrives as fast as it likes, and leaves at a speed the next stop can take. Nobody is refused, but somebody waits. So you owe them the truth about their order."),
      like("c", "A pharmacy with paper numbers. Forty people walk in together, and each one takes a number. The pharmacist still serves one person at a time."),
      h("h3", "A cache"),
      p("d", "A cache is a copy kept close by. If ten thousand people look at the same photo, ask the database once and hand out the copy. The price is age. A copy can be old, and for some things that matters more than for others."),
      code("e", "product/page.js", `const photo = await cache.getOrLoad(id, () => loadPhoto(id));

const { stock } = await db.queryOne(
  "SELECT stock FROM sizes WHERE id = $1", [sizeId]
);`),
      h("h4", "The narrow door"),
      p("f", "Adding servers is like adding waiters. It helps when the waiters were the problem. If the kitchen is full, more waiters bring more orders to a kitchen that is already behind. A database accepts a limited number of connections, and every server you add opens more of them. So before you add anything, find the narrow door."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "It needs to stay calm.", at: "stay calm" }], say: "This is the last part for today. Think of a shop that's quiet all month, and then very busy for a few minutes. It doesn't need to be big all the time. It needs to stay calm when the rush comes, and there are three tools for that." },
      { on: "c", say: "Forty people walk into a pharmacy together. Each one takes a paper number, and nobody pushes. Why does that work?", ask: { q: "Forty people walk in together and nobody pushes. Why does that work?", then: "Everyone has a number, so they know they'll be served, and in which order. The pharmacist isn't any faster than before. But the work now reaches them at a speed one person can handle. That's what a queue does." } },
      { scene: "queue", say: "We can do the same with orders. On launch night they all arrive together, like this.", draw: [{ k: "dots", id: "wave", x: 120, y: 300, cols: 5, n: 40, gap: 26, at: "all arrive", ink: "red" }, text(120, 440, "all at once", { ink: "red" })] },
      { scene: "queue", say: "So we let them wait in a line. They leave the line one after another, at a speed the next system can handle.", draw: [{ k: "box", id: "q", x: 470, y: 300, w: 300, h: 80, t: "", at: "in a line", ink: "teal" }, { k: "dots", id: "inq", x: 470, y: 300, cols: 9, n: 9, gap: 30, ink: "teal" }, text(470, 232, "the queue", { ink: "teal", size: 30 }), arrow("wave", "q", ""), box("next", 810, 300, "Next stop", { at: "leave the line", w: 160 }), arrow("q", "next", "steady", { ink: "green" }), go(["q", "next"], "1", { at: "one after", ink: "green" })] },
      { on: "b", marks: [{ on: "b", text: "you owe them the truth", at: "be honest" }], say: "A queue means somebody is waiting, and you have to be honest with them. Say a buyer's order is in the queue, and it isn't paid yet. What would you write on their screen?", ask: { q: "Their order is in the queue and isn't paid yet. What would you write on the screen?", then: "Something short and true. We have your order, we're working on it, and we'll tell you when it's confirmed. Don't write paid or confirmed yet, because you don't know that. If the payment fails later, you've told them something false." } },
      { on: "d", marks: [{ on: "d", text: "The price is age.", at: "be old" }], say: "The second tool is a cache. It's a copy you keep close by, so you don't ask the database for the same thing thousands of times. It takes a lot of work off the database. The risk is that a copy can be old." },
      { on: "e", say: "In this code, the photo comes from the cache, and the stock number comes from the database every time. Why don't we take both from the cache?", marks: [{ on: "e", lines: [1, 1], at: "the photo" }, { on: "e", lines: [3, 5], at: "the stock" }], ask: { q: "Why don't we take the stock number from the cache too?", then: "An old photo does no harm. An old stock number tells people there are shoes when there aren't. Some shops accept that for a few seconds, and some don't. So before you cache something, ask what happens if it's wrong for a minute. The final check, when somebody buys, always goes to the database." } },
      { scene: "door", say: "The third tool is knowing where the limit is. When a site is slow, people usually say: add servers. Here's one server, and here's the database.", draw: [box("w1", 220, 300, "Server 1", { at: "one server" }), db("db", 760, 300, "Database", { at: "the database", h: 190 }), arrow("w1", "db", "", {})] },
      { scene: "door", say: "Now add a second server, and a third. Each one opens its own connections to the same database, and the database only accepts a certain number. After that it's full, and it starts refusing new ones.", draw: [box("w2", 220, 110, "Server 2", { at: "second server" }), arrow("w2", "db", ""), box("w3", 220, 490, "Server 3", { at: "a third" }), arrow("w3", "db", ""), { k: "ring", on: "db", at: "certain number", ink: "red" }, text(760, 460, "full", { ink: "red", size: 36 })] },
      { on: "f", marks: [{ on: "f", text: "find the narrow door", at: "the narrow door" }], say: "More servers help when the servers are the problem. When the database is the problem, they make it worse. So first look for the narrow door, the one part that everything else is waiting for. Engineers call it the bottleneck. Then decide what to add." },
      { on: "d", marks: [{ on: "d", text: "The price is age.", at: "how old" }], say: "Two of these tools you'll write yourself. The first is the cache. You keep the answer, and you keep the time when you got it. That time is the important part. Without it, nobody knows how old a copy is." },
      { on: "b", marks: [{ on: "b", text: "leaves at a speed the next stop can take", at: "steady speed" }], say: "The second is the line. For every payment, you work out when it may leave, so they go out at a steady speed. It's one short line of code, and it keeps everything behind it calm." },
      { on: "f", say: "That's the theory for today. It was a lot, so take your time with the exercises below. Tomorrow you'll meet the owner. They know their business very well, but they've never had to think about servers. So you'll have to find the right questions." },
    ],
  },
};

// Before the student hunts in a piece of code, the mentor reads it with them: what each part does,
// without a word about what is wrong. Then one small case to follow by hand, and hints that get
// closer one at a time. compare does the same for the old and the new version side by side.
export type Guide = {
  read: { lines: [number, number]; say: string }[];
  look: string; q: string; a: number; explain: string; sketch: Sketch;
  also: string; hints: [string, string]; compare: { old?: [number, number]; fresh?: [number, number]; say: string }[];
};
export const GUIDES: Record<CaseId, Guide> = {
  slow: {
    read: [
      { lines: [1, 2], say: "This function runs each time someone on the staff opens the orders page. Its job is to collect the orders and send them back." },
      { lines: [3, 5], say: "First it asks the database for the orders, with the newest at the top." },
      { lines: [7, 14], say: "Then it goes through them one at a time. For each order it looks up two more things, the customer and the items." },
      { lines: [16, 16], say: "At the end, everything goes back to the screen together." },
    ],
    look: "Now follow it with a small number. Say the shop only has three orders. Start at the first line and go down. Each time the code says db, that's one trip to the database. How many trips do you count?",
    q: "With three orders, how many trips to the database does this page make?", a: 7,
    explain: "Let's count it together. One trip brings the list. The first order needs two more, for the customer and the items. So do the second and the third. That's one plus six, so seven.",
    sketch: { rows: [{ title: "Three orders", boxes: ["The list", "Order 1", "Order 2", "Order 3"], arrows: ["1 trip", "2 more", "2 more"], mark: "note", note: "1 + 2 + 2 + 2 = 7" }] },
    also: "Paging by time alone can skip orders that share the same time with the last one shown. Sorting and comparing by time and id together fixes that.",
    hints: ["Look at two places: the loop, and the very first question to the database.", "In the loop, think about how often the code asks. In the first question, think about how much comes back."],
    compare: [
      { old: [7, 10], fresh: [5, 7], say: "Start with the customer. The old code looked it up inside the loop. Find where the customer's name comes from now." },
      { old: [11, 13], fresh: [12, 16], say: "Next, the items. They still have their own query. Look at how many orders that one query covers." },
      { old: [3, 5], fresh: [8, 10], say: "The old code loaded every order there is. Read the last three lines of the new query, and see what they leave out." },
      { fresh: [21, 23], say: "And these lines aren't part of the page. Somebody ran them once, in the database. Which search does each one help?" },
    ],
  },
  lastpair: {
    read: [
      { lines: [1, 2], say: "This runs when a buyer taps Buy. It's told which product they want, and which size." },
      { lines: [3, 6], say: "It asks the database how many pairs are left in that size, and keeps the answer in a variable called row." },
      { lines: [8, 8], say: "Then it checks that number. If it's above zero, there's a pair to sell." },
      { lines: [9, 13], say: "In that case it writes a new number to the database, one lower than the number it read, and tells the buyer it worked." },
      { lines: [16, 16], say: "If not, the buyer sees sold out." },
    ],
    look: "For one buyer, this is correct. So read it again with two buyers who take turns. There's one pair left. Buyer A runs the first query. Before buyer A goes any further, buyer B runs the first query too. What number does buyer B get?",
    q: "One pair is left. A has read the stock and done nothing else. What number does B read?", a: 1,
    explain: "Let's go back one step. Buyer A has only looked so far. Nothing has been written yet, so the database still says there's one pair. That means buyer B gets one as well.",
    sketch: { rows: [{ title: "What the database says", boxes: ["1 pair", "A reads 1", "B reads 1", "Still 1 pair"], arrows: ["", "", ""], mark: "note", note: "Reading does not change the number" }] },
    also: "The pair is reserved, but nothing gives it back if the payment fails later. A real shop lets a reservation run out after some minutes.",
    hints: ["Both problems are about time. The number was correct when the code read it. Is it still correct later?", "Look at what happens between reading the stock and changing it. Then look at the number the code writes back."],
    compare: [
      { old: [3, 6], say: "The old version starts by reading the stock. Look for that step in the new version." },
      { old: [8, 8], fresh: [6, 6], say: "The check used to be an if in our own code. It has moved. See who does the checking now." },
      { old: [9, 12], fresh: [5, 5], say: "The old code wrote a number it had calculated itself. Compare that with what the new line tells the database to do." },
      { fresh: [11, 13], say: "And this is how the new code finds out what happened. It counts the rows that changed." },
    ],
  },
  twice: {
    read: [
      { lines: [1, 2], say: "This function charges a card for one order. It allows itself up to three attempts." },
      { lines: [4, 7], say: "Here it asks the payment company to take the money. It sends the amount and the card." },
      { lines: [8, 9], say: "If that works, it marks the order as paid in our database and stops." },
      { lines: [10, 13], say: "If anything goes wrong in those lines, the code ends up here, and the loop starts the next attempt." },
      { lines: [15, 15], say: "After three attempts without success, it reports that the payment failed." },
    ],
    look: "Let's follow one bad case. On the first attempt, the payment company charges the card, but the reply never reaches us. Start at line 4 and follow the code from there. The second attempt works normally. How many times was the card charged?",
    q: "The first reply got lost and the second attempt worked. How many times was the card charged?", a: 2,
    explain: "Let's go through it again. The first attempt did take the money, but we never heard about it. Then the second attempt took it again. So the card was charged twice.",
    sketch: { rows: [{ title: "What we see", boxes: ["Attempt 1", "No reply", "Attempt 2", "It worked"], arrows: ["", "", ""], mark: "", note: "" }, { title: "What the bank sees", boxes: ["Charge 95", "Reply lost", "Charge 95", "190 in total"], arrows: ["", "", ""], mark: "wrong", note: "" }] },
    also: "Tapping Buy twice can still make two orders, so two keys and two charges: the key only protects our own retries. Real shops send a token from the payment company, never the raw card. If marking the order as paid fails after the charge, the buyer has paid and the shop does not know yet.",
    hints: ["Look at the catch block, and at what we send with the charge.", "In the catch block, ask what the code believes has happened. In the charge, ask how the payment company could know that two requests are for the same order."],
    compare: [
      { fresh: [2, 2], say: "There's a new line above the loop. Look at what the key is made from. Does it change between one attempt and the next?" },
      { old: [4, 7], fresh: [6, 9], say: "Now compare the two charges. One thing is new. What can the payment company do with it?" },
      { old: [10, 13], fresh: [12, 14], say: "The old catch block treated every problem the same way. The new one separates two kinds of problem." },
      { old: [15, 15], fresh: [17, 18], say: "Now compare the endings. The old code said the payment failed. Read carefully what the new code says." },
    ],
  },
};

// After a wrong prediction the mentor explains it out loud and draws it.
export const QUIZ_HELP: Record<string, { say: string; sketch: Sketch }> = {
  road: { say: "Let's follow it once more. The payment went through, so the money has moved. Then the server stopped, before it could answer. The phone never heard anything. So the buyer has paid, and all they see is an error.", sketch: { rows: [{ title: "", boxes: ["Payment company", "Server", "Phone"], arrows: ["money taken", "no answer"], mark: "wrong", note: "Paid, and nobody told the buyer" }] } },
  slow: { say: "Think back to the three orders. That was one trip for the list, and then two for each order. Now do the same with five thousand orders. One, plus two times five thousand. That's ten thousand and one.", sketch: { rows: [{ title: "3 orders", boxes: ["1 for the list", "2 for each order", "7 trips"], arrows: ["", ""], mark: "", note: "" }, { title: "5,000 orders", boxes: ["1 for the list", "2 for each order", "10,001 trips"], arrows: ["", ""], mark: "wrong", note: "The same code" }] } },
  lastpair: { say: "More servers don't close the gap. Each server still reads the stock first, and writes it later. With three servers, more buyers can be inside that gap at the same moment. So two of them are more likely to meet there.", sketch: { rows: [{ title: "Both read before either writes", boxes: ["Server 1", "Database", "Server 2"], arrows: ["reads 1", "says 1"], mark: "wrong", note: "Two buyers, one pair" }] } },
  twice: { say: "The key is how the payment company recognises a purchase. If every attempt gets a new key, every attempt looks like a new purchase. So when a reply gets lost, the second attempt charges the card again.", sketch: { rows: [{ title: "A new key each time", boxes: ["Attempt 1, key A", "Attempt 2, key B", "2 charges"], arrows: ["", ""], mark: "wrong", note: "" }, { title: "One key for the order", boxes: ["Attempt 1, key A", "Attempt 2, key A", "1 charge"], arrows: ["", ""], mark: "right", note: "" }] } },
};

export const DAY2_INTRO: Script[] = [
  { scene: "intro", say: "Welcome back. Yesterday you worked with me. Today you work with the person who has the problem.", draw: [person("you", 130, 290, "you", { at: "with me" }), person("owner", 420, 290, "the owner", { at: "the person", ink: "teal" })] },
  { scene: "intro", say: "You start with a call to the owner of Rasif. They'll tell you what hurts. They won't tell you which details matter for the design, because they don't know. You find those by asking.", draw: [arrow("you", "owner", "ask", { at: "a call", bend: -50 }), text(420, 420, "what hurts", { at: "what hurts", ink: "red" })] },
  { scene: "intro", say: "Take notes during the call. The notebook is yours, so you decide what goes in it. Afterwards, you use it to draw your first solution, on your own.", draw: [box("sol", 690, 290, "your solution", { at: "first solution", ink: "amber", w: 170 }), arrow("owner", "sol", "notes", { at: "your own", ink: "amber" })] },
  { scene: "intro", say: "Then each of you writes one part of it in code, and your team puts the parts together. That's when you see if they really fit. You can pause the call whenever you need to think, so there's no need to rush. Start when you're ready.", draw: [{ k: "dots", id: "team", x: 885, y: 290, cols: 2, n: 4, gap: 34, at: "your team", ink: "green" }, text(885, 360, "team"), text(690, 420, "do they fit?", { at: "really fit", ink: "red" })] },
];
// The owner opens the call. After this, everything they say is live.
export const OWNER_OPENING = "Hello, can you hear me? Good. I'm the owner of Rasif. We sell sneakers here in Amman. Last month we put a new shoe online, and the night went very badly. We had 180 pairs, and the website sold about 300. It was very slow, people were complaining on Instagram, and some of them say they paid twice. We have another launch coming, and I can't go through a night like that again. I'm not a technical person, so please use simple words with me. What do you need to know?";
export const courseLines = () => [...Object.values(COURSE).flatMap(c => c.beats.map(b => b.say)), ...Object.values(GUIDES).flatMap(g => [...g.read.map(r => r.say), g.look, g.explain, ...g.hints, ...g.compare.map(c => c.say)]), ...Object.values(QUIZ_HELP).map(x => x.say), ...DAY2_INTRO.map(b => b.say)];
