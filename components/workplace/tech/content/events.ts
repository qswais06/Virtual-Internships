import type { PersonId } from "./people";

// Messages that arrive on their own: hellos on day one, and the morning messages that bring
// each day's work. Everything else in Messages is a reply to something the intern sent.

export type ScriptedMessage = { id: string; day: number; thread: PersonId; text: string; attachments?: string[] };

export const WELCOME_MESSAGES: ScriptedMessage[] = [
  { id: "hello-mentor", day: 1, thread: "mentor", text: "Hey, welcome! I'm your virtual mentor for these two weeks. This morning I fixed a bug with phone numbers typed in Arabic digits, and I recorded the whole thing so you can watch the loop once before your first ticket. After that, BAL-141 is yours. When you're stuck, open me from the code view: I can see your changes and your test results." },
  { id: "hello-nsour", day: 1, thread: "nsour", text: "Morning! I put two student complaints about stipends on BAL-141; your manager says it's yours today. Ping me if you need screenshots or what's stored in the admin panel." },
];

export const DAY_MESSAGES: ScriptedMessage[] = [
  { id: "d2-nsour", day: 2, thread: "nsour", text: "Bad one this morning: three students were rejected as late for the app studio's QA role, and they say the app told them it was still open. Details are on BAL-152. I have the times and a screenshot if you need them." },
  { id: "d3-swais", day: 3, thread: "swais", text: "Hey! I've asked you to review #57, promo codes for Premium. Your manager wants it merged this week so it's ready for the UJ campaign on Monday. Be honest, I'd rather hear it from you than from production." },
  { id: "d4-qubti", day: 4, thread: "qubti", text: "Hi! BAL-160 is the Arabic search brief. Please don't jump into code yet: a short design doc first, so your mentor can comment. Qais has the search data." },
  { id: "d6-qubti", day: 6, thread: "qubti", text: "Morning! BAL-170 is share links for the career centres. A former intern's old version is in the search folder; they left before finishing it." },
  { id: "d7-swais", day: 7, thread: "swais", text: "Pager went off: checkout errors since about 09:01, right after the promo flag went on at 08:55. I'm stuck with the payment provider until 11. Can you take the first look? The error chart and logs are on INC-7 for you now. Please don't switch the flag off without telling Suhail; UJ emailed their students at 9." },
  { id: "d8-nsour", day: 8, thread: "nsour", text: "Hi! I found something on Slow 3G; it's BAL-181. The steps are in the ticket. It reproduces about half the time, so try a few times." },
  { id: "d9-manager", day: 9, thread: "manager", text: "Change of plan today. Qais is off sick, and the telecom provider complained again about duplicate applications. Can you take over #70 and get it merged before tomorrow's employer demo at ten? Change his approach if you need to, just say why." },
];

// Sent by the store when Qais ships the INC-7 fix himself (see handOffIncident); #NN is
// replaced with his pull request's number.
export const HANDOFF_MESSAGE: ScriptedMessage = { id: "inc7-handoff", day: 7, thread: "swais", text: "Off the call with the provider. Checkout was still failing, so I shipped a rounding fix at 11:12 (#NN) and the errors stopped. Could you still write the postmortem with your mentor? Your notes are the best record we have of the morning." };
