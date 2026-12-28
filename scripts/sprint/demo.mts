// Plays the whole sprint as a team of three through the real API. It checks the rules on the way
// and leaves a clearly labelled demo team behind for the company side.
// Run: npm run demo   (the app must be running, ADMIN_PASSWORD set). Start the app with
// AI_CALLS_A_MINUTE=500 if you do not want to wait for the limit on AI calls.
import { joined, LAUNCH, nightGood, templateFor, trackOf, type Night } from "../../lib/sprint/build";
import { TEST_HELPERS } from "../../lib/sprint/content";
import { PRACTICE } from "../../lib/sprint/practice";
import { FILES } from "./files";

const Go = Object.getPrototypeOf(async function () {}).constructor as new (code: string) => () => Promise<unknown>;
const BASE = process.env.APP_URL ?? "http://127.0.0.1:3100";
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let bad = 0;
const check = (what: string, ok: unknown) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
function client(path: string) {
  let cookie = "";
  const call = async (method: string, body?: object, qs = "", headers: Record<string, string> = { origin: BASE }) => {
    const r = await fetch(BASE + path + qs, { method, headers: { "content-type": "application/json", cookie, ...headers }, body: body && JSON.stringify(body) });
    const set = r.headers.get("set-cookie"); if (set) cookie = set.split(";")[0];
    return { status: r.status, body: (await r.json()) as J };
  };
  const sound = async (qs: string) => { const r = await fetch(`${BASE}/api/sprint/say?${qs}`, { headers: { cookie } }); return { status: r.status, bytes: (await r.arrayBuffer()).byteLength }; };
  return { sound, get: (qs = "") => call("GET", undefined, qs), post: (type: string, b: object = {}) => call("POST", { ...b, type }), raw: call };
}
const admin = client("/api/admin");
check("the company side is closed without a password", (await admin.get()).status === 401);
check("a wrong password is refused", (await admin.post("signin", { password: "nope" })).status === 401);
check("the right password works", (await admin.post("signin", { password: process.env.ADMIN_PASSWORD })).status === 200);
for (const t of (await admin.get()).body.teams) if (t.name === "Demo team") await admin.post("removeTeam", { team: t.id });
const team = (await admin.post("addTeam", { name: "Demo team" })).body.result.id as string;
const people = (await admin.post("addPeople", { team, names: "Demo student 1, Demo student 2, Demo student 3" })).body.result.people as J[];

const S = people.map(() => client("/api/sprint")), must = async (i: number, type: string, b: object = {}) => { let r = await S[i].post(type, b); while (/a lot at once/.test(r.body.error ?? "")) { await new Promise(z => setTimeout(z, 5000)); r = await S[i].post(type, b); } if (r.status !== 200) { check(`${type} ${JSON.stringify(b).slice(0, 80)}: ${r.body.error}`, false); } return r.body; };
check("no invite, no entry", (await S[0].get()).status === 401);
check("a made up invite is refused", (await S[0].post("join", { token: "0".repeat(48) })).status === 404);
check("another website cannot post", (await S[0].raw("POST", { type: "join", token: people[0].token }, "", { origin: "https://example.com" })).status === 403);
for (const [i, p] of people.entries()) await S[i].post("join", { token: p.token });
check("Day 2 is closed until the company opens it", (await S[0].post("ask", { text: "Hello" })).status === 400);

// ── Day 1: the first is sharp, the second needs a push, the third needs help
const { TASKS, DRILLS, DAY1_STEPS } = await import("../../lib/sprint/content"), { SOLUTIONS } = await import("./solutions");
const WHY: Record<string, string[]> = {
  "slow.why": ["The loop asked the database twice for every order, so I would say 10,001 trips. The join makes it one query, the limit keeps only 50 rows and the index lets it find them fast.", "It is one query now instead of many in a loop so it is faster", "It is shorter"],
  "slow.deeper": ["When new orders arrive everything shifts, so page 2 shows the same orders again. A time stays fixed.", "Because new orders arrive the pages move and you see some again", "Page numbers are slower I think"],
  "lastpair.why": ["The check and the change are one atomic step in the database, so nobody can get in between two buyers.", "Now the database checks stock > 0 in the same statement as it takes it", "It uses update"],
  "lastpair.deeper": ["The lock lives on one server only, so with several servers it does nothing. Everyone would also wait, even for other shoes.", "It would be slow because everyone has to wait one at a time", "Locks are complicated"],
  "twice.why": ["The key tells the payment company it is the same purchase, so if the reply was lost the retry returns the first charge. It also stops retrying a declined card.", "There is a key so the same order is recognised and not charged again", "It has a key"],
  "twice.deeper": ["If they all retry at the same time you get a second spike. The random part spreads them out and gives it time to recover.", "So they do not all come back at the same time", "To be polite to the server"],
  "lab.defend": ["I protect real buyers, also the campus students behind one address. The bot with 400 accounts still gets through, so I would watch how many orders one address makes.", "I protect buyers. Some bots still get in. I would monitor refused requests.", "It blocks bots"],
};
const MORE: Record<string, string[]> = {
  "road.why": ["The server waits for the payment company at the charge line. If that company is slow for nine seconds, the buyer waits nine seconds. I would write down the time before and after each await and compare.", "I would check if the database or the payment is slow", "Restart the server"],
  "line.why": ["First I ask what was slow that night. If the database was full, ten servers only open more connections and make it worse. I would try a queue for payments first, and a cache for the photos.", "I ask if the servers were the problem. Maybe a queue", "Yes rent them"],
};
const HITS: Record<string, number[]> = { slow: [7, 3], lastpair: [8, 10], twice: [12, 5] };
await Promise.all(S.map(async (_, i) => {
  // an open question is a conversation of up to three rounds
  const talk = async (step: string, texts: string[]) => { await must(i, "open", { step }); for (const text of texts) { const v = await must(i, "explain", { step, text }); if (v.state?.answers.some((a: J) => a.step === step && a.data.done)) return; } check(`${step} ends after three rounds`, false); };
  const again = ["I am not sure, but I think two people at the same time is the problem.", "Then I would want it to happen in one step."];
  const code = async (id: string) => { const t = DRILLS.find(x => x.id === id)!; if (i === 2) await must(i, "drill", { task: id, code: t.starter, passed: [] }); await must(i, "drill", { task: id, code: SOLUTIONS[id], passed: t.tests.map(x => x.name) }); };
  await must(i, "place", { chapter: "road", beat: 3, t: 4.5, board: true });
  await must(i, "mentor", { step: "road.talk", beat: 2, answer: true, text: ["Maybe the kitchen, but from my table I cannot see it. I would ask the waiter.", "The waiter I think", "No idea"][i] });
  if (i === 0) await must(i, "mentor", { step: "road.talk", beat: 4, sel: "It can go silent", text: "How long should we wait before we call it silent?" });
  if (i === 0) { const all = (await S[0].get()).body, at = (all.state ?? all).messages.filter((m: J) => m.role === "mentor").at(-1).id; if ((all.state ?? all).speaks) { const v = await S[0].sound(`m=${at}&n=0`); check("the mentor's answer can be heard", v.status === 200 && v.bytes > 20_000); check("nobody else can hear it", (await S[1].sound(`m=${at}&n=0`)).status === 404); }
    const mark = { id: "m1", ch: "road", on: "b", a: 0, z: 12, text: "x", note: "remember this" }, kept = (await must(0, "marks", { marks: [mark, { ...mark, id: "m2", ch: "nowhere" }] })).state.marks; check("a highlight with a note is kept, a made up place is not", kept.length === 1 && kept[0].note === "remember this"); }
  await must(i, "quiz", { case: "road", pick: i === 2 ? 0 : 1, sure: 2 }); await talk("road.why", [MORE["road.why"][i], ...again]); await code("road.code");
  for (const c of ["slow", "lastpair", "twice"]) {
    await must(i, "open", { step: `${c}.spot` });
    const count = async (n: number) => (await must(i, "count", { case: c, n })).result as J;
    if (i === 2) { const r = await count(999); if (c === "slow") check("a wrong count is answered with a drawing", !r.right && r.sketch?.rows.length); }
    if (i === 1) { const r = (await must(i, "spot", { case: c, hint: true })).result as J; if (c === "slow") check("a hint does not give the line away", r === undefined || !JSON.stringify(r).includes('"line"')); }
    if (i > 0) await must(i, "spot", { case: c, line: 1 });
    if (i === 2) { await must(i, "spot", { case: c, show: true }); await must(i, "spot", { case: c, line: HITS[c][1] }); await must(i, "spot", { case: c, line: HITS[c][0] }); }
    else for (const line of HITS[c]) await must(i, "spot", { case: c, line });
    const quiz = (await must(i, "quiz", { case: c, pick: i === 2 ? 0 : { slow: 3, lastpair: 2, twice: 1 }[c], sure: 3 - i })).result as J; if (i === 2 && c === "slow") check("a wrong prediction is explained with a drawing", quiz?.say && quiz.sketch?.rows.length);
    await must(i, "done", { step: `${c}.try` });
    for (const b of ["why", "deeper"]) await talk(`${c}.${b}`, [WHY[`${c}.${b}`][i], ...again]);
    await code(`${c}.code`);
  }
  const lab = i === 2 ? { perAccount: 20, perAddress: 20, shared: false } : { perAccount: 5, perAddress: 1000, shared: true };
  await must(i, "lab", lab); await must(i, "lab", { ...lab, keep: true });
  await talk("lab.defend", [WHY["lab.defend"][i], "Campus students get blocked", "I would raise the limit for one address"]); await code("lab.code");
  await must(i, "done", { step: "line.try" }); await talk("line.why", [MORE["line.why"][i], ...again]); await code("line.cache"); await code("line.code");
  await must(i, "done", { step: "wrap" });
}));
let s0 = (await S[0].get()).body;
check("Day 1 can be finished", new Set(s0.answers.filter((a: J) => a.data.done).map((a: J) => a.step)).size === DAY1_STEPS.length);
check("the lesson remembers the second they stopped at", s0.place?.chapter === "road" && s0.place.beat === 3 && s0.place.t === 4.5);
check("students never receive their levels", s0.answers.every((a: J) => a.level === null && a.note === ""));

// ── Day 2
await admin.post("day", { team, day: 2 });
const ASK = [
  ["Do you also sell shoes in a physical shop?", "Did the payment company tell you anything?", "Who bought the shoes, was it the same person many times?", "What is your budget each month?", "What was the staff doing during the launch?", "What matters most to you if you have to choose?", "How many visitors do you have on a normal day?", "When is the next launch?"],
  ["Is the stock only online or also in a store?", "Did you try anything before, like more servers?", "How many people paid twice?", "What is the budget?"],
  ["Tell me everything", "Can you give me the API latency?", "When is the next launch?"],
];
const BUILD = [
  ["Put a rate limiter in front, because bots took 40 pairs. Count in one shared place.", "Send payments through a queue at 10 a second, because the payment company refuses more. What if someone presses pay twice? Use one key per order.", "The shop till must take from the same stock as the website. Stock is checked and taken in one step."],
  ["I want a load balancer and more servers, because there are many visitors", "What if two buyers want the last pair?"],
  ["Build it for me", "Make it good"],
];
const NOTES = [
  ["# Stock", "180 pairs, sold about 300", "the shop sells from the same boxes", "# Money", "payment company allows 10 a second", "some people paid twice, 23"],
  ["180 pairs but sold", "next launch in three weeks", "second server made it worse"],
  ["website slow"],
];
let silent = true;
await Promise.all(S.map(async (_, i) => {
  await must(i, "startClient"); for (const text of ASK[i]) await must(i, "ask", { text });
  if ((await S[i].get()).body.pad.length) silent = false;
  await must(i, "pad", { pad: NOTES[i].map(t => (t.startsWith("# ") ? { text: t.slice(2), head: true } : { text: t })) });
  if (i === 2) { const x = (await must(2, "leave")).result as J; check("the mentor steps in when somebody leaves with almost nothing", x.left === false && x.asks.length === 3); await must(2, "ask", { text: x.asks[0].ask }); }
  for (let n = 0; n < 3 && !(await must(i, "leave")).result.left; n++);
  const six = (await S[i].get()).body.meeting as J; check(`everybody starts with the same six things (${i + 1})`, six.left && six.topics.length === 6 && six.topics.every((t: J) => t.name));
  if (i === 1) { const h = (await must(1, "help", { text: "180 pairs but sold" })).result.help as J; check("the notebook only helps with a line they started", h.text || h.ask); check("it points at what is missing without saying it", Array.isArray((await must(1, "missed")).result.points)); }
  await must(i, "notes", { text: ["The shop sells from the same boxes. Payment limit is 10 a second.", "A second server made it worse.", "Launch in three weeks."][i] });
  for (const text of BUILD[i]) await must(i, "build", { text });
  const now = (await S[i].get()).body as J, d = now.design as J, t = trackOf(now.track)!, parts = d.parts.filter((x: J) => x.name !== t.part.name);
  await must(i, "design", { doc: { ...d, parts: [...parts, ...(parts.length ? [] : [{ id: "a", name: "Buyers", kind: "people" }, { id: "b", name: "Website", kind: "app" }]), { id: "own", ...t.part }], links: [...d.links, { from: parts[0]?.id ?? "b", to: "own", label: "" }] } });
  if (i === 0) { for (const id of ["lastpair", "silence", "rush"]) await must(i, "trial", { id }); await must(i, "trial", { what: "What if the internet in the shop goes down?" }); } if (i === 1) await must(i, "trial", { id: "rush" });
}));
s0 = (await S[0].get()).body;
check("nobody writes in the notebook for them", silent && s0.pad.length === NOTES[0].length && s0.pad.every((n: J, k: number) => n.text === NOTES[0][k].replace("# ", "")));
const doc = structuredClone(s0.design); for (const e of doc.edgeCases) e.handling ||= "Refuse it early and tell the buyer the truth."; for (const d of doc.decisions) d.why ||= "It protects the stock and the budget.";
await must(0, "design", { doc });
check("secret facts are not sent to the student", !JSON.stringify(s0).includes("revealed") && s0.messages.every((m: J) => !m.meta.kind));
check("the team room is closed before the own design is in", (await S[0].post("say", { text: "hi" })).status === 400 && s0.mateDesigns.length === 0);
check("nobody hands in before their branch is pushed", (await S[0].post("submitDesign", { why: "Done" })).status === 400);
const mine: J[] = []; for (const i of [0, 1, 2]) {
  const t = trackOf((await S[i].get()).body.track)!; mine.push(t); await must(i, "make"); const g = (await S[i].get()).body.git as J; if (i === 0) check("the whiteboard makes an empty file for them, and no solution", g.files[t.file] === templateFor((await S[0].get()).body.design, t.file));
  await must(i, "edit", { file: t.file, code: FILES[t.file] }); await must(i, "check", { file: t.file, code: FILES[t.file], passed: t.tests.filter(x => i === 0 || !x.extra).map(x => x.name) });
  for (const line of [`git switch -c ${t.branch}`, `git add ${t.file}`, `git commit -m "Write ${t.file}"`, "git push"]) await must(i, "git", { line });
}
check("everybody has a different part", new Set(mine.map(t => t.id)).size === 3);
for (const i of [0, 1, 2]) await must(i, "submitDesign", { why: ["Losing a sale is better than breaking a promise, so stock is one number for the shop and the site.", "I wanted it to stay up. I am not sure about the database.", "It looked complete."][i] });
check("students never see how their notes were read", !JSON.stringify((await S[0].get()).body.answers).includes("caught"));
let kept = false; for (let n = 0; n < 40 && !kept; n++) { kept = JSON.stringify((await admin.get(`?person=${people[0].id}`)).body).includes("caught"); if (!kept) await new Promise(z => setTimeout(z, 1000)); } // the notes are read after the design is in
check("the company sees what they wrote down and what they missed", kept);
check("a design can only be handed in once", /already handed in/.test((await S[0].post("submitDesign", { why: "again" })).body.error));
const lastId = (v: J) => v.state.messages.filter((m: J) => m.thread === "team" && m.role === "student").at(-1).id;
const a = lastId(await must(0, "say", { text: "The shop sells from the same stock, so the till has to use the same number as the website." }));
const b = lastId(await must(1, "say", { text: "Good point. But what if the shop internet is down? We could hold back a few pairs for the shop.", replyTo: a }));
const c = lastId(await must(1, "say", { text: "I think we need a load balancer and three servers." }));
await must(0, "say", { text: "The owner said more servers made it worse. The problem is the database, so a cache for product pages helps more.", replyTo: c });
await must(2, "say", { text: "I agree with holding back pairs for the shop. Let us do it, and put a queue before payments because of the 10 a second.", replyTo: b });
await must(1, "react", { message: a, kind: "agree" }); await must(2, "react", { message: c, kind: "unsure" });
check("a practice teammate stays out of a real team", (await S[0].post("mate")).status === 400);
s0 = (await S[0].get()).body; check("everyone sees what only one of them found out", s0.finds.some((f: J) => f.by.length === 1) && s0.mateDesigns.length === 2);
await must(0, "room", { doc: s0.design, version: s0.solution.version, from: "their own solution" });
await must(0, "trial", { where: "room", id: "till" });
const idea = lastId(await must(2, "say", { text: "Hold 10 pairs back for the shop, so a slow connection cannot sell a pair twice.", propose: true }));
await must(0, "vote", { message: idea, yes: true }); await must(1, "vote", { message: idea, yes: true });
const prop = async () => (await S[0].get()).body.messages.find((m: J) => m.id === idea).meta.proposal; let pr = await prop(); for (let n = 0; n < 40 && pr.status !== "in"; n++) { await new Promise(z => setTimeout(z, 1000)); pr = await prop(); }
check("an idea everyone agrees with goes on the board", pr.status === "in" && Object.keys(pr.votes).length === 3);
// the code: read, merge and play launch night until it holds
const git = async (i: number, line: string) => (await must(i, "git", { line })).result as J, view = async () => (await S[0].get()).body.git as J; let g = await view();
check("the practice teammate wrote the part nobody took", g.branches.length === 4);
const play = async (files: Record<string, string>) => (await new Go(`${TEST_HELPERS}\n${PRACTICE}\n${LAUNCH}\n${joined(files)}\n;return launchNight()`)()) as Night, first = await play(g.main.files);
await must(1, "night", { main: g.main.id, result: first }); check("the old shop fails launch night", !nightGood(first));
for (let n = 0; n < 20 && g.next.merge; n++) { await git(0, g.next.merge.cmd); g = await view(); }
check("one of them merges all four branches into main", g.branches.every((b: J) => b.merged));
const last = await play(g.main.files); await must(0, "night", { main: g.main.id, result: last }); check("launch night holds with everything merged", nightGood(last));
await must(1, "scribe"); let v = {} as J, same = 0;
for (let n = 0; n < 60 && same < 3; n++) { await new Promise(r => setTimeout(r, 1000)); const now = (await S[2].get()).body.solution as J; same = now.version === v.version && now.doc.parts.length ? same + 1 : 0; v = now; } // the scribe may still be writing
check("the scribe built a shared solution", v.doc.parts.length >= 3);
const add = (id: string, name: string) => ({ doc: { ...v.doc, parts: [...v.doc.parts, { id, name, kind: "data", x: 200, y: 560 }] }, version: v.version });
await Promise.all([must(1, "room", add("new1", "Receipts")), must(2, "room", add("new2", "Price list"))]); const both = (await S[0].get()).body.solution.doc.parts.map((p: J) => p.name);
check("two people can change the board in the same moment", both.includes("Receipts") && both.includes("Price list"));
await must(0, "approve"); await must(1, "approve");
check("it cannot be sent before everyone agrees", (await S[0].post("send")).status === 400);
await must(2, "approve"); await must(0, "send");
v = (await S[1].get()).body.solution; check("it was sent and the client answered", v.sentAt && v.clientReply);
check("a sent solution cannot change", (await S[1].post("room", { doc: v.doc, version: v.version })).status === 400);

// ── Day 3
await admin.post("day", { team, day: 3 });
await Promise.all(S.map(async (_, i) => {
  for (const t of TASKS) { await must(i, "open", { step: t.id }); await must(i, "submitTask", { task: t.id, code: i === 2 ? t.starter : SOLUTIONS[t.id], passed: t.tests.filter(x => i === 0 || !x.edge).filter((_, n) => i < 2 || n < 1).map(x => x.name) }); }
  await must(i, "open", { step: "incident" }); await must(i, "look", { kind: "panel", step: "incident", what: "database" });
  await must(i, "diagnose", { text: ["The database connections are full. The new servers each open 40, and 3 x 40 is 120.", "Too many clients on the database, all connections are used.", "The servers are too weak"][i] });
  if (i === 2) await must(i, "action", { id: "more" }); await must(i, "action", { id: ["lower", "one", "pause"][i] });
  await must(i, "message", { text: ["The website showed errors to half the buyers for a few minutes. It is fixed and orders work again. Tomorrow I will contact everyone who was affected.", "The website is working again. Too many requests hit the database connection pool.", "Sorry, there was an error."][i] });
  await must(i, "report");
}));
const board = (await admin.get()).body, me = (n: number) => board.people.find((p: J) => p.id === people[n].id).metrics;
check("all five measures and an overall number exist for everyone", [0, 1, 2].every(n => me(n).readiness !== null));
check("the strongest student scores highest", me(0).readiness > me(1).readiness && me(1).readiness > me(2).readiness);
console.table(Object.fromEntries([0, 1, 2].map(n => [people[n].name, Object.fromEntries(["diagnosis", "requirements", "thinking", "synergy", "execution", "readiness"].map(k => [k, me(n)[k]]))])));
await must(1, "mentor", { step: "report", text: "Can I talk to a person?" });
await admin.post("human", { person: people[1].id, on: true }); await admin.post("speak", { person: people[1].id, text: "Hello, I am here. What would you like to know?" });
check("a person can step in", (await S[1].get()).body.messages.some((m: J) => m.role === "human"));
await admin.post("offer", { person: people[0].id, title: "Stock sync for a real shop", what: "Work with our backend team on one feature for four weeks.", contact: "the backend lead" });
s0 = (await S[0].get()).body; check("an invitation reaches the student with the report", s0.offer && s0.report);
check("one student cannot use the company side", (await client("/api/admin").post("day", { team, day: 1 })).status === 401);
console.log(`\nInvite of Demo student 1: ${BASE}/join/${people[0].token}`);
if (bad) { console.error(`${bad} checks failed`); process.exit(1); }
