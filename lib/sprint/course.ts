import "server-only";
import type { Block, Ink, Script, Shape } from "./types";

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
      p("d", "Every stop on this road can do three things to you. It can be slow. It can be shared, and answer somebody else at the same moment. Or it can go silent, and leave you guessing. It sounds too simple, but almost every bad night on the internet is one of those three."),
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
      p("f", "The word await is the most honest word in this file. It means: stop here until the other side answers. Two of these trips go to the database and one goes to the payment company, which we do not control at all."),
      p("g", "The number we send back is part of the answer too. 201 means created. 409 means conflict, like a pair somebody else just took. The phone only knows what we tell it, so this small agreement between the two sides has a name: the API."),
      h("h4", "The night at Rasif"),
      { id: "i", k: "case", t: "Rasif is a sneaker shop in Amman. Last month they put 180 pairs of a new shoe online at eight in the evening. The site sold about 300. Pages took nine seconds to open. Some buyers paid twice. The next launch is coming, and it is yours to fix." },
    ],
    beats: [
      { on: "a", say: "Hey. Come, sit. So today it's just you, me, and this page. We read a little, I draw a little, and you stop me whenever you want. Really. Any time." },
      { on: "a", marks: [{ on: "a", text: "It sends a request.", at: "sends a message" }], say: "Okay. First thing. When somebody taps Buy, the phone doesn't touch the shoes, right? It just sends a message. We call that a request." },
      { on: "a", marks: [{ on: "a", text: "always awake and always listening", at: "never sleeps" }], say: "And on the other side there's a program that never sleeps. It sits there, listening. That's the server." },
      { on: "b", marks: [{ on: "b", text: "the one place where the shop keeps what is true", at: "the one place" }], say: "The server has a terrible memory, honestly. So everything that matters goes into the database. It's the one place where things are true." },
      { on: "c", say: "I always think of a restaurant. You, the waiter, the kitchen. So, tell me. Your food is really late. Whose fault is it?", ask: { q: "Your food is really late. Whose fault is it, and how would you find out?", then: "From your table, you can't know. It could be the waiter, it could be the kitchen. You'd have to follow the plate and see where it stood still. That's the whole job, actually." } },
      { scene: "road", say: "Let me draw it for you. So here's the phone. And here's our server, in the middle.", draw: [{ k: "phone", id: "phone", x: 110, y: 300, w: 86, h: 150, at: "the phone" }, text(110, 405, "phone"), box("server", 390, 300, "Server", { at: "our server", ink: "teal" })] },
      { scene: "road", say: "Behind it, the database. And down here, somebody else's company. The one that takes the money.", draw: [db("db", 780, 160, "Database", { at: "the database" }), box("bank", 780, 440, "Payment company", { at: "somebody else", w: 210, ink: "amber" })] },
      { scene: "road", say: "So one tap goes like this. Phone to server. Server to database: is there a pair left? Yes. Then to the payment company: 95 dinars, please. And all the way back.", draw: [arrow("phone", "server", "buy", { at: "Phone to" }), arrow("server", "db", "a pair left?", { at: "Server to database" }), arrow("server", "bank", "95 JOD", { at: "Then to" }), go(["bank", "server", "phone"], "done", { at: "all the way", ink: "green", d: 1.8 })] },
      { scene: "road", say: "Now, look at these arrows. Each one can do three things to you. It can be slow.", draw: [text(565, 178, "slow", { at: "be slow", ink: "red", size: 34 })] },
      { scene: "road", say: "It can be busy with somebody else, in the very same second. And this one's my favourite. It can just go quiet. And you're standing there, not knowing.", draw: [text(860, 268, "shared", { at: "same second", ink: "red", size: 34 }), text(545, 432, "silent", { at: "go quiet", ink: "red", size: 34 }), { k: "ring", on: "bank", at: "not knowing", ink: "red" }] },
      { on: "e", marks: [{ on: "e", lines: [5, 5], at: "every time" }, { on: "e", lines: [8, 9], at: "waiting for" }], say: "Okay, same picture, but now it's code. See this word, await? Every time you see it, say to yourself: here, we're waiting for someone." },
      { on: "e", say: "So count them with me. How many times does this code wait for somebody else? And which one would worry you the most?", ask: { q: "How many times does this code wait for somebody else, and which one worries you the most?", then: "Three times. The last one is the one I'd lose sleep over, because it's another company. If they go quiet, we don't know if the money moved. Keep that feeling, we need it later." } },
      { on: "g", marks: [{ on: "g", text: "201 means created.", at: "201" }, { on: "g", text: "409 means conflict", at: "409" }], say: "And then a small number goes back with the answer. 201, it worked. 409, sorry, somebody was faster than you. It's a little promise between the phone and the server." },
      { on: "i", marks: [{ on: "i", text: "180 pairs", at: "180" }, { on: "i", text: "about 300", at: "300" }], say: "And this is our shop. 180 pairs, and they sold about 300. Slow, shared, silent. All in one night. Below there are two questions for you. Take your time, and call me if you want to think out loud." },
    ],
  },

  slow: {
    blocks: [
      h("h1", "Every question is a walk"),
      p("a", "Asking the database costs a trip. The question itself may take one thousandth of a second. What you really pay for is the walk there and back, again and again. So the first rule of a fast page is not clever code. It is fewer trips."),
      like("b", "You are making tea for ten friends. You can walk to the shop once and buy ten tea bags. Or you can walk ten times and buy one each time. The tea is the same. Your evening is not."),
      code("c", "party/tea.js", `const friends = await db.query("SELECT * FROM friends");

for (const f of friends) {
  f.tea = await db.queryOne(
    "SELECT * FROM tea WHERE friend_id = $1", [f.id]
  );
}`),
      p("d", "The most common slow page in the world looks like this: a loop with a question inside it. One question gets the list, then one more for every row. Engineers call it the N plus one problem. With ten friends nobody notices. With five thousand, the page dies, and nobody has changed a line."),
      code("e", "party/tea.js, one trip", `const friends = await db.query(\`
  SELECT f.name, t.kind
  FROM friends f
  JOIN tea t ON t.friend_id = f.id\`);`),
      h("h2", "Finding one row in a million"),
      p("f", "The second cost is the search. Without help, the database reads the table from the first row to the last, every time. An index is a sorted list it keeps on the side, like the pages at the back of a book. It jumps straight to the right place. It is not free: every new row now has to be written twice, once in the table and once in the index."),
      h("h3", "Only take what you will show"),
      p("g", "Nobody reads five thousand orders on one screen. Ask for fifty, and offer the next fifty when someone wants them. One careful detail: say where the next fifty start by naming the last order you saw, and not by counting pages. You will find out why."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "the walk there and back", at: "the walking" }], say: "Okay, so, databases are fast. Really fast. The question is almost nothing. What hurts is the walking. There and back, there and back." },
      { on: "b", say: "Imagine it. You're making tea for ten friends, and you walk to the shop ten times. One tea bag each time. You'd never do that, right?", marks: [{ on: "b", text: "walk ten times and buy one each time", at: "ten times" }] },
      { on: "c", marks: [{ on: "c", lines: [1, 1], at: "gets the friends" }, { on: "c", lines: [3, 7], at: "goes back" }], say: "But look here. This line gets the friends. Good. And then, for every friend, it goes back to the database and asks again." },
      { scene: "walk", say: "Let me draw that. Our page is here, and the database is over there.", draw: [box("page", 170, 260, "Page", { at: "Our page", ink: "teal" }), db("db", 780, 260, "Database", { at: "the database" })] },
      { scene: "walk", say: "First trip: give me the friends. Fine. Now one for the first friend. One for the second. The third. You see where this goes?", draw: [arrow("page", "db", "who is coming?", { at: "First trip", bend: -90 }), arrow("page", "db", "tea 1", { at: "the first friend", bend: -30, ink: "red" }), arrow("page", "db", "tea 2", { at: "the second", bend: 30, ink: "red" }), arrow("page", "db", "tea 3", { at: "The third", bend: 90, ink: "red" })] },
      { scene: "walk", say: "Ten friends, eleven trips. That's nothing. But put five thousand in there, and it's five thousand and one. Same code. Nobody touched it.", draw: [{ k: "count", x: 475, y: 500, from: 11, to: 5001, t: "trips", at: "put five", ink: "red" }] },
      { on: "e", say: "So what would you do instead? Don't worry about the syntax. Just tell me, how would you say it to the shop?", ask: { q: "How would you get all the tea with fewer trips? Say it in your own words.", then: "Yeah. Ten tea bags, please. One sentence, one trip. In code we call that a join: we ask for the friends and their tea together, and the database puts them side by side for us." } },
      { on: "f", marks: [{ on: "f", text: "reads the table from the first row to the last", at: "from the top" }], say: "Second thing. How does the database find one order? If you don't help it, it starts from the top, and reads every single row. Every time." },
      { scene: "index", say: "Like this. A long, long list, and it goes down one by one. Is it you? No. Is it you? No.", draw: [text(230, 60, "orders", { size: 30, at: "A long" }), { k: "dots", id: "rows", x: 230, y: 310, cols: 1, n: 14, gap: 32, at: "long list", ink: "ink" }, { k: "line", pts: [[320, 96], [320, 300], [320, 520]], at: "one by one", ink: "red", d: 2.4 }, text(405, 310, "reads all", { ink: "red", at: "No. Is" })] },
      { scene: "index", say: "An index is a small sorted list on the side. Like the back of a book. You look up the name, and you jump.", draw: [box("ix", 720, 300, "sorted list", { at: "small sorted", ink: "teal", w: 200, h: 260 }), text(720, 465, "index", { ink: "teal", at: "on the side" }), arrow("ix", "rows", "jump", { at: "you jump", ink: "green", bend: 60 })] },
      { on: "f", marks: [{ on: "f", text: "every new row now has to be written twice", at: "write it twice" }], say: "But nothing is free. Every new order, now you write it twice. So if somebody tells you, let's just put an index on everything... what do you say?", ask: { q: "Somebody says: let us put an index on everything. What do you say?", then: "Right. Every index makes reading faster and writing a little slower. On launch night we write a lot. So you add the ones your questions really need, and you leave the rest." } },
      { on: "g", marks: [{ on: "g", text: "naming the last order you saw", at: "the last one" }], say: "Last bit. Never load more than you'll show. Fifty is plenty. And when you ask for the next fifty, you say: after the last one I saw. Why not page two? Hmm. That one's yours to figure out." },
      { on: "g", say: "Okay. Below is the real page from Rasif. The one that takes nine seconds. There's something in there you've just seen. Go and find it." },
    ],
  },

  lastpair: {
    blocks: [
      h("h1", "A thousand cashiers, one shelf"),
      p("a", "A shop with one cashier never sells the same box twice. A website has a thousand cashiers, and they all look at the same shelf at the same time. When two of them act on the same number, and the result depends on who was a little faster, we have a race condition."),
      like("b", "Two friends share one bank card with 50 dinars on it. They are in two different shops. In the same second, both check the balance. Both see 50. Both buy something for 50. And here is the strange part: each of them did everything right."),
      h("h2", "The shape to look for"),
      p("c", "Read, then decide, then write. Between the read and the write there is a gap. It may be a few thousandths of a second. On a quiet day nobody falls into it. On launch night, somebody does every time."),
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
      p("g", "This works because every server asks the same database, and the database lets only one of them through at a time. Whatever you keep inside one server, the other servers cannot see."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "a thousand cashiers", at: "a thousand" }], say: "This is my favourite one. Imagine a shop with one cashier. Easy. Now imagine a thousand cashiers, and one shelf. All looking at it together." },
      { on: "b", say: "Or, okay, closer to home. You and your friend share a card. There's 50 dinars on it. You're in different shops. You both check, in the same second. What do you both see?", ask: { q: "You both check the card in the same second. What do you both see, and what happens next?", then: "You both see 50. So you both pay. And nobody did anything wrong! That's what makes these bugs so annoying. Everybody checked, and it still broke." } },
      { on: "c", marks: [{ on: "c", text: "Read, then decide, then write.", at: "read, decide" }, { on: "c", text: "there is a gap", at: "a little gap" }], say: "So learn this shape. Read, decide, write. And in between there's a little gap. That gap is where the money falls through." },
      { scene: "race", say: "Let me slow it down. One seat left in the cinema. And two people, A and B.", draw: [{ k: "db", id: "seat", x: 480, y: 300, w: 170, h: 150, t: "1 seat", at: "One seat" }, person("A", 130, 160, "A", { at: "A and" }), person("B", 830, 160, "B", { at: "B." })] },
      { scene: "race", say: "A asks: is it free? Yes. And before A does anything, B asks the same thing. Is it free? Yes, too. Because it is!", draw: [arrow("A", "seat", "free?", { at: "is it free", bend: -40 }), text(130, 290, "sees: free", { at: "Yes. And", ink: "green" }), arrow("B", "seat", "free?", { at: "B asks", bend: 40 }), text(830, 290, "sees: free", { at: "Yes, too", ink: "green" })] },
      { scene: "race", say: "Now A takes it. And B takes it. Two happy people, one chair. You don't want to be the one standing at that door.", draw: [arrow("A", "seat", "take it", { at: "A takes", bend: 60, ink: "red" }), arrow("B", "seat", "take it", { at: "B takes", bend: -60, ink: "red" }), { k: "count", x: 480, y: 500, from: 1, to: 2, t: "tickets, 1 chair", at: "Two happy", ink: "red" }] },
      { on: "d", marks: [{ on: "d", lines: [1, 3], at: "Here it reads" }, { on: "d", lines: [6, 6], at: "here it writes" }], say: "And in code it looks so innocent. Here it reads. And down here it writes. Every test you run alone on your laptop will pass." },
      { on: "d", say: "So why does it pass on your laptop, and break on launch night? What's different?", ask: { q: "Why does this pass every test on your laptop, and break on launch night?", then: "On your laptop you're alone. There's nobody else to fall into the gap with you. The bug was there the whole time, it was only waiting for company." } },
      { scene: "one", say: "The fix is kind of beautiful. We don't ask first. We say one sentence: give me the seat, if it's still free.", draw: [{ k: "db", id: "seat", x: 480, y: 240, w: 170, h: 150, t: "1 seat", at: 0.2 }, person("A", 130, 240, "A"), person("B", 830, 240, "B"), arrow("A", "seat", "mine, if free", { at: "give me", ink: "teal" })] },
      { scene: "one", say: "A gets it. And B says the very same sentence, a moment later, and the database says: sorry, zero rows. No gap. Nobody can stand in the middle.", draw: [text(130, 370, "1 row", { at: "A gets it", ink: "green", size: 30 }), arrow("B", "seat", "mine, if free", { at: "B says", ink: "teal" }), text(830, 370, "0 rows", { at: "zero rows", ink: "red", size: 30 }), text(480, 440, "one step, no gap", { at: "No gap", size: 34, ink: "teal" })] },
      { on: "f", marks: [{ on: "f", lines: [2, 3], at: "right there" }], say: "And there it is in code. The question and the taking, together, right there. That word you'll hear for it is atomic. It just means, you can't cut it in half." },
      { on: "g", marks: [{ on: "g", text: "Whatever you keep inside one server, the other servers cannot see.", at: "one server" }], say: "One more thing, and keep it somewhere safe. What lives inside one server, the others can't see. Okay. Now go break the real checkout. You're allowed to enjoy it." },
    ],
  },

  twice: {
    blocks: [
      h("h1", "Three endings, not two"),
      p("a", "When you call another company, there are three possible endings. It worked. It failed. Or you never heard back. The third one is the dangerous one, because silence looks like failure, and often it is not."),
      p("b", "If you try again after silence, you might do the thing twice. If you do not try again, you might never do it. The way out is to make trying again safe. Something you can repeat without changing the result is called idempotent. It is an ugly word for a kind idea."),
      like("c", "You press the button for the lift. Nothing lights up, so you press it again. The lift still comes once. Now imagine a button that sends you a new lift every time you press it, and a bill for each one."),
      code("d", "sms/send.js", `// the reply gets lost, so we send again
await sms.send({ to: phone, text: code });
await sms.send({ to: phone, text: code });              // two messages

// the same, but every message has a name
await sms.send({ to: phone, text: code }, { messageId });
await sms.send({ to: phone, text: code }, { messageId }); // still one`),
      h("h2", "When they call you"),
      p("e", "Some answers come late. The payment company then calls your server when it knows more. That call is a webhook. Their promise is honest and a little scary: we will tell you at least once, and maybe not in order. So the same news can arrive twice, and old news can arrive after new news. Your code has to stay calm about both."),
      h("h3", "Try again, but gently"),
      p("f", "When something fails for a moment, trying again is good. Trying again a hundred times in one second is not. Wait a little, then a little longer each time, and add some luck to the timing. And some failures should never be tried again. A card that was refused will be refused again."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "Or you never heard back.", at: "nothing. No answer" }], say: "Okay. You send a message to a friend: are you coming tonight? They say yes. Or they say no. Or... nothing. No answer. Those are three different things, right?" },
      { on: "a", marks: [{ on: "a", text: "silence looks like failure", at: "think it's a no" }], say: "And we're bad at the third one. We hear nothing, and we think it's a no. Code does exactly the same." },
      { scene: "pay", say: "So look. Here's our shop. Here's the payment company. We say: charge 95 dinars. And they do it! The money moves.", draw: [box("shop", 180, 290, "Rasif", { at: "our shop", ink: "teal" }), box("bank", 760, 290, "Payment company", { at: "the payment", w: 220 }), arrow("shop", "bank", "charge 95", { at: "charge 95", bend: -80 }), text(760, 400, "charged", { at: "money moves", ink: "green", size: 30 })] },
      { scene: "pay", say: "But the answer gets lost on the way back. We're sitting here, and we hear nothing. What would you do? You're the code. Quick, no perfect answer needed.", draw: [arrow("bank", "shop", "done!", { at: "gets lost", bend: -80, dash: true, ink: "red", id: "lost" }), text(470, 452, "lost", { at: "hear nothing", ink: "red", size: 34 })], ask: { q: "You sent the charge and heard nothing back. What do you do?", then: "If you try again, maybe they pay twice. If you give up, maybe they paid and get no shoes. Both hurt. So the trick isn't choosing. It's making the second try harmless." } },
      { scene: "pay", say: "This is what our code did. It tried again. And the company thinks: oh, a new customer, how nice. Another 95.", draw: [arrow("shop", "bank", "charge 95", { at: "tried again", bend: -160, ink: "red" }), { k: "count", x: 760, y: 500, from: 95, to: 190, t: "JOD", at: "Another", ink: "red" }] },
      { on: "c", say: "Think of the button for the lift. You press it five times, one lift comes. That's what we want a payment to feel like." , marks: [{ on: "c", text: "The lift still comes once.", at: "one lift" }] },
      { scene: "key", say: "So we give the purchase a name. A tag. Order 8841. And we write that name on every try.", draw: [box("shop", 180, 260, "Rasif", { at: 0.2, ink: "teal" }), box("bank", 760, 260, "Payment company", { w: 220 }), arrow("shop", "bank", "95, order 8841", { at: "Order 8841", bend: -80 }), arrow("shop", "bank", "95, order 8841", { at: "every try", bend: 80 })] },
      { scene: "key", say: "Second time, they look at the name, and they go: ah, I know this one. Here's your receipt from before. One charge. Try as often as you like.", draw: [{ k: "ring", on: "bank", at: "I know", ink: "green" }, { k: "count", x: 470, y: 470, from: 0, to: 95, t: "JOD, once", at: "One charge", ink: "green" }] },
      { on: "b", marks: [{ on: "b", text: "make trying again safe", at: "safe to repeat" }], say: "The word for that is idempotent. Horrible word. It only means: safe to repeat. So here's one for you. Is adding one to a counter safe to repeat? And setting it to five?", ask: { q: "Is adding one to a counter safe to repeat? What about setting it to five?", then: "Setting it to five, you can do that all day, it stays five. Adding one, every repeat changes it. When you see plus or minus next to something that can be retried, that's when you get careful." } },
      { on: "e", marks: [{ on: "e", text: "at least once, and maybe not in order", at: "at least once" }], say: "And sometimes they call us. That's a webhook. They promise to tell us at least once. Read that again. At least once. So maybe twice. And maybe in the wrong order." },
      { on: "f", marks: [{ on: "f", text: "a little longer each time", at: "a bit longer" }], say: "Last one. When you try again, be gentle. Wait a bit, then a bit longer. You wouldn't ring somebody's doorbell a hundred times in a minute." },
      { on: "f", say: "Alright. Somebody at Rasif paid twice for one pair of shoes. The code that did it is right below. You know enough to find out how." },
    ],
  },

  lab: {
    blocks: [
      h("h1", "You cannot stop the knocking"),
      p("a", "Some visitors are not people. A bot is a program that can send three thousand requests while you read this line. You cannot stop it from knocking. You can decide how often each visitor may knock. That is a rate limit: at most so many requests, for each key, in a stretch of time."),
      p("b", "The hard word in that sentence is key. Who is one visitor? You can count by account. You can count by internet address. Each choice is wrong about somebody. One person can own many accounts, and a whole dormitory can share one address."),
      like("c", "A bakery puts up a sign: two breads for each person. Good. Then somebody comes back in four different hats. So the bakery changes it: two breads for each family. And now the family of nine goes home hungry."),
      h("h2", "Say no, kindly and early"),
      code("d", "login/limit.js", `const key = \`login:\${account.id}\`;

if (!(await limiter.allow(key))) {
  return res.status(429).json({
    message: "Too many tries. Wait a minute.",
  });
}

// only now do the expensive work
await checkPassword(account, req.body.password);`),
      p("e", "429 means: slow down. Two details matter here. The check comes first, before any expensive work, because a refused visitor should cost you almost nothing. And the message is kind, because sometimes the one you stop is a real person in a hurry."),
      h("h3", "Count in one place"),
      p("f", "There is one more trap. If the shop runs three servers and each one counts alone, every visitor gets the limit three times. The count has to live in one place that all the servers ask."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "You cannot stop it from knocking.", at: "can't stop them" }], say: "So, bots. Little programs that never get tired. You can't stop them from knocking on your door. Forget that. But you can decide how often you open." },
      { on: "c", say: "I love this bakery. Two breads each. Then a guy comes back in a different hat. And another hat. What would you do, if you were the baker?", ask: { q: "Two breads each, and somebody keeps coming back in a different hat. What would you do, and who might it hurt?", then: "Whatever you choose, somebody gets hurt. Count families, and the big family is hungry. Count faces, and the man with the hats wins. There's no perfect rule. You choose who you're protecting, and you say it out loud." } },
      { on: "b", marks: [{ on: "b", text: "Who is one visitor?", at: "who is one" }], say: "So the real question is never how many. It's who. Who is one visitor?" },
      { scene: "gate", say: "Let me draw the door. This is our gate, and the shop is behind it.", draw: [{ k: "box", id: "gate", x: 520, y: 300, w: 70, h: 420, t: "", at: "our gate", ink: "teal" }, text(520, 62, "gate", { ink: "teal", size: 30 }), box("shop", 800, 300, "Shop", { at: "the shop" })] },
      { scene: "gate", say: "Here's a student at home. One person, one address. Easy. And here's a whole dormitory. Two hundred people, and from outside they all look like one.", draw: [person("home", 150, 110, "home", { at: "at home" }), arrow("home", "gate", "1 address", { at: "one address", ink: "green" }), { k: "dots", id: "dorm", x: 130, y: 300, cols: 6, n: 18, gap: 24, at: "whole dorm", ink: "ink" }, text(130, 372, "dormitory", { size: 24 }), arrow("dorm", "gate", "also 1 address", { at: "look like one", ink: "green" })] },
      { scene: "gate", say: "And this one's the bot. One machine with four hundred names. If you count names, it walks right through.", draw: [box("bot", 130, 490, "bot", { at: "the bot", w: 120, h: 80, ink: "red" }), arrow("bot", "gate", "400 accounts", { at: "four hundred", ink: "red" }), go(["bot", "gate", "shop"], "hi", { at: "walks right", ink: "red", d: 1.8 })] },
      { on: "d", marks: [{ on: "d", lines: [3, 7], at: "comes first" }, { on: "d", lines: [10, 10], at: "the heavy work" }], say: "Now in code. Look at the order. Saying no comes first. The heavy work is down here. Why do you think that matters, when three thousand requests come in?", ask: { q: "Why does the check come before the expensive work?", then: "Because saying no should be cheap. If you do all the work and then refuse, the bot already won. It never needed to get in. It only needed to make you tired." } },
      { scene: "count", say: "And one trap, before you play. We have three servers. The limit is five. Each one counts on its own little paper.", draw: [box("s1", 480, 110, "Server 1", { at: "three servers" }), box("s2", 480, 300, "Server 2"), box("s3", 480, 490, "Server 3"), person("v", 130, 300, "visitor"), text(680, 110, "5", { size: 44, at: "own little", ink: "amber" }), text(680, 300, "5", { size: 44, ink: "amber" }), text(680, 490, "5", { size: 44, ink: "amber" })] },
      { scene: "count", say: "So how many does the visitor get? Not five. Fifteen. Every server is honest, and the total is wrong. So we count in one shared place.", draw: [arrow("v", "s1", "", { at: "does the visitor" }), arrow("v", "s2", ""), arrow("v", "s3", ""), { k: "count", x: 830, y: 300, from: 5, to: 15, t: "let in", at: "Fifteen", ink: "red" }] },
      { on: "f", say: "Okay, now you hold the keys. Below, you set the limits and run a launch night. Try to let the real people in. All of them. Then come and defend it to me." },
    ],
  },

  line: {
    blocks: [
      h("h1", "Calm is a design"),
      p("a", "A shop that is quiet all month and full for five minutes does not need to be big. It needs to stay calm. There are three calm tools: a queue, a cache, and knowing which door is the narrow one."),
      h("h2", "A queue"),
      p("b", "A queue is a line for work. Work arrives as fast as it likes, and leaves at a speed the next stop can take. Nobody is refused, but somebody waits. So you owe them the truth: we have your order, we are on it, this is not finished yet."),
      like("c", "A pharmacy with paper numbers. Forty people walk in together and nobody pushes, because everyone is holding a number. The pharmacist still serves one person at a time."),
      h("h3", "A cache"),
      p("d", "A cache is a copy kept close by. If ten thousand people look at the same photo, ask the database once and hand out the copy. The price is age. A copy can be old. For a photo that is fine. For the number of pairs left, it is a lie."),
      code("e", "product/page.js", `const photo = cache.get(id) ?? (await loadPhoto(id));

const { stock } = await db.queryOne(
  "SELECT stock FROM sizes WHERE id = $1", [sizeId]
);`),
      h("h4", "The narrow door"),
      p("f", "Adding servers is like adding waiters. It helps when the waiters were the problem. If the kitchen is full, more waiters only shout louder. A database accepts a limited number of connections, and every server you add opens more of them. So before you add anything, find the narrow door."),
    ],
    beats: [
      { on: "a", marks: [{ on: "a", text: "It needs to stay calm.", at: "to stay calm" }], say: "Last page. You made it. So, our shop is quiet all month, and then it goes crazy for five minutes. It doesn't need to be huge. It needs to stay calm." },
      { on: "c", say: "Picture the pharmacy, the one with the paper numbers. Forty people come in at once. Nobody's fighting. Why not?", ask: { q: "Forty people arrive at once and nobody fights. Why not?", then: "Because they're holding a number. They know they're counted, so they can wait. The line didn't make the pharmacist faster. It made the waiting okay. That's a queue." } },
      { scene: "queue", say: "So we do the same with orders. They come in here, all at once, like a wave.", draw: [{ k: "dots", id: "wave", x: 120, y: 300, cols: 5, n: 40, gap: 26, at: "come in here", ink: "red" }, text(120, 440, "all at once", { ink: "red" })] },
      { scene: "queue", say: "Then they stand in a line. And they leave the line slowly, one after the other, as fast as the next company can take them.", draw: [{ k: "box", id: "q", x: 470, y: 300, w: 300, h: 80, t: "", at: "in a line", ink: "teal" }, { k: "dots", id: "inq", x: 470, y: 300, cols: 9, n: 9, gap: 30, ink: "teal" }, text(470, 232, "the queue", { ink: "teal", size: 30 }), arrow("wave", "q", ""), box("next", 810, 300, "Next stop", { at: "leave the line", w: 160 }), arrow("q", "next", "steady", { ink: "green" }), go(["q", "next"], "1", { at: "one after", ink: "green" })] },
      { on: "b", marks: [{ on: "b", text: "you owe them the truth", at: "the truth" }], say: "But careful. Somebody is waiting now, and you owe them the truth. What would you write on the screen while they wait?", ask: { q: "Their order is in the line. What do you write on the screen?", then: "Something true and small. We have your order, we're working on it, we'll tell you. What you never write is paid, before it's paid. That's how trust breaks." } },
      { on: "d", marks: [{ on: "d", text: "The price is age.", at: "can be old" }], say: "Tool number two, the cache. It's just a copy you keep close. Fast, cheap, wonderful. But a copy can be old." },
      { on: "e", say: "So here, the photo comes from the copy, and the stock comes fresh. Why would I be scared of doing both from the copy?", marks: [{ on: "e", lines: [1, 1], at: "the photo" }, { on: "e", lines: [3, 5], at: "the stock" }], ask: { q: "Why not take the stock number from the copy too?", then: "An old photo hurts nobody. An old number sells shoes that are already gone. So before you keep a copy of anything, ask how wrong it's allowed to be." } },
      { scene: "door", say: "And the last one. People always say, just add servers. Okay. Here's one server, talking to the database.", draw: [box("w1", 220, 300, "Server 1", { at: "one server" }), db("db", 760, 300, "Database", { at: "the database", h: 190 }), arrow("w1", "db", "", {})] },
      { scene: "door", say: "Add another. And another. Every one of them wants its own seat at the database. And there are only so many seats.", draw: [box("w2", 220, 110, "Server 2", { at: "another. And" }), arrow("w2", "db", ""), box("w3", 220, 490, "Server 3", { at: "And another" }), arrow("w3", "db", ""), { k: "ring", on: "db", at: "so many seats", ink: "red" }, text(760, 460, "full", { ink: "red", size: 36 })] },
      { on: "f", marks: [{ on: "f", text: "find the narrow door", at: "the narrow door" }], say: "So more waiters, same kitchen. It can even get worse. Before you add anything, you look for the narrow door. Always." },
      { on: "f", say: "That's it. That's all the theory I have for you. Do the last three below, and then... tomorrow you meet the owner. And they've never heard any of these words." },
    ],
  },
};

// Little sounds a person makes while they think. Played the moment a question is sent.
export const THINKING = ["Hmm. Okay.", "Mm, let me think.", "Right, okay.", "Ah. Good one, wait."];
export const DAY2_INTRO: Script[] = [
  { scene: "intro", say: "Hey, welcome back. So yesterday was you and me, and a lot of drawing. Today there's a real person with a real problem.", draw: [person("you", 130, 290, "you", { at: "you and me" }), person("owner", 420, 290, "the owner", { at: "real person", ink: "teal" })] },
  { scene: "intro", say: "First you talk to the owner of Rasif. They'll tell you what hurts. They won't tell you what matters, because they don't know. So you ask.", draw: [arrow("you", "owner", "ask", { at: "you talk", bend: -50 }), text(420, 420, "what hurts", { at: "what hurts", ink: "red" })] },
  { scene: "intro", say: "While you talk, your notebook fills up. From that, you make your first solution. Alone. It doesn't have to be pretty.", draw: [box("sol", 690, 290, "your solution", { at: "first solution", ink: "amber", w: 170 }), arrow("owner", "sol", "notes", { at: "Alone", ink: "amber" })] },
  { scene: "intro", say: "Then you bring it to your team, and you argue a bit, nicely, and you try to break it. Everything you need, you saw yesterday. Ready?", draw: [{ k: "dots", id: "team", x: 885, y: 290, cols: 2, n: 4, gap: 34, at: "your team", ink: "green" }, text(885, 360, "team"), text(690, 420, "try to break it", { at: "try to break", ink: "red" })] },
];
// The owner opens the call: who they are, what they want, and what happened.
export const OWNER_OPENING = [
  "Hi! Hi, can you hear me? Good. So, I'm the owner of Rasif. We sell sneakers, here in Amman. I started with one shelf, and now I have a website that makes me lose sleep.",
  "What I want is simple. When a new shoe comes out, people come, they buy, they're happy. That's it. That's my whole dream.",
  "But last month, we did a launch. 180 pairs. And the website sold about 300! And it was so slow, people were shouting at me on Instagram. And some of them say they paid two times.",
  "I'm not a computer person. So please, ask me anything, but ask me in normal words, okay?",
];
export const courseLines = () => [...new Set([...Object.values(COURSE).flatMap(c => c.beats.map(b => b.say)), ...THINKING, ...DAY2_INTRO.map(b => b.say)])];
