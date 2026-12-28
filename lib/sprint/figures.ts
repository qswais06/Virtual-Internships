import type { Fig, Ink, Shape } from "./types";

// The small drawings between the lines of the Day 1 pages. The key is page.block, the board is 960
// wide. They show what the text says and never the answer to an exercise.
type O = { w?: number; h?: number; ink?: Ink; bend?: number; dash?: boolean; size?: number; d?: number; id?: string };
const box = (id: string, x: number, y: number, t: string, o: O = {}): Shape => ({ k: "box", id, x, y, w: 180, h: 84, t, ...o });
const db = (id: string, x: number, y: number, t = "Database", o: O = {}): Shape => ({ k: "db", id, x, y, w: 160, h: 130, t, ...o });
const man = (id: string, x: number, y: number, t = "", o: O = {}): Shape => ({ k: "person", id, x, y, t, ...o });
const text = (x: number, y: number, t: string, o: O = {}): Shape => ({ k: "text", x, y, t, size: 27, ...o });
const to = (a: string, b: string, t = "", o: O = {}): Shape => ({ k: "arrow", a, b, t, d: 0.4, ...o });
const line = (pts: [number, number][], o: O = {}): Shape => ({ k: "line", pts, d: 0.3, ...o });

export const FIGURES: Record<string, Fig> = {
  "road.b": { t: "The phone sends a request to the server, and the server asks the database.", h: 230, draw: [
    { k: "phone", id: "p", x: 110, y: 105, w: 76, h: 136 }, text(110, 212, "phone"), box("s", 480, 105, "Server", { ink: "teal", h: 100 }), db("d", 840, 105),
    to("p", "s", "a request", { bend: -18 }), to("s", "d", "a question", { bend: -18 }), to("d", "s", "", { bend: -18, ink: "green" }), to("s", "p", "", { bend: -18, ink: "green" })] },
  "road.c": { t: "You are the phone, the waiter is the server, the kitchen is the database.", h: 260, draw: [
    man("a", 120, 70, "you"), man("b", 480, 70, "waiter", { ink: "teal" }), box("c", 840, 76, "Kitchen"), to("a", "b", "order", { bend: -10 }), to("b", "c", "order", { bend: -10 }),
    text(120, 222, "the phone", { ink: "amber" }), text(480, 222, "the server", { ink: "amber" }), text(840, 222, "the database", { ink: "amber" })] },
  "road.d": { t: "A stop can be slow, shared, or silent.", h: 250, draw: [
    box("a", 60, 95, "", { w: 60, h: 60 }), box("b", 270, 95, "", { w: 60, h: 60 }), to("a", "b", "", { dash: true, d: 1.4 }), text(165, 215, "slow", { ink: "red", size: 32 }),
    box("c", 390, 45, "", { w: 60, h: 60 }), box("d", 390, 145, "", { w: 60, h: 60 }), box("e", 590, 95, "", { w: 60, h: 60 }), to("c", "e"), to("d", "e"), text(490, 215, "shared", { ink: "red", size: 32 }),
    box("f", 710, 95, "", { w: 60, h: 60 }), box("g", 910, 95, "", { w: 60, h: 60 }), to("f", "g"), line([[797, 72], [828, 118]], { ink: "red" }), line([[829, 71], [796, 119]], { ink: "red" }), text(810, 215, "silent", { ink: "red", size: 32 })] },
  "road.i": { t: "180 pairs in the shop, about 300 pairs sold.", h: 230, draw: [
    box("a", 250, 60, "180 pairs in the shop", { w: 430, h: 66, ink: "teal" }), box("b", 393, 160, "about 300 pairs sold", { w: 716, h: 66, ink: "red" }), text(790, 70, "Whose shoes are these?", { ink: "amber" }), line([[790, 84], [700, 122]], { ink: "amber" })] },
  "slow.b": { t: "One walk with ten tea bags, or ten walks with one tea bag each.", h: 300, draw: [
    man("a", 90, 72), box("s", 520, 76, "Shop"), to("a", "s", "", { ink: "green" }), text(790, 72, "1 walk", { ink: "green", size: 32 }), text(790, 106, "10 tea bags"),
    man("b", 90, 222), box("t", 520, 226, "Shop"), ...[-30, -18, -6, 6, 18, 30].map(bend => to("b", "t", "", { bend, ink: "red", d: 0.25 })), text(790, 222, "10 walks", { ink: "red", size: 32 }), text(790, 256, "1 tea bag each time")] },
  "slow.d": { t: "One question for the list, then one more trip for every row.", h: 270, draw: [
    box("c", 130, 130, "Your code", { ink: "teal", h: 150 }), db("d", 830, 130, "Database", { h: 170 }), to("c", "d", "", { bend: 44, ink: "teal" }), text(480, 40, "one trip for the list", { ink: "teal" }), ...[4, -10, -24, -38].map(bend => to("c", "d", "", { bend, ink: "red", d: 0.3 })), text(480, 252, "and one more for every row", { ink: "red" })] },
  "slow.f": { t: "Without an index the database reads every row. With one it jumps to the right row.", h: 310, draw: [
    { k: "dots", id: "t", x: 200, y: 130, cols: 1, n: 8, gap: 28 }, line([[95, 30], [95, 226]], { ink: "red", d: 1.4 }), line([[84, 210], [95, 228], [107, 210]], { ink: "red" }), text(200, 292, "reads every row", { ink: "red" }),
    box("i", 540, 130, "Index", { ink: "teal", w: 130 }), { k: "dots", id: "u", x: 830, y: 130, cols: 1, n: 8, gap: 28 }, { k: "text", id: "hit", x: 742, y: 178, t: " ", size: 20 }, to("i", "hit", "", { ink: "green" }), text(700, 292, "jumps to the right one", { ink: "green" })] },
  "lastpair.b": { t: "Two friends in two shops check the same bank card.", h: 240, draw: [
    man("a", 110, 80, "first shop"), man("b", 850, 80, "second shop"), box("c", 480, 86, "50 dinars", { ink: "teal", w: 210, h: 110 }), to("a", "c", "50 left?"), to("b", "c", "50 left?"), text(480, 196, "one card", { ink: "amber" })] },
  "lastpair.c": { t: "Read, decide, write. The gap lies between the read and the write.", h: 230, draw: [
    box("r", 130, 70, "Read"), box("d", 400, 70, "Decide"), box("w", 830, 70, "Write"), to("r", "d"), to("d", "w"), line([[130, 134], [132, 156], [828, 158], [830, 134]], { ink: "amber", d: 0.8 }), text(480, 202, "the gap: somebody else can act in here", { ink: "amber" })] },
  "lastpair.e": { t: "Looking and taking in one step. The next one waits outside.", h: 220, draw: [
    man("a", 100, 76, "A", { ink: "green" }), box("s", 420, 86, "look and take", { ink: "green", w: 300, h: 110 }), to("a", "s"), man("b", 850, 76, "B"), line([[690, 26], [690, 150]], { ink: "red", d: 0.4 }), text(690, 192, "waits", { ink: "red" })] },
  "lastpair.g": { t: "Three servers ask one database.", h: 290, draw: [
    box("a", 130, 50, "Server 1", { h: 66 }), box("b", 130, 145, "Server 2", { h: 66 }), box("c", 130, 240, "Server 3", { h: 66 }), db("d", 620, 145, "Database", { w: 190, h: 170, ink: "teal" }), to("a", "d"), to("b", "d"), to("c", "d"), text(845, 142, "one place", { ink: "amber" }), text(845, 176, "for all", { ink: "amber" })] },
  "twice.a": { t: "It worked, it failed, or we never heard back.", h: 300, draw: [
    box("q", 130, 150, "We ask", { ink: "teal" }), box("a", 640, 50, "It worked", { ink: "green", h: 68, w: 220 }), box("b", 640, 150, "It failed", { ink: "amber", h: 68, w: 220 }), box("c", 640, 250, "Silence", { ink: "red", h: 68, w: 220 }), to("q", "a"), to("q", "b"), to("q", "c", "", { dash: true }), text(860, 258, "what now?", { ink: "red" })] },
  "twice.c": { t: "Three presses and one lift, or three presses, three lifts and three bills.", h: 260, draw: [
    box("a", 170, 64, "3 presses", { w: 200, h: 74 }), box("b", 620, 64, "1 lift", { w: 200, h: 74, ink: "green" }), to("a", "b"), { k: "tick", on: "b", ink: "green" }, box("c", 170, 190, "3 presses", { w: 200, h: 74 }), box("d", 620, 190, "3 lifts", { w: 200, h: 74, ink: "red" }), to("c", "d"), text(835, 199, "and 3 bills", { ink: "red" })] },
  "twice.f": { t: "Each wait before the next try is longer than the last one.", h: 190, draw: [
    ...([[70, "1"], [180, "2"], [400, "3"], [840, "4"]] as [number, string][]).map(([x, n]) => box(`t${n}`, x, 84, n, { w: 56, h: 56, ink: "teal", d: 0.4 })), to("t1", "t2"), to("t2", "t3"), to("t3", "t4"), text(125, 158, "1 s", { ink: "amber" }), text(290, 158, "2 s", { ink: "amber" }), text(620, 158, "4 s, and a little by chance", { ink: "amber" })] },
  "lab.b": { t: "One person with many accounts, and many people behind one address.", h: 300, draw: [
    man("a", 70, 120), box("x", 310, 40, "account", { w: 150, h: 58 }), box("y", 310, 125, "account", { w: 150, h: 58 }), box("z", 310, 210, "account", { w: 150, h: 58 }), to("a", "x"), to("a", "y"), to("a", "z"), text(210, 284, "one person", { ink: "amber" }),
    man("b", 600, 50), man("c", 540, 170), man("d", 660, 170), box("w", 860, 120, "address", { w: 150, h: 70, ink: "teal" }), to("b", "w"), to("d", "w"), text(720, 284, "a whole dormitory", { ink: "amber" })] },
  "lab.c": { t: "The same person comes back in four hats.", h: 200, draw: [
    ...[90, 230, 370, 510].flatMap((x, i): Shape[] => [man(`p${i}`, x, 106), line(([[[-26, 0], [26, 0]], [[-30, 2], [0, -26], [30, 2]], [[-18, 0], [-18, -24], [18, -24], [18, 0], [-18, 0]], [[-28, 0], [-10, -20], [12, -18], [28, 0]]] as [number, number][][])[i].map(([a, b]) => [x + a, 60 + b] as [number, number]), { ink: "red" })]), box("s", 810, 100, "2 breads each", { ink: "amber", w: 230 }), to("p3", "s")] },
  "lab.f": { t: "All three servers use one count.", h: 290, draw: [
    box("a", 130, 50, "Server 1", { h: 66 }), box("b", 130, 145, "Server 2", { h: 66 }), box("c", 130, 240, "Server 3", { h: 66 }), box("n", 660, 145, "The count", { w: 230, h: 120, ink: "teal" }), to("a", "n", "plus 1"), to("b", "n"), to("c", "n", "plus 1")] },
  "line.b": { t: "Work arrives fast, waits in the queue, and leaves at a steady speed.", h: 240, draw: [
    { k: "dots", id: "x", x: 110, y: 90, cols: 5, n: 20, gap: 32 }, text(110, 212, "arrives fast", { ink: "red" }), box("q", 470, 90, "", { w: 270, h: 84, ink: "teal" }), { k: "dots", id: "y", x: 470, y: 90, cols: 7, n: 7, gap: 34 }, text(470, 212, "waits in line", { ink: "teal" }), box("n", 840, 90, "Next stop"), to("x", "q"), to("q", "n"), text(840, 212, "one by one", { ink: "green" })] },
  "line.c": { t: "Forty people with paper numbers, one pharmacist.", h: 210, draw: [
    ...[1, 2, 3, 4, 5].flatMap((n, i): Shape[] => [man(`p${n}`, 560 - i * 110, 80, "", { d: 0.35 }), text(560 - i * 110, 172, `no. ${n}`, { ink: "amber", d: 0.2 })]), box("s", 830, 80, "Pharmacist", { ink: "teal", w: 200 }), to("p1", "s")] },
  "line.d": { t: "Ten thousand people get the copy. The database is asked once.", h: 240, draw: [
    man("a", 60, 82), man("b", 140, 82), man("c", 220, 82), text(140, 204, "10,000 people"), box("k", 520, 88, "The copy", { ink: "teal", w: 190, h: 96 }), db("d", 850, 88, "Database", { h: 120 }), to("c", "k"), to("k", "d", "once", { dash: true }), text(520, 204, "fast, but it can be old", { ink: "amber" })] },
  "line.f": { t: "Many servers push through one narrow door to the database.", h: 290, draw: [
    ...[40, 110, 180, 250].map((y, i) => box(`s${i}`, 110, y, "Server", { w: 150, h: 54 })), line([[520, 14], [520, 118]], { ink: "red" }), line([[520, 172], [520, 276]], { ink: "red" }), { k: "text", id: "door", x: 520, y: 152, t: " ", size: 26 }, ...[0, 1, 2, 3].map(i => to(`s${i}`, "door", "", { d: 0.3 })), db("d", 830, 145, "Database", { h: 150 }), to("door", "d", "", { ink: "green" }), text(660, 262, "the narrow door", { ink: "red" })] },
};
