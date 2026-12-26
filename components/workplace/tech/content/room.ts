import type { PersonId } from "./people";
import type { TicketId } from "./tickets";
import type { View } from "./program";

// The team room: the #team channel, the daily huddle, decisions the team makes together and
// requests teammates send the intern. Teammates are fictional; the manager and mentor are roles.

export const huddleTime = (day: number) => (day === 7 ? "12:00" : "16:30");

// Teammates speak first in the huddle, then the intern.
export const HUDDLE: Record<number, { who: PersonId; text: string }[]> = {
  1: [{ who: "manager", text: "Welcome to our new intern. Today is about the loop: reproduce, test, fix, review." }, { who: "nsour", text: "Students keep asking about stipends. Happy to answer them once BAL-141 is in." }, { who: "qubti", text: "Profile page work. Nothing in my way." }],
  2: [{ who: "manager", text: "Deadlines matter to students. Let's make sure nobody misses one again." }, { who: "swais", text: "Promo codes are nearly ready for review." }, { who: "nsour", text: "Two more students wrote in about closed listings." }],
  3: [{ who: "swais", text: "Promo codes are in #57. Reviews welcome, I want it in by Thursday." }, { who: "mentor", text: "Review the code, not the person. Say what and why." }, { who: "qubti", text: "Still on profiles." }],
  4: [{ who: "manager", text: "Arabic search starts with a design doc. Agree before you build." }, { who: "nsour", text: "Students search in Arabic and English, sometimes both in one query." }, { who: "qubti", text: "I can share how listings are tagged if it helps." }],
  5: [{ who: "manager", text: "Ship the first slice of search. Small and safe beats big and late." }, { who: "swais", text: "#57 merged. Watching checkout this week." }, { who: "nsour", text: "Ready to tell students when search lands." }],
  6: [{ who: "qubti", text: "Students want to share a search with a friend. That's today's feature." }, { who: "manager", text: "Links should survive a reload and a copy paste." }, { who: "swais", text: "Promo flag goes on tomorrow morning." }],
  7: [{ who: "swais", text: "On a call with the payment provider. Errors started after the promo flag went on." }, { who: "manager", text: "Students first: stop the failures, then find the cause." }, { who: "nsour", text: "Eleven students wrote in about failed payments." }],
  8: [{ who: "nsour", text: "Students on slow data say the apply button does nothing." }, { who: "mentor", text: "Try the preview on Slow 3G before you guess." }, { who: "manager", text: "Postmortem from yesterday is a good read. Thank you." }],
  9: [{ who: "manager", text: "Qais is off sick. The demo is tomorrow at ten." }, { who: "nsour", text: "I'll test any build on Slow 3G before the demo." }, { who: "qubti", text: "Nothing in my way. I can pair if needed." }],
  10: [{ who: "manager", text: "Demo day. Show what you shipped and what you learned." }, { who: "nsour", text: "The telecom provider says thank you for the fix." }, { who: "qubti", text: "Release notes go out after the demo." }],
};

export type Decision = { id: string; day: number; from: PersonId; question: string; options: { id: string; label: string; outcome: string }[] };

export const DECISIONS: Decision[] = [
  { id: "d3-ship57", day: 3, from: "qubti", question: "Qais wants #57 merged today, but some cases have no tests yet. What do we do?", options: [
    { id: "wait", label: "Wait a day for the tests", outcome: "The team waited a day for tests on #57. Qais added them before it merged." },
    { id: "ship", label: "Ship now, add tests after", outcome: "The team shipped #57 first and wrote the missing tests after. Keep an eye on checkout." },
  ] },
  { id: "d5-flag", day: 5, from: "manager", question: "The first slice of Arabic search: everyone at once, or behind a flag for a week?", options: [
    { id: "flag", label: "Behind a flag for a week", outcome: "Arabic search went out behind a flag. Salma's students try it first this week." },
    { id: "all", label: "Everyone at once", outcome: "Arabic search went out to everyone. Salma is watching the replies from students." },
  ] },
  { id: "d7-rollback", day: 7, from: "qubti", question: "Checkout is failing. Do we roll back #66 now, or fix forward?", options: [
    { id: "rollback", label: "Roll back first", outcome: "Rolling back was the call. Next time we can turn the promo flag off first, then fix." },
    { id: "forward", label: "Fix forward", outcome: "The team fixed forward. It worked, and the postmortem says when a rollback would be safer." },
  ] },
  { id: "d9-demo", day: 9, from: "qubti", question: "If the full fix is not ready by this evening, what do we show the employers tomorrow?", options: [
    { id: "partial", label: "Ship the part that stops duplicates", outcome: "The team shipped the part that stops duplicates for the demo. The rest is written down on BAL-188." },
    { id: "plan", label: "Show nothing new, explain the plan", outcome: "The team explained the plan at the demo instead of shipping half a fix." },
  ] },
];

export type Request = { id: string; day: number; from: PersonId; text: string; action: { label: string; view?: View; tell?: string }; ticket?: TicketId };

// What teammates ask the intern for. "tell" posts the line to #team and closes the request.
export const REQUESTS: Request[] = [
  { id: "r1-tell141", day: 1, from: "nsour", ticket: "BAL-141", text: "When BAL-141 is merged, tell me here so I can answer the students who wrote in.", action: { label: "Tell Salma it's merged", tell: "BAL-141 is merged: stipends show in dinars now." } },
  { id: "r3-review57", day: 3, from: "swais", text: "Could you review #57 today? Even a first pass helps.", action: { label: "Open #57", view: { name: "pulls", pr: 57 } } },
  { id: "r8-slow", day: 8, from: "nsour", ticket: "BAL-181", text: "Tell me when the slow network fix is in a build and I'll try it on Slow 3G.", action: { label: "Tell Salma the build is ready", tell: "The slow network fix is in a build. Can you try it on Slow 3G?" } },
  { id: "r9-build", day: 9, from: "nsour", ticket: "BAL-188", text: "When there is a build, tell me here and I will test it on Slow 3G before the demo.", action: { label: "Tell Salma the build is ready", tell: "There's a build of the duplicate applications fix. Could you test it on Slow 3G before the demo?" } },
];

// Each day's opening post in #team comes from the manager's brief; replies to a "tell" come
// from the person who asked.
export const TELL_REPLY: Record<string, string> = {
  "r1-tell141": "Thank you! Answering the students now.",
  "r8-slow": "On it. Trying it on Slow 3G now.",
  "r9-build": "Testing it on Slow 3G now. I'll tell you before the demo.",
};
