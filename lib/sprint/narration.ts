import "server-only";
import { OWNER_OPENING, courseLines } from "./course";

// Short things the mentor says outside the lesson. After changing a line: npm run voice.
export const REACT = {
  one: "Yes, that's one of them. Keep looking.",
  shown: "Here's one. Read it again, and ask yourself why it's a problem.",
  found: "That's it. You've seen the shape of it now.",
  oversold: "There it is. Two happy buyers, one pair. Now try the same trick on the new code.",
  holds: "Okay, that holds. The real people get in, and most of the bots don't. Some still do. Can you tell me why?",
  locked: "Hmm. You've locked out real people. Look at which group it is, and what they share.",
  bots: "The buyers are happy. But so are the bots. Which of your two limits does each of them slip past?",
};
// Day 3: one line when a part opens, then the mentor stays out of the way
export const OPENERS: Record<string, string> = {
  limiter: "Okay, today is yours. You chose the limits already. Now write the code that keeps them. I'll think with you, but I won't write it for you.",
  events: "So the payment company sends us messages. Read what their guide promises, slowly, before you write anything.",
  incident: "Look around before you touch anything. Say what you think is wrong, and only then do something.",
  message: "The owner is scared, and they're waiting for you. Remember who you're talking to.",
};
export const allLines = () => [
  ...[...new Set([...courseLines(), ...Object.values(REACT), ...Object.values(OPENERS)])].map(text => ({ text, who: "mentor" as const })),
  ...OWNER_OPENING.map(text => ({ text, who: "owner" as const })),
];
