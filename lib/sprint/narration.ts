import "server-only";
import { LESSONS } from "./coding";
import { courseLines } from "./course";
import { meetingLines } from "./meeting";

// Short things the mentor says outside the lesson. After changing a line: npm run voice.
export const REACT = {
  one: "Yes, that's one of them. There's one more I want you to find.",
  one2: "That's right. Keep going, there's a second problem in here.",
  one3: "Exactly. Now look for the other one. It's a different kind of mistake.",
  shown: "This is one of them. Read those lines again and ask yourself what goes wrong, and for whom.",
  found: "Good. You found what I was hoping you'd find. Next, try to predict what this code does on a busy day.",
  found2: "That's both of them. Before you run it, tell me what you expect to happen.",
  found3: "Yes, those are the two. Now think it through once more, and predict the result.",
  counted: "That's right. So now you know what this code does, step by step. Next, look for what goes wrong in it.",
  oversold: "There it is. Two confirmed orders for one pair. Now run the same steps on the new code and see what's different.",
  holds: "That works. The real buyers get in, and most of the bots don't. Some still do, so see if you can explain which ones.",
  locked: "With these settings you're refusing real buyers. Look at which group it is, and think about what those people share.",
  bots: "The buyers get in, but so do the bots. Check which of your two limits each bot gets around.",
};
// Day 3: one line when a part opens, then the mentor stays out of the way
export const OPENERS: Record<string, string> = {
  limiter: "You know this gate already. On the first day you wrote a simple one, and it starts its count again after a while. A clever bot waits for exactly that moment. So today you write one that is always exact. I'll think it through with you if you want, but the code has to be yours.",
  events: "The payment company sends us a message each time something happens to a payment. Read their rules slowly before you write anything. Each rule is there because of a real problem.",
  incident: "Look at the information before you change anything, and tell me what you think is wrong. A change made on a guess can keep the site down for longer.",
  message: "The owner is waiting to hear from you, and they're worried. Write your message for someone who doesn't know what a database is.",
};
export const allLines = () => [...new Set([...courseLines(), ...Object.values(LESSONS).flatMap(l => l.map(x => x.say)), ...meetingLines(), ...Object.values(REACT), ...Object.values(OPENERS)])];
