import type { CaseStudy, Cell } from "../../types";
import { col, q, section, textBlocks } from "../build";
import tally from "../data/olive-tally.json";
import pnl from "../data/olive-pnl.json";
import pos from "../data/olive-pos-hourly.json";

const hourlyRows: Cell[][] = [
  ...pos.satKaak.map(r => [r[0], "Sat", ...r.slice(1), (r.slice(1) as number[]).reduce((a, b) => a + b, 0)]),
  ...pos.sunKaak.map(r => [r[0], "Sun", ...r.slice(1), (r.slice(1) as number[]).reduce((a, b) => a + b, 0)]),
];

export const olive: CaseStudy = {
  id: "olive",
  number: "SWAT C01",
  name: "Neighbourhood bakery",
  title: "Baking to Memory",
  kind: "Neighbourhood bakery",
  area: "Jabal Al Hussein, Amman",
  teaser: "A loved bakery that sells out every Saturday and gives bread away every Friday.",
  arrivesDay: 1,
  readingMinutes: 25,
  owner: { name: "Salma Nsour", role: "Owner, the bakery", voice: "Warm, direct and busy. Short messages, practical, a little proud of her bakery. Writes like a small business owner on WhatsApp, polite but brief." },
  facts: [
    { label: "Founded", value: "2017" },
    { label: "Team", value: "Owner and 4 staff" },
    { label: "Open", value: "6:00 to 21:00 daily" },
    { label: "Google", value: "4.6 from 212 reviews" },
  ],
  cover: { scene: "bakery", tint: "#F6EBDD", accent: "#B4682E" },
  sections: [
    section("open", "Saturday, 9:40 in the morning", [
      "By 9:40 on Saturday morning the ka'ak rack at the bakery was empty again. The morning seller, who runs the counter on the morning shift, had already apologised to six customers. One of them, a man buying breakfast for a family gathering, left with croissants he had not wanted. Another simply walked out.",
      "Twelve hours earlier, Salma Nsour had stood in the same spot deciding how much to bake. She does it every evening at about nine, after the last customers leave. She looks at the trays, thinks back over the day, and writes tomorrow's numbers on a small whiteboard by the ovens: 240 ka'ak, 170 za'atar manaeesh, 120 cheese manaeesh, 90 croissants.",
      q("I know my customers. I have been doing this for nine years. I don't need a computer to tell me what Jabal Al Hussein eats for breakfast.", "Salma Nsour, owner"),
      "On Friday night the whiteboard had said almost exactly the same thing. By closing time on Friday, the head baker, her head baker, was wrapping a large share of the day's manaeesh to give away.",
      "Salma knows something is off. She is not sure it is worth fixing, or how. When Suhail Qubti from Balesh visited in September to ask whether the bakery might host a SWAT squad, Salma's answer was honest: if students could help her waste less without running out, she was interested. If they wanted to redesign her logo, she was busy.",
    ]),
    section("business", "The business", [
      "The bakery opened in 2017 on a sloping street between a pharmacy and a school supplies shop in Jabal Al Hussein, a dense and mostly residential neighbourhood west of downtown Amman. Salma spent eleven years in the accounts department of a hotel before she left to open the bakery with her savings and a loan from her brother. The loan was repaid in 2021.",
      "The shop is small: a 40 square metre front with a glass counter and three stools at a window ledge, and a kitchen at the back with two deck ovens and a proofing cabinet. It opens at 6:00 and closes at 21:00 every day of the week, with a two hour break around Friday midday prayers.",
      "Four core products make up about three quarters of what customers buy (Exhibit 1). Ka'ak is the sesame bread ring that many neighbours eat with eggs and falafel for breakfast. Za'atar manaeesh and cheese manaeesh are the morning staples. Butter croissants arrived in 2022 because, in Salma's words, the school mothers asked for them. The rest of the sales come from Arabic sweets at weekends, bottled drinks, a half price tray of the previous day's bread, and celebration cakes made to order, which Salma bakes herself on Thursday evenings.",
    ]),
    section("customers", "Customers and the neighbourhood", [
      "Most customers live or work within a ten minute walk. In the morning they are parents dropping children at the two schools on the street, workers heading for the buses on Al Hussein Street, and older neighbours who come every day. The morning seller knows most of them by name.",
      q("A regular takes four ka'ak every morning except Friday. If we run out, he goes to the falafel shop and buys their bread instead, and he tells me about it the next day.", "The morning seller, counter, morning shift"),
      "The weekly rhythm is strong. Weekday mornings are busy until about 9:30, then the shop goes quiet until the after school rush at 14:00. Thursday evenings are busy with families shopping for the weekend. Friday mornings are slow: many families sleep late, eat at home, or visit relatives, and the street is quiet until after prayers. Saturday mornings are the busiest of the week, with large family breakfasts. Salma calls Saturday the day she could sell anything, ka'ak most of all, because people buy ten at a time.",
      "The bakery has 4.6 stars from 212 Google reviews. A sample of recent reviews is in Exhibit 5. Customers praise the ka'ak and the prices. Several mention arriving to an empty rack.",
    ]),
    section("day", "A day at the bakery", [
      "The bakers arrive at 4:30. The head baker, 51, has been with Salma since the bakery opened and runs production. The second baker, 26, joined two years ago. They mix, shape and bake according to the numbers on the whiteboard, in batches through the morning: ka'ak first, then manaeesh, then croissants, which are shaped the night before. On Saturdays the two ovens run without a break until about 9:00.",
      q("The whiteboard is the law. If Salma writes 240, I bake 240. If I bake more, she complains about the flour. If I bake less, she complains about the customers.", "The head baker, head baker"),
      "The first trays reach the counter at 6:00. The morning seller works the counter until 14:00. The afternoon seller, a university student, covers the afternoon and evening from 14:00 to 21:00, five days a week, and Salma covers his two days off herself.",
      "At closing, whoever is on the counter counts what is left on each tray and writes the numbers on a printed tally sheet that Salma designed in 2023. The sheets go into a folder under the counter. Salma says she looks at them when something feels strange. The head baker has never seen them. Asked how she decides the next day's numbers, Salma describes a feeling more than a method: she looks at the trays, thinks about tomorrow, whether it is a school day, the weather, and then she writes.",
      "Unsold manaeesh and croissants go on a half price tray marked \"yesterday's\" the next morning, which some regulars like and others complain about. Unsold ka'ak goes stale quickly and is mostly given away. On Friday nights Salma sends the leftover bread to a charity kitchen run by the neighbourhood mosque. Exhibit 7 sketches how the day fits together.",
    ]),
    section("people", "People", [
      "The bakery employs four people (Exhibit 3). Salma does the purchasing, the batch planning, the cakes, the books and the shop's Instagram account, which she updates when she has a minute. The two bakers bake. The two sellers sell. Nobody other than Salma changes the batch numbers, and nobody has been asked to.",
      "The team is stable and loyal; nobody has left in two years. Suhail spent a morning in the shop and spoke to each of them; his notes are in Exhibit 6. Asked what she would change, the morning seller pointed at the empty ka'ak rack and said: Saturdays, every Saturday the same conversation. The second baker talked about Fridays.",
      q("We bake like it is a normal day and then we give it away. It hurts, honestly. It is flour, it is work.", "The second baker, baker"),
    ]),
    section("money", "Money", [
      "Salma keeps careful books, a habit from her hotel years. Exhibit 2 shows the bakery's monthly results for the past twelve months. Revenue has stayed between about JOD 10,400 and JOD 11,900 a month, apart from a stronger March during Ramadan. What has changed is the cost of ingredients. Flour, butter, cheese and sesame have all become more expensive, and ingredients rose from 31 percent of revenue last October to 36 percent this September. Salma raised prices once, in February, by five piasters on ka'ak and manaeesh. She says she cannot raise them again without losing the neighbourhood.",
      "Profit before Salma pays herself fell from JOD 4,442 in October 2025 to JOD 3,600 in September 2026. She takes JOD 1,500 a month and keeps the rest as a cushion for equipment; one of the deck ovens is fourteen years old.",
      "She has never put a number on the bread she gives away. In September, Suhail asked the counter staff to make sure the tally sheets were complete for four weeks and photographed them. Exhibit 4 is the result: 28 days of production and closing counts by product. The sheet for the evening of 16 September was lost.",
    ]),
    section("marketing", "Marketing", [
      "The bakery does almost no marketing. Its Instagram account has 1,850 followers and posts about twice a month, mostly celebration cakes. The Google listing is accurate. Salma has never paid for advertising and does not want to: her marketing, she says, is the smell at six in the morning. A sign in the window advertises celebration cakes with a phone number.",
    ]),
    section("ask", "What Salma wants", [
      "Salma has agreed in principle to host a SWAT squad for four weeks in November if Balesh selects her. She can give about three hours a week, mostly in the afternoons, and will let students observe the shop, read her records and interview staff. She will not allow students into the kitchen during production, for safety and hygiene, and she wants any change to be simple enough that the head baker and the morning seller can run it without her.",
      "Asked what success would look like, she listed three things: less bread in the charity bag on Friday, no angry a regular on Saturday, and no more of her time than she spends today. Then, after a pause, she added a fourth.",
      q("And I want to know if my feeling is wrong. Maybe it isn't.", "Salma Nsour"),
    ]),
  ],
  exhibits: [
    {
      id: "olive-x1", number: "1", kind: "table", title: "Core products, prices and ingredient cost per unit", source: "Salma Nsour, September 2026",
      columns: [col("product", "Product", "text", true), col("price", "Price (JOD)", "jod2"), col("cost", "Ingredient cost per unit (JOD)", "jod2"), col("usual", "Usually made per day", "int"), col("note", "Note", "text", true)],
      rows: [
        ["Ka'ak", 0.35, 0.11, 240, "Weekend breakfast favourite"],
        ["Za'atar manaeesh", 0.45, 0.14, 170, "Morning staple"],
        ["Cheese manaeesh", 0.85, 0.38, 120, "Akkawi and mozzarella"],
        ["Butter croissant", 0.75, 0.29, 90, "Shaped the night before"],
      ],
      notes: ["The four core products are about three quarters of sales. Sweets, drinks, cakes and the half price tray make up the rest.", "Ingredient cost covers ingredients only, at September 2026 prices. It excludes labour, gas and packaging."],
    },
    {
      id: "olive-x2", number: "2", kind: "table", title: "Monthly results, October 2025 to September 2026 (JOD)", source: "Salma's books",
      columns: [col("m", "Month", "text"), col("rev", "Revenue", "int"), col("ing", "Ingredients", "int"), col("wag", "Wages and social security", "int"), col("rent", "Rent", "int"), col("energy", "Gas and electricity", "int"), col("pack", "Packaging", "int"), col("other", "Other", "int"), col("profit", "Profit before owner pay", "int")],
      rows: pnl as Cell[][],
      chart: { type: "line", x: "m", series: ["rev", "ing", "profit"], label: "Revenue, ingredients and profit" },
      notes: ["Profit is before Salma's own pay of about JOD 1,500 a month, loan costs and tax.", "March 2026 was Ramadan."],
    },
    {
      id: "olive-x3", number: "3", kind: "table", title: "The team", source: "Salma Nsour",
      columns: [col("name", "Name", "text"), col("role", "Role", "text", true), col("since", "Since", "text"), col("hours", "Hours per week", "text"), col("pay", "Monthly pay (JOD)", "text")],
      rows: [
        ["Salma Nsour", "Owner: planning, purchasing, cakes, books, Instagram", "2017", "About 60", "Draws 1,500"],
        ["Head baker", "Head baker", "2017", "48", "450"],
        ["Second baker", "Baker", "2024", "48", "380"],
        ["Morning seller", "Counter, morning (6:00 to 14:00)", "2019", "48", "320"],
        ["Afternoon seller", "Counter, afternoon (14:00 to 21:00), part time", "2025", "35", "230"],
      ],
      notes: ["Employer social security and the Eid bonuses, spread across the year, bring total wage costs to about JOD 1,690 a month."],
    },
    {
      id: "olive-x4", number: "4", kind: "table", title: "Production and closing counts, 30 August to 26 September 2026", source: "Tally sheets kept by the counter staff, photographed by Suhail Qubti",
      intro: "Made: units baked that day, from the whiteboard. Left: units on the trays at closing (21:00).",
      columns: [col("date", "Date", "text"), col("day", "Day", "text"), col("km", "Ka'ak made"), col("kl", "Ka'ak left"), col("zm", "Za'atar made"), col("zl", "Za'atar left"), col("cm", "Cheese made"), col("cl", "Cheese left"), col("crm", "Croissant made"), col("crl", "Croissant left")],
      rows: tally as Cell[][],
      notes: ["The sheet for 16 September was lost; its closing counts are blank.", "A zero in a Left column means nothing was left at closing. The sheet does not record when, or whether, a product sold out earlier in the day."],
    },
    {
      id: "olive-x5", number: "5", kind: "reviews", title: "Selected Google reviews, July to September 2026", source: "Google Maps, selected by Suhail Qubti",
      items: [
        { id: "olive-x5.1", author: "Customer", rating: 5, when: "2 weeks ago", text: "Best ka'ak in Jabal Al Hussein, still warm at 7. Staff remember my order. Prices are fair compared to the big bakeries." },
        { id: "olive-x5.2", author: "Customer", rating: 3, when: "3 weeks ago", text: "Came at 10 on Saturday for a family breakfast. No ka'ak, no za'atar. Had to buy croissants. Come early or don't come." },
        { id: "olive-x5.3", author: "Customer", rating: 5, when: "1 month ago", text: "Ordered a birthday cake from Salma, beautiful and not too sweet. The cheese manaeesh are generous." },
        { id: "olive-x5.4", author: "Candidate B S.", rating: 2, when: "1 month ago", text: "The manaeesh on the cheap tray were dry. I didn't realise they were from yesterday until I got home." },
        { id: "olive-x5.5", author: "Customer", rating: 5, when: "1 month ago", text: "Our Saturday tradition. We usually make it before 9. When we don't, the rack is empty, which tells you how good it is." },
        { id: "olive-x5.6", author: "Customer", rating: 4, when: "6 weeks ago", text: "Great bread, friendly counter. Wish they had more ka'ak at the weekend." },
        { id: "olive-x5.7", author: "Customer", rating: 4, when: "2 months ago", text: "Croissants are surprisingly good for a local bakery. Afternoon selection is limited though." },
        { id: "olive-x5.8", author: "Customer", rating: 5, when: "2 months ago", text: "Friday evening they gave me extra manaeesh for free because they were closing. Generous people." },
        { id: "olive-x5.9", author: "Candidate O Z.", rating: 3, when: "2 months ago", text: "Lovely bakery but twice now no ka'ak by 9:30 on a Saturday. Please bake more on weekends!" },
        { id: "olive-x5.10", author: "Customer", rating: 5, when: "3 months ago", text: "Za'atar manaeesh with good olive oil, cheap and filling. My kids' school breakfast every day." },
        { id: "olive-x5.11", author: "Customer", rating: 4, when: "3 months ago", text: "Good value. The yesterday's tray is a nice idea if you are on a budget, just label it more clearly." },
        { id: "olive-x5.12", author: "Customer", rating: 2, when: "3 months ago", text: "Drove from Abdali for the ka'ak everyone talks about. Sold out at 9:45 on Saturday. Not again." },
      ],
    },
    {
      id: "olive-x6", number: "6", kind: "text", title: "Interview notes from a morning in the shop", source: "Suhail Qubti, Balesh operations, 22 September 2026",
      blocks: textBlocks("olive-x6", [
        "The head baker (head baker, since 2017). Says Saturday is the only day he feels rushed. Ovens are full from 4:30 to about 9:00. If Salma told him on Friday night, he could start at 4:00 on Saturdays and fit in two more ka'ak batches, about 80 rings. He would want the second baker in at 4:00 too. On Fridays he bakes the usual numbers \"because that is what the board says.\" Thinks Fridays have been slow \"for years.\"",
        "The morning seller (counter, mornings, since 2019). Ka'ak runs out on Saturdays \"between 9:30 and 10, every week.\" Thinks she turns away \"maybe 20 or 30 people\" on a Saturday, but some of them buy something else. Does not write down when things run out. Fills in the tally sheet only when she closes, which is rare because she leaves at 14:00.",
        "The second baker (baker, since 2024). Frustrated by Friday leftovers. Suggested once that they bake less on Fridays; Salma said Friday evenings can surprise you. He has not raised it again.",
        "The afternoon seller (counter, afternoons, since 2025). Fills in most tally sheets at 21:00. Says it takes five minutes. Nobody has ever asked him about the numbers. On Fridays he bags leftovers for the mosque kitchen. Thinks the yesterday's tray sells about half of what goes on it.",
        "Salma (owner). Open to changing Fridays \"if the numbers prove it.\" Worried about Saturdays costing more in staff hours. Would like a simple rule, not an app. Asked whether students could \"look at the tally folder properly\" because she never has time.",
      ]),
    },
    {
      id: "olive-x7", number: "7", kind: "flow", title: "How a day runs at the bakery", source: "Drawn by Suhail Qubti from observation",
      steps: [
        { id: "plan", label: "Decide tomorrow's batch", who: "Salma", time: "21:00" },
        { id: "board", label: "Write numbers on the whiteboard", who: "Salma", time: "21:15" },
        { id: "bake", label: "Bake in batches", who: "The two bakers", time: "4:30" },
        { id: "sell", label: "Sell over the counter", who: "The morning seller, then the afternoon seller", time: "6:00 to 21:00" },
        { id: "count", label: "Count what is left", who: "Counter staff", time: "21:00" },
        { id: "folder", label: "File the tally sheet", who: "Counter staff", time: "21:05" },
      ],
      gap: { from: 5, to: 0, label: "The tally is not used when Salma plans" },
      note: "Unsold manaeesh and croissants go on the half price tray the next morning. Friday leftovers go to the mosque charity kitchen.",
    },
  ],
  requestables: [
    {
      id: "olive-r-hourly", title: "Ka'ak sales by hour on recent weekends", from: "owner",
      describe: "Point of sale report of ka'ak units sold per hour on the last four Saturdays and Sundays. Shows when ka'ak sells out on Saturdays.",
      keywords: ["hour", "hourly", "pos", "till", "time of day", "when it sells", "sell out time", "sold out", "saturday sales", "by hour", "timing", "receipt"],
      reply: "The morning seller showed me the till can print sales by hour. Here are ka'ak sales for the last four Saturdays, and Sundays so you can compare. On Saturday it stops at ten because there is nothing left to sell.",
      delay: "minutes",
      exhibit: {
        id: "olive-r1", number: "R1", kind: "table", title: "Ka'ak units sold by hour, last four weekends", source: "The bakery till report, sent by Salma",
        columns: [col("date", "Date", "text"), col("day", "Day", "text"), ...pos.hours.map((h, i) => col("h" + i, h)), col("total", "Total sold")],
        rows: hourlyRows,
        notes: ["Hour 9:00 means sales between 9:00 and 9:59. The till records sales, not customers who left without buying."],
      },
    },
    {
      id: "olive-r-soldout", title: "A record of when products sell out", from: "owner",
      describe: "Any log of the time each product runs out and customers who were turned away. None exists; Salma offers to have the morning seller start one.",
      keywords: ["sold out", "sell out", "run out", "ran out", "stock out", "turned away", "lost sales", "missed", "empty rack", "shortage", "demand"],
      reply: "We don't write that down, honestly. I asked the morning seller to note the time each tray runs out from today. I'll send you what she has after the weekend.",
      delay: "nextDay",
      exhibit: {
        id: "olive-r2", number: "R2", kind: "table", title: "Sell out sheet, first three days", source: "Kept by the two sellers at Salma's request",
        columns: [col("day", "Day", "text"), col("product", "Product", "text"), col("time", "Ran out at", "text"), col("asked", "Customers who asked after", "int")],
        rows: [
          ["Thursday", "Cheese manaeesh", "19:40", 6],
          ["Thursday", "Ka'ak", "Did not run out", 0],
          ["Friday", "Nothing ran out", "", 0],
          ["Saturday", "Ka'ak", "9:35", 23],
          ["Saturday", "Croissant", "10:50", 9],
          ["Saturday", "Za'atar manaeesh", "11:20", 7],
        ],
        notes: ["Customers who asked after: the morning seller's tally marks for people who asked for the product after it ran out. Some bought something else."],
      },
    },
    {
      id: "olive-r-suppliers", title: "Ingredient prices now versus last year", from: "owner",
      describe: "Supplier price list comparing September 2025 and September 2026 for flour, butter, cheese, sesame, za'atar and gas.",
      keywords: ["supplier", "invoice", "flour", "butter", "cheese price", "ingredient", "cost increase", "price increase", "purchasing", "inflation", "costs"],
      reply: "Here is what I pay my suppliers now compared with last September. Butter is the one that hurts.",
      delay: "minutes",
      exhibit: {
        id: "olive-r3", number: "R3", kind: "table", title: "Supplier prices, September 2025 and September 2026 (JOD)", source: "Salma's supplier invoices",
        columns: [col("item", "Item", "text", true), col("then", "Sep 2025", "dec2"), col("now", "Sep 2026", "dec2"), col("change", "Change (%)", "dec1")],
        rows: [
          ["Flour, 50 kg bag", 18.5, 20.0, 8.1],
          ["Butter, 10 kg block", 52.0, 61.0, 17.3],
          ["Akkawi cheese, per kg", 4.1, 4.9, 19.5],
          ["Sesame, per kg", 2.6, 3.1, 19.2],
          ["Za'atar mix, per kg", 5.5, 6.0, 9.1],
          ["Olive oil, 16 litre tin", 78.0, 84.0, 7.7],
          ["Gas cylinder", 7.0, 7.0, 0],
        ],
      },
    },
    {
      id: "olive-r-charity", title: "What goes to the charity kitchen", from: "ops",
      describe: "A rough note from the mosque kitchen volunteer of bags received from the bakery on Friday nights.",
      keywords: ["charity", "donate", "donation", "given away", "mosque", "giveaway", "bags", "free"],
      reply: "Salma doesn't count what she gives away, but the volunteer at the mosque kitchen keeps a rough note. I asked him for September.",
      delay: "minutes",
      exhibit: {
        id: "olive-r4", number: "R4", kind: "text", title: "Note from the mosque charity kitchen", source: "Volunteer note, sent to Suhail Qubti",
        blocks: textBlocks("olive-r4", [
          "Bags received from the bakery on Friday nights in September: 4 Sep, three large bags. 11 Sep, four large bags. 18 Sep, three large bags. 25 Sep, four large bags.",
          "Mostly manaeesh and ka'ak, some croissants. A large bag holds about 60 to 80 pieces. We are grateful, and we share it the same night.",
        ]),
      },
    },
  ],
  teaching: {
    coreIssue: "Production is planned from memory and is almost flat across the week, while demand has a strong weekly pattern. About 42 percent of Friday production is left at closing and ka'ak sells out every Saturday by about 9:40, so the bakery wastes and loses sales at the same time. The tally that would reveal this exists but never reaches the planning decision.",
    primary: "operations",
    secondary: ["finance"],
    evidence: [
      "Exhibit 4: Friday rows show roughly 1,053 of 2,484 units left (about 42 percent) against about 14 percent on Sunday to Thursday. Overall about 16 percent of counted production is left.",
      "Exhibit 4: ka'ak left is 0 on every Saturday. That is a sell out, not a perfect forecast, so true Saturday demand is hidden.",
      "Exhibit 7 and the day section: the tally folder is never used to plan. The head baker bakes what the board says.",
      "Exhibit 6: the head baker could bake about 80 more ka'ak on Saturdays by starting at 4:00 if told on Friday.",
      "Exhibit 2: ingredients rose from 31 to 36 percent of revenue; profit fell from 4,442 to 3,600. Leftover ingredients at unit cost are roughly JOD 550 to 600 a month.",
      "Requestable R1 shows Saturday ka'ak sales stop at 10:00, confirming the sell out.",
    ],
    traps: [
      "Reading Saturday's zero leftovers as a perfect plan when it is censored demand.",
      "Treating every leftover as full waste; the half price tray recovers some value.",
      "Jumping to marketing or Instagram; demand is not the bottleneck.",
      "Assuming Saturday output can grow for free; ovens are full until 9:00 and an earlier start needs staff hours.",
    ],
    unknowns: [
      "True Saturday demand and how many turned away customers buy something else.",
      "How much of the half price tray actually sells.",
      "Whether Friday evenings really can surprise, as Salma believes.",
    ],
    kpis: ["Share of daily production left at closing, by product", "Saturday ka'ak sell out time", "Friday leftover units"],
    readiness: "Strong host. Owner engaged and willing, nine years operating, authority to change the batch plan tonight, a paper tally plus a till that reports by hour, safe premises with the kitchen off limits during production. Three hours a week in the afternoons.",
    conflicts: "Lead candidate Bakery chain manager is Salma's cousin and should not coach this squad. Applicant Candidate K lives nearby and did her micro task at this bakery.",
    recommendation: "nominate",
  },
};
