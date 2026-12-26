import type { CaseStudy, Cell } from "../../types";
import { col, q, section } from "../build";
import occupancy from "../data/cedar-occupancy.json";
import posHourly from "../data/cedar-pos-hourly.json";
import march from "../data/cedar-march-pos.json";
import pnl from "../data/cedar-pnl.json";

export const cedar: CaseStudy = {
  id: "cedar",
  number: "SWAT C02",
  name: "Study café",
  title: "Full Every Night",
  kind: "Study café",
  area: "Jubeiha, Amman",
  teaser: "Every seat is taken by 7pm, and the café still loses money two months a year.",
  arrivesDay: 2,
  readingMinutes: 25,
  owner: { name: "Salma Nsour", role: "Owner, the study café", voice: "Friendly, analytical, a former software developer. Writes in full sentences, likes numbers, slightly anxious about money, protective of the café's student community." },
  facts: [
    { label: "Opened", value: "2022" },
    { label: "Seats", value: "40" },
    { label: "Open", value: "8:00 to midnight daily" },
    { label: "Instagram", value: "6,800 followers" },
  ],
  cover: { scene: "cafe", tint: "#E3EEE8", accent: "#2F6B53" },
  sections: [
    section("open", "Tuesday, 20:30", [
      "At 20:30 on a Tuesday in June, every one of the study café's 40 seats was taken. Students sat shoulder to shoulder at the long tables with laptops open and chargers snaking to the sockets. Three more stood by the door scanning the room for anyone packing up. Nobody was.",
      "Behind the counter, the café manager did a quiet count. Twelve of the students at the long tables had arrived before five o'clock. Most were still on their first drink.",
      q("We are the most popular café in Jubeiha and I can barely pay the rent.", "Salma Nsour, owner"),
      "The café belongs to Salma. She opened it as the place she wished she had had as a student: free wifi, plenty of sockets, no time limits, and a quiet room where nobody is allowed to take a call. Students love it. The question Salma keeps returning to is whether a business can live on being loved.",
    ]),
    section("business", "The business", [
      "The study café opened in September 2022 in a former furniture showroom on a street behind the University of Jordan. The room is about 180 square metres. It has 40 seats: 24 at two long study tables with sockets, 10 in a glass walled quiet room, and 6 at a bar along the window. It is open from 8:00 to midnight every day.",
      "Salma spent seven years as a software developer in Dubai before coming home to open the café with JOD 38,000 of savings and a smaller amount from her parents. She still does freelance development work in the mornings from a corner table. The café manager, 29, manages the café day to day: rotas, suppliers, stock and the till.",
      "The menu is short (Exhibit 1). Coffee and other drinks carry high margins; food carries low ones, and Salma keeps it because students ask for it. Prices are slightly below the chain cafés in the area. The beans come from a coffee roastery, a specialty roaster in Jabal Amman whose founder trained the study café's first baristas and still visits every month to check the grinders.",
    ]),
    section("customers", "Customers", [
      "Most customers are students from the University of Jordan and the private universities nearby. The café's year follows the academic calendar. It is packed in exam months, January and June, busy through the semesters, and quiet in August and during the semester break in February (Exhibit 2).",
      "The daily pattern is just as strong. Mornings are quiet: a few freelancers, the occasional parent after the school run, Salma at her corner table. The room fills through the afternoon and is full from about seven in the evening until late. Evening customers tend to come in groups, stay for hours and buy one drink, sometimes two. The café manager says some regulars bring their own water bottles and snacks.",
      "In June, during final exams, the café manager counted how many seats were in use at the top of every hour for two weeks (Exhibit 3). Over the same fourteen days the till recorded transactions by hour (Exhibit 4). Those two exam weeks were the busiest of the month; the first week of June was noticeably quieter.",
      "In May, the café manager handed a short paper survey to regulars; 64 people filled it in (Exhibit 5). A sample of public reviews is in Exhibit 6.",
    ]),
    section("ops", "How the café runs", [
      "Two baristas work each shift, 8:00 to 16:00 and 16:00 to midnight, and a cleaner comes in for the evening. In the evening one barista also walks the room every hour to keep the quiet room quiet and to collect cups. Students order at the counter and choose their own seats. There is no table service and nobody checks how long people stay.",
      "Wifi is free and unlimited. Salma once considered a login page that would log stays, but decided it would feel like surveillance. Air conditioning and lighting run all day; in summer the electricity bill is the third biggest cost after rent and wages.",
      q("Every chair has a socket. That is why they love us. It is also why nobody leaves.", "The café manager, manager"),
    ]),
    section("money", "Money", [
      "The study café pays JOD 1,800 a month in rent, a figure Salma negotiated down from 2,100 during the first lease. Wages, including the café manager's salary and social security, come to about JOD 2,950 a month. The cost of drinks and food sold runs at about 27 percent of revenue.",
      "Exhibit 2 shows twelve months of results. Over the year the café made a profit before Salma's own pay of about JOD 24,700, but the months are uneven: the café lost money in July and August 2025 and barely broke even in February. Salma has not paid herself a salary for eight months.",
      "Salma has a whiteboard in the back office with four ideas she has not tried: a minimum spend of JOD 3 per two hours after 18:00; a JOD 5 study pass covering five hours, two drinks and a reserved seat; closing at 22:00 instead of midnight to save wages and electricity; and a morning offer to bring in freelancers and remote workers. The café manager is against the minimum spend. She thinks it will kill the atmosphere that makes the café what it is.",
    ]),
    section("marketing", "Marketing", [
      "The study café has 6,800 Instagram followers, almost all students. The account posts study nights, exam season playlists and photos of the quiet room. The café gives out paper loyalty cards: the tenth coffee is free.",
      "In February 2025 Salma tried a student breakfast deal for two weeks and stopped because nobody came. When Suhail asked how it had been promoted, she said there was a sign at the counter, which morning customers would only see if they were already there.",
    ]),
    section("ask", "What Salma wants", [
      "Salma wants a squad to help her make the evenings pay and the mornings exist, without becoming the café that throws students out. She can give three hours a week and the café manager is available every day. Students may observe the café, survey customers if they ask permission first, and use exports from the till.",
      q("If I put a timer on the tables I lose the thing that makes us different. If I don't, I lose money every summer. I want someone to show me a third option, with numbers.", "Salma Nsour"),
    ]),
  ],
  exhibits: [
    {
      id: "cedar-x1", number: "1", kind: "table", title: "Menu, prices and cost per item", source: "The café manager, June 2026",
      columns: [col("item", "Item", "text", true), col("price", "Price (JOD)", "jod2"), col("cost", "Cost per item (JOD)", "jod2"), col("type", "Type", "text")],
      rows: [
        ["Espresso", 1.5, 0.35, "Drink"], ["Americano", 2.0, 0.4, "Drink"], ["Latte", 2.75, 0.6, "Drink"], ["Iced latte", 3.0, 0.7, "Drink"],
        ["Spanish latte", 3.25, 0.75, "Drink"], ["Tea, pot for one", 1.0, 0.1, "Drink"], ["Mint lemonade", 2.25, 0.45, "Drink"], ["Water, small bottle", 0.5, 0.2, "Drink"],
        ["Butter croissant", 1.75, 0.85, "Food"], ["Halloumi sandwich", 3.5, 1.6, "Food"], ["Cookie", 1.25, 0.45, "Food"], ["Cake slice", 2.5, 1.1, "Food"],
      ],
      notes: ["Cost covers ingredients and cups only, not wages or rent."],
    },
    {
      id: "cedar-x2", number: "2", kind: "table", title: "Monthly results, July 2025 to June 2026 (JOD)", source: "The study café accounts",
      columns: [col("m", "Month", "text"), col("rev", "Revenue", "int"), col("cogs", "Drinks and food cost", "int"), col("wages", "Wages and social security", "int"), col("rent", "Rent", "int"), col("util", "Electricity and water", "int"), col("other", "Other", "int"), col("profit", "Profit before owner pay", "int")],
      rows: pnl as Cell[][],
      chart: { type: "bar", x: "m", series: ["profit"], label: "Profit before owner pay" },
      notes: ["Final exams fall in January and June. The semester break is in February. Ramadan 2026 ran from mid February to mid March."],
    },
    {
      id: "cedar-x3", number: "3", kind: "table", title: "Seats in use at the top of each hour, 7 to 20 June 2026", source: "Counted by the café manager during final exams",
      intro: "Each cell is the number of the 40 seats occupied at that time. Column 8 means 8:00.",
      columns: [col("date", "Date", "text"), col("day", "Day", "text"), ...occupancy.hours.map(h => col("h" + h, String(h)))],
      rows: occupancy.rows as Cell[][],
      notes: ["Counts cover the two final exam weeks only.", "Friday mornings are quiet across Amman."],
    },
    {
      id: "cedar-x4", number: "4", kind: "table", title: "Average transactions and revenue by hour, same 14 days", source: "The study café till, averaged by Salma Nsour",
      columns: [col("hour", "Hour", "text"), col("tx", "Transactions"), col("ticket", "Average ticket (JOD)", "jod2"), col("rev", "Revenue (JOD)", "dec1"), col("seats", "Average seats in use", "dec1"), col("rps", "Revenue per seat in use (JOD)", "dec2")],
      rows: posHourly as Cell[][],
      chart: { type: "bar", x: "hour", series: ["rps"], label: "Revenue per seat in use, by hour" },
      notes: ["Revenue per seat in use divides the hour's revenue by the average number of occupied seats in that hour."],
    },
    {
      id: "cedar-x5", number: "5", kind: "table", title: "Regulars survey, May 2026 (64 responses)", source: "Paper survey handed out by the café manager",
      columns: [col("question", "Question", "text", true), col("answer", "Answer", "text", true), col("share", "Share (%)", "int")],
      rows: [
        ["Usual stay on a weekday evening", "Under 2 hours", 14], ["Usual stay on a weekday evening", "2 to 4 hours", 48], ["Usual stay on a weekday evening", "Over 4 hours", 38],
        ["Drinks bought on an evening visit", "One", 57], ["Drinks bought on an evening visit", "Two", 33], ["Drinks bought on an evening visit", "Three or more", 10],
        ["If a minimum spend of JOD 3 per 2 hours applied after 18:00", "I would pay it", 27], ["If a minimum spend of JOD 3 per 2 hours applied after 18:00", "I would come less often", 49], ["If a minimum spend of JOD 3 per 2 hours applied after 18:00", "I would stop coming", 24],
        ["A JOD 5 study pass (5 hours, 2 drinks, reserved seat)", "I would buy it weekly", 31], ["A JOD 5 study pass (5 hours, 2 drinks, reserved seat)", "Sometimes", 37], ["A JOD 5 study pass (5 hours, 2 drinks, reserved seat)", "Never", 32],
        ["I would come before 12:00 if there were", "A breakfast deal", 35], ["I would come before 12:00 if there were", "A morning drinks discount", 29], ["I would come before 12:00 if there were", "A quieter study room", 22], ["I would come before 12:00 if there were", "Nothing would change it", 14],
      ],
      notes: ["Respondents were regulars present in the evening, so the survey says little about people who do not come in the morning today."],
    },
    {
      id: "cedar-x6", number: "6", kind: "reviews", title: "Selected Google and Instagram comments", source: "Collected by Suhail Qubti",
      items: [
        { id: "cedar-x6.1", author: "Candidate M M.", rating: 5, when: "June", text: "My exam season home. Sockets everywhere, staff never rush you, and the quiet room is actually quiet." },
        { id: "cedar-x6.2", author: "Customer", rating: 3, when: "June", text: "Impossible to find a seat after 7. People leave their laptops to save seats for hours." },
        { id: "cedar-x6.3", author: "Customer", rating: 5, when: "May", text: "Cheaper than the chains and you can stay as long as you want. Please never change this." },
        { id: "cedar-x6.4", author: "Candidate F T.", rating: 4, when: "May", text: "Good coffee, great vibe at night. The croissants are average." },
        { id: "cedar-x6.5", author: "Customer", rating: 5, when: "April", text: "I come in the mornings to work remotely and I have the place to myself. Didn't know they open at 8 until a friend told me." },
        { id: "cedar-x6.6", author: "Candidate H S.", rating: 2, when: "April", text: "Came with my group at 8pm, no seats, and nobody seemed to be ordering anything. Left." },
        { id: "cedar-x6.7", author: "Candidate C H.", rating: 4, when: "March", text: "During Ramadan they stayed open till 2am. Best study nights of my life." },
        { id: "cedar-x6.8", author: "Customer", rating: 3, when: "March", text: "I would happily pay for a reserved seat during exams, just let me book." },
        { id: "cedar-x6.9", author: "Candidate G R.", rating: 5, when: "February", text: "Breakfast deal? I never saw any. The mornings here are lovely though." },
        { id: "cedar-x6.10", author: "Candidate D B.", rating: 4, when: "January", text: "The only place near UJ with enough sockets. Gets loud in the main room but the quiet room saves it." },
      ],
    },
  ],
  requestables: [
    {
      id: "cedar-r-march", title: "Till data from a normal teaching month", from: "owner",
      describe: "Average transactions and ticket by hour for March 2026 weekdays, a normal teaching month outside exams. No seat counts exist for March.",
      keywords: ["normal", "non exam", "outside exams", "other month", "march", "semester", "typical", "baseline", "compare", "comparison", "representative", "regular month"],
      reply: "Good question. June is our craziest month, so I see why you ask. I don't have seat counts for other months, only the till. Here are average weekday transactions by hour for March, which was a normal teaching month.",
      delay: "minutes",
      exhibit: {
        id: "cedar-r1", number: "R1", kind: "table", title: "Average weekday transactions by hour, March 2026", source: "The study café till, exported by Salma",
        columns: [col("hour", "Hour", "text"), col("tx", "Transactions"), col("ticket", "Average ticket (JOD)", "jod2")],
        rows: march as Cell[][],
        notes: ["March was a normal teaching month. Ramadan ended on 19 March; evenings in the first half of the month ran later than usual."],
      },
    },
    {
      id: "cedar-r-stay", title: "How long customers stay", from: "owner",
      describe: "The café manager's one day observation of arrival time, leaving time and spend for 50 customers on 16 June, summarised by arrival time band.",
      keywords: ["how long", "stay", "duration", "length of stay", "minutes", "hours per customer", "dwell", "linger", "turnover", "leave"],
      reply: "The café manager actually did this once. On 16 June she wrote down when 50 customers arrived and left and what they bought. I put it in a small table for you.",
      delay: "minutes",
      exhibit: {
        id: "cedar-r2", number: "R2", kind: "table", title: "Stay length and spend by arrival time, 16 June 2026 (50 customers)", source: "Observation by the café manager",
        columns: [col("band", "Arrived", "text"), col("n", "Customers"), col("stay", "Average stay (hours)", "dec1"), col("spend", "Average spend (JOD)", "jod2"), col("per", "Spend per hour (JOD)", "jod2")],
        rows: [["Before 12:00", 9, 1.3, 4.1, 3.15], ["12:00 to 16:00", 13, 2.2, 3.4, 1.55], ["16:00 to 20:00", 18, 3.6, 2.9, 0.81], ["After 20:00", 10, 2.8, 2.6, 0.93]],
        notes: ["One exam season day only. Spend per hour is average spend divided by average stay."],
      },
    },
    {
      id: "cedar-r-loyalty", title: "How the loyalty cards are used", from: "owner",
      describe: "Rough count of paper loyalty cards handed out and redeemed per month.",
      keywords: ["loyalty", "card", "stamp", "regulars", "repeat", "free coffee", "reward"],
      reply: "We hand out roughly 70 loyalty cards a month and maybe 15 come back full. The café manager thinks most get lost. We don't know who the card holders are.",
      delay: "minutes",
    },
    {
      id: "cedar-r-power", title: "Electricity bills", from: "owner",
      describe: "Electricity and water bills by month, already summarised in the monthly results exhibit.",
      keywords: ["electricity", "power", "air conditioning", "ac", "utilities", "energy", "bill", "water"],
      reply: "The electricity and water line in the monthly results is the full bill. Summer is worse because of the air conditioning. Closing at 22:00 would save maybe JOD 120 to 150 a month on power, plus about JOD 300 in evening wages, by my estimate.",
      delay: "minutes",
    },
  ],
  teaching: {
    coreIssue: "Evenings are at capacity but earn little per seat because customers stay three or four hours on one drink; mornings sit about 78 percent empty. Revenue per occupied seat is around JOD 0.92 an hour in the evening against about JOD 3.22 in the morning. The challenge is pricing and demand shaping without destroying the community that makes the café full.",
    primary: "finance",
    secondary: ["marketing", "customer"],
    evidence: [
      "Exhibit 3: evening hours 19 to 22 average about 39 of 40 seats; 8 to 11 average under 9 seats.",
      "Exhibit 4: revenue per seat in use falls from over JOD 3 in the morning to under JOD 1 in the evening.",
      "Exhibit 5: 57 percent buy one drink in the evening; 73 percent would come less or stop if a minimum spend applied; 31 percent would buy a study pass weekly.",
      "Exhibit 2: losses in July and August; profit swings with the academic calendar.",
      "Marketing section: the breakfast deal was only advertised inside the café in the morning.",
    ],
    traps: [
      "Using exam week counts as typical; requestable R1 shows March evenings at about three quarters of June.",
      "Assuming a full room means a profitable room.",
      "Imposing a minimum spend without testing it; the survey shows strong resistance among regulars.",
      "Treating the regulars survey as evidence about people who do not come in the morning.",
    ],
    unknowns: ["Demand in normal months", "Who would come in the morning if they knew", "Whether a study pass cannibalises drink sales"],
    kpis: ["Evening revenue per occupied seat hour", "Average evening ticket", "Weekday transactions before 12:00"],
    readiness: "Good host. Salma engaged and analytical, the café manager present daily with authority over operations, till data available, safe premises, operating since 2022.",
    conflicts: "Lead candidate Roastery founder founded a coffee roastery, which supplies the study café's beans and trained its baristas.",
    recommendation: "nominate",
  },
};
