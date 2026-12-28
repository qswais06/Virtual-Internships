import "server-only";
import type { TrackId } from "./build";

// Day 2, the meeting. The mentor sits next to the student and slides paper notes over the table.
// Six things everybody has to know at the end, so every student can draw the simplest solution that
// works. The rest is for people who dig, and each of those opens a next step in the code.
// A note never tells a fact. It gets clearer when the same thing stays unknown: a wink, an idea, a question.
export type Doodle = "door" | "mail" | "finger" | "robot" | "crowd" | "tea" | "star" | "clock" | "card" | "ladder" | "coin" | "eyes";
export type Topic = { id: string; name: string; doodle: Doodle; notes: [string, string, string]; asks: string[]; page: string };
export const BASE: Topic[] = [
  { id: "shop_stock", name: "Where the pairs are sold", doodle: "door", notes: ["The owner keeps saying \"the shop\". Funny. Websites don't have a door.", "Real shoes, in a real room. Who else can take a pair from that shelf?", "Ask where else they sell these pairs."], asks: ["Do you sell the same pairs anywhere else?", "How does the website know how many pairs are left?"], page: "The shop in Amman sells the same pairs. Staff fix the website's number at night. That evening the shop sold 35." },
  { id: "payment_limit", name: "What the payment company allows", doodle: "mail", notes: ["Somebody else worked hard that night: the payment company. Nobody ever asks how they felt.", "I bet they wrote an email. People never read those.", "Ask what the payment company said after the launch."], asks: ["Did the payment company say anything after the launch?", "Were some payments refused that night?"], page: "The payment company takes 10 payments a second. They refused many that night." },
  { id: "double_paid", name: "Who paid twice, and why", doodle: "finger", notes: ["Paying twice for one pair. Nobody does that for fun.", "What were their fingers doing, just before?", "Ask how many paid twice, and what they did on the page."], asks: ["How many people paid twice?", "What did those people do just before they paid the second time?"], page: "23 people paid twice. The page was stuck, so they pressed Pay again. Refunds were done by hand." },
  { id: "bots", name: "Who really bought them", doodle: "robot", notes: ["180 pairs gone. I'd love to know whose feet they are on.", "What if some of these buyers don't have feet at all?", "Ask if one person got a lot of pairs."], asks: ["Do you know who bought the pairs?", "Did one person get many pairs?"], page: "One reseller took about 40 pairs with many accounts, and sold them for double the next morning." },
  { id: "traffic", name: "How many people came", doodle: "crowd", notes: ["\"A lot of people.\" My aunt says that when there are four.", "Get a number. Numbers are shy, you have to ask for them.", "Ask how many come on a normal day, and how many came that night."], asks: ["How many people visit on a normal day?", "How many people came when the launch started?"], page: "200 people on a normal day. 12,000 in the first five minutes of the launch." },
  { id: "export", name: "What the staff did that night", doodle: "tea", notes: ["The buyers were busy. And the staff? Drinking tea?", "Somebody had to put names on all those boxes. How?", "Ask what the staff did while the launch was running."], asks: ["What were your staff doing during the launch?", "Did the website freeze at some moments? What was happening then?"], page: "Every few minutes someone downloaded all orders to print labels, and the site froze each time." },
];
// For people who ask good questions. unlocks: the file where it becomes an extra step.
export const DEEPER: (Topic & { unlocks?: TrackId })[] = [
  { id: "loyal", unlocks: "stock", name: "The regulars", doodle: "star", notes: ["Good question, that. Now a harder one. Should everybody have the same chance?", "Some people have bought here since the first day. Does the owner know them?", "Ask what they would like to do for their loyal customers."], asks: ["Is there somebody you would like to give a better chance?", "Do you know your loyal customers?"], page: "" },
  { id: "declined", unlocks: "payments", name: "Cards the bank refused", doodle: "card", notes: ["You're getting somewhere. Now think of a card that the bank really refused.", "No answer and a clear no are two different things. What did our site do with a no?", "Ask if anybody had trouble with their bank."], asks: ["Did anybody have trouble with their card or their bank?"], page: "" },
  { id: "refresh", unlocks: "gate", name: "What people do when the page says no", doodle: "clock", notes: ["I like where this is going. What did people do when the page said no?", "If nobody tells you when to come back, when do you come back?", "Ask what people did when they saw an error."], asks: ["What did people do when they saw an error?"], page: "" },
  { id: "countdown", unlocks: "pages", name: "Eight o'clock sharp", doodle: "eyes", notes: ["Nice one. And in the very first second, at eight o'clock sharp?", "Everybody was staring at the same page. At what?", "Ask what was on the page just before it opened."], asks: ["What did people see on the page just before eight?"], page: "" },
  { id: "priority", name: "What matters most to them", doodle: "ladder", notes: ["You've got the facts. Now find out what hurts the most.", "Slow, or wrong? They can't always have both.", "Ask what was worse, a slow site or cancelled orders."], asks: ["What was the worst part for you?", "Would you rather lose a sale, or cancel an order?"], page: "" },
  { id: "budget", name: "What it may cost", doodle: "coin", notes: ["All our nice ideas cost money. Whose money?", "Before you promise ten servers, find out what they can pay.", "Ask what they can pay every month."], asks: ["How much can you pay each month for the website?"], page: "" },
  { id: "more_servers", name: "What was already tried", doodle: "eyes", notes: ["Somebody must have tried to fix it that night. I wonder how that went.", "It is much cheaper to learn from other people's mistakes.", "Ask what was already tried."], asks: ["Did anybody try to fix it that night? What happened?"], page: "" },
];
export const WELL = ["That one was good. I'm stealing it.", "I would have asked that second. You asked it first.", "See how they had to think? That's a good question."];
// Said out loud, and recorded: npm run voice:local after a change.
export const YOURS: Record<TrackId, string> = {
  stock: "Each of you takes one part of the solution, and yours is the stock. So listen for everything about the pairs: where they are, who sells them, who changes the number. The others count on you for that. And listen to the rest too, because all of you need the basics.",
  payments: "Each of you takes one part of the solution, and yours is the payments. So listen for everything about money: who paid, how often, and what the payment company wants. The others count on you for that. And listen to the rest too, because all of you need the basics.",
  gate: "Each of you takes one part of the solution, and yours is the gate. So listen for everything about people: who came, who bought, and who took more than their share. The others count on you for that. And listen to the rest too, because all of you need the basics.",
  pages: "Each of you takes one part of the solution, and yours is the pages. So listen for everything about looking: how many people came, what they saw, and what the staff did. The others count on you for that. And listen to the rest too, because all of you need the basics.",
};
export const STOP = {
  few: "Wait, don't hang up yet. Look at your page. There are things we still don't know, and without them we'd be guessing. Pick one of these and ask it. I'm right here.",
  more: "One more minute, if you can. We're close, but something is still missing, and it's about your part. Try one of these.",
  page: "Okay, that's enough for one call. I kept my own page while you two talked, so here is what I have and you don't. Next time, try to get these yourself.",
  good: "That's everything we need. And you got it yourself. Now let's put it on the board.",
};
export const meetingLines = () => [...Object.values(YOURS), ...Object.values(STOP)];
