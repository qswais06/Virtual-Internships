import type { CaseStudy, Cell } from "../../types";
import { col, q, section, textBlocks } from "../build";
import weekly from "../data/saleh-weekly.json";
import orders from "../data/saleh-orders.json";
import hourly from "../data/saleh-hourly.json";

export const saleh: CaseStudy = {
  id: "saleh",
  number: "SWAT C03",
  name: "Falafel restaurant",
  title: "The Lunch Rush Goes Online",
  kind: "Falafel and hummus restaurant",
  area: "Downtown (Al Balad), Amman",
  teaser: "Delivery orders are up 53 percent in twelve weeks. The rating is falling just as fast.",
  arrivesDay: 2,
  readingMinutes: 25,
  owner: { name: "Qais Swais", role: "Runs delivery at the falafel restaurant", voice: "Energetic, ambitious business graduate, quick replies, uses numbers from the delivery app, a bit frustrated with the owner's caution, respectful about him." },
  facts: [
    { label: "Founded", value: "1986 (cart), shop since 1994" },
    { label: "Team", value: "Owner, delivery manager and 6 staff" },
    { label: "Open", value: "7:00 to 23:00 daily" },
    { label: "Delivery rating", value: "3.9, falling" },
  ],
  cover: { scene: "falafel", tint: "#F3E7CF", accent: "#8A5A12" },
  sections: [
    section("open", "Thursday, 13:10", [
      "At 13:10 on a Thursday the tablet on the cashier's counter at the falafel restaurant chimed for order 1187: two falafel sandwiches, a hummus plate, fries and extra pickles for an office in Shmeisani. The cashier printed the ticket and clipped it to the rail above the fryer, behind eleven tickets for customers standing in a queue that reached the door.",
      "Fourteen minutes later the order was assembled and bagged by whoever had a free hand. The pickles were not in the bag; the box of delivery extras under the counter had been empty since noon. The rider had already been waiting for six minutes. The food arrived in Shmeisani lukewarm. That evening the customer left one star and a sentence Qais Swais has now read many times.",
      q("Used to be the best falafel in Amman. Now it is the coldest.", "Review on the delivery app delivery app"),
    ]),
    section("business", "The business", [
      "The falafel restaurant began in 1986 as a cart on King Talal Street run by the owner's father. In 1994 the family moved into a narrow two storey shop on a lane off the street. The owner, 58, has run it since his father retired. The ground floor holds the kitchen, the counter and eight stools; upstairs there are twenty seats.",
      "The menu has barely changed in thirty years (Exhibit 5): falafel sandwiches, falafel by the piece, hummus, fool, msabaha, fatteh and fries, with sweet tea. A falafel sandwich costs 40 piasters at the counter. The restaurant is famous in Downtown for its falafel, fried to order in two large fryers by the head fryer, who has worked there for thirty years.",
      "In 2023 the owner hired Qais to run delivery, after a business degree and two years in sales. In March 2025 he put the restaurant on the delivery app, Amman's second largest delivery app. Delivery prices are 20 percent higher than at the counter, and the delivery app takes a 22 percent commission on each order.",
    ]),
    section("customers", "Customers", [
      "Walk in customers are a mix of shopkeepers and workers from the Downtown markets, shoppers, students and, at weekends, tourists. Most pay under two dinars. Friday mornings bring families who buy large takeaway orders for breakfast.",
      "Delivery customers are different. They are mostly offices and apartments in Shmeisani, Abdali and Jabal Amman, and they order at lunch. The average delivery order is about JOD 6.80, more than three times the average counter ticket. Exhibit 4 shows how tickets and orders spread across a typical weekday.",
    ]),
    section("growth", "Growth, and a falling rating", [
      "Delivery has grown quickly. Orders rose from 172 in the week of 6 July to 263 in the week of 21 September (Exhibit 1). Over the same twelve weeks the restaurant's rating on the delivery app fell from 4.6 to 3.9, and complaints rose from 3 a week to 15. In September the delivery app emailed a warning (Exhibit 7).",
      "Qais read the last eight weeks of written complaints and sorted them into types (Exhibit 2). Then, on two busy days in the week of 21 September, he recorded the timing of 40 delivery orders himself: when each order arrived on the tablet, when it was packed, and how long the bag waited for a rider (Exhibit 3).",
      q("We are getting more orders every week and the app is about to bury us. It is the best problem and the worst problem at the same time.", "Qais Swais"),
    ]),
    section("ops", "How lunch works", [
      "At lunch, from about 12:30 to 14:15, the shop serves a queue of walk in customers and a stream of delivery orders at the same time, with the same two fryers. Tickets for both go on the same rail in the order they arrive. The head fryer fries; the sandwich maker assembles plates and sandwiches; a nephew works the till; two helpers clear tables, wash and refill.",
      "Nobody is assigned to packing. Delivery orders are bagged by whoever has a free moment, usually the nephew at the till between customers. Delivery extras, such as bread, pickles, tahini cups and napkins, are kept in a box under the counter that someone is supposed to refill in the morning. Qais handles suppliers and the bank most mornings and is often out until about 13:00.",
      "Exhibit 6 contains Suhail's notes from interviews with the owner, Qais, the head fryer and the sandwich maker.",
    ]),
    section("money", "Money", [
      "The restaurant is profitable. The owner pays JOD 900 a month in rent on a lease his father signed decades ago. Food costs about a third of revenue, and wages for six staff come to about JOD 5,200 a month. Qais estimates that delivery now brings in about JOD 7,500 a month before commission, against roughly JOD 17,000 at the counter.",
      "The owner is not convinced delivery is worth it after commission and packaging. Qais thinks it is the future of the restaurant, and that a rating below 4.0 will push them down the app's search results just as they were winning.",
    ]),
    section("ask", "What the owner's family wants", [
      "Qais asked Balesh for a squad to fix delivery. The owner agreed, with conditions: no filming in the kitchen, no changes to recipes, and nothing that slows down Friday lunch. Qais can give about four hours a week. The owner says he will meet the students \"when needed.\"",
      "Decisions about the kitchen, the staff and the counter belong to the owner. Qais controls the delivery app, the delivery menu and the packaging.",
      q("The shop is the shop. Delivery is Qais's project. If he wants students, fine, but my kitchen works the way it works.", "The owner, owner"),
    ]),
  ],
  exhibits: [
    {
      id: "saleh-x1", number: "1", kind: "table", title: "The delivery app weekly summary, 12 weeks", source: "The delivery app restaurant dashboard, exported by Qais",
      columns: [col("week", "Week starting", "text"), col("orders", "Orders"), col("rating", "Rating", "dec1"), col("complaints", "Complaints"), col("rate", "Complaints per 100 orders", "dec1"), col("late", "Orders flagged late")],
      rows: weekly as Cell[][],
      chart: { type: "line", x: "week", series: ["orders", "complaints"], label: "Orders and complaints per week" },
      notes: ["Rating is the rolling average shown on the app that week.", "Late means delivered after the time promised to the customer, whatever the cause."],
    },
    {
      id: "saleh-x2", number: "2", kind: "table", title: "Written complaints by type, last 8 weeks (48 reviews)", source: "Sorted by Qais from the delivery app reviews",
      columns: [col("type", "Type", "text"), col("count", "Reviews"), col("example", "Typical wording", "text", true)],
      rows: [
        ["Cold on arrival", 15, "Falafel was cold and soggy, hummus was fine."],
        ["Missing items", 14, "No bread, no pickles, no tahini. Paid for extra pickles."],
        ["Late", 9, "Took over an hour at lunchtime."],
        ["Wrong item", 5, "Ordered fatteh, got fool."],
        ["Leaking packaging", 5, "Hummus oil leaked all over the bag."],
      ],
      notes: ["Only some complaints come with a written review; Exhibit 1 counts all complaints."],
    },
    {
      id: "saleh-x3", number: "3", kind: "table", title: "Timing of 40 delivery orders on two busy days", source: "Recorded by Qais, week of 21 September",
      intro: "Pack time: minutes from the order arriving on the tablet to the bag being sealed. Bag waited: minutes the sealed bag sat on the counter before a rider took it.",
      columns: [col("day", "Day", "text"), col("in", "Order in", "text"), col("items", "Items"), col("packed", "Bag sealed", "text"), col("pack", "Pack time (min)"), col("wait", "Bag waited (min)"), col("rush", "During lunch rush", "text"), col("issue", "Complaint afterwards", "text")],
      rows: orders as Cell[][],
      notes: ["Lunch rush is 12:30 to 14:15.", "A blank complaint cell means no complaint was received for that order."],
    },
    {
      id: "saleh-x4", number: "4", kind: "table", title: "Average weekday tickets by hour", source: "Till and the delivery app, average of September weekdays",
      columns: [col("hour", "Hour", "text"), col("walk", "Walk in and takeaway tickets"), col("delivery", "Delivery orders")],
      rows: hourly as Cell[][],
      chart: { type: "bar", x: "hour", series: ["walk", "delivery"], label: "Tickets by hour" },
    },
    {
      id: "saleh-x5", number: "5", kind: "table", title: "Menu and prices", source: "The falafel restaurant",
      columns: [col("item", "Item", "text", true), col("counter", "Counter price (JOD)", "jod2"), col("delivery", "Delivery price (JOD)", "jod2")],
      rows: [
        ["Falafel sandwich", 0.4, 0.5], ["Falafel, per piece", 0.05, 0.06], ["Hummus plate", 1.25, 1.5], ["Fool plate", 1.25, 1.5],
        ["Msabaha", 1.5, 1.8], ["Fatteh hummus", 2.0, 2.4], ["Fries, medium", 0.75, 0.9], ["Sweet tea", 0.35, null],
        ["Extra pickles and bread", 0, 0.25],
      ],
      notes: ["The delivery app takes 22 percent of the delivery price. Packaging costs about JOD 0.18 an order."],
    },
    {
      id: "saleh-x6", number: "6", kind: "text", title: "Interview notes", source: "Suhail Qubti, 23 September 2026",
      blocks: textBlocks("saleh-x6", [
        "The owner (owner). Proud of thirty years of quality. Thinks delivery customers \"want restaurant food in a plastic box and then complain.\" Will not change recipes or the fryer. Asked about media: \"Two years ago a woman with a big phone filmed our kitchen while we were cleaning and put us last on her list of Downtown falafel. We lost a month of customers. No cameras.\" Would meet students twice during the sprint, not every week.",
        "Qais (delivery manager). Built the delivery app menu himself. Wants a packing station but says the owner worries about space. Thinks a dedicated packer at lunch would fix most problems, but the owner says there is no budget for another salary. Has full access to the delivery app dashboard and can export data.",
        "The head fryer (fryer, 30 years). \"At lunch I fry for the rail, ticket by ticket. I don't know which ticket is delivery and which is the man standing in front of me. The man in front of me shouts louder.\"",
        "The sandwich maker (plates and sandwiches). \"The extras box is supposed to be filled in the morning. If it is empty at lunch nobody has time to go upstairs to the store room. So the bag goes without pickles.\" Suggested putting delivery tickets on a different colour paper.",
        "Nephew at the till. Packs delivery bags between customers. Says he checks the order on the tablet \"when I can\" but the queue comes first.",
      ]),
    },
    {
      id: "saleh-x7", number: "7", kind: "chat", title: "Notice from the delivery app", source: "Email to the restaurant account, 18 September 2026",
      people: ["Delivery app partner team", "Qais"],
      messages: [
        { id: "saleh-x7.1", from: "Delivery app partner team", time: "18 Sep, 10:02", text: "Hello the falafel restaurant team. Your restaurant rating has dropped below 4.0 this week. Restaurants rated below 4.0 for four consecutive weeks are shown lower in search results and are not eligible for featured placements." },
        { id: "saleh-x7.2", from: "Delivery app partner team", time: "18 Sep, 10:02", text: "The most common issues reported by your customers are food temperature and missing items. Restaurant preparation time at lunch is above the average for your area." },
        { id: "saleh-x7.3", from: "Qais", time: "18 Sep, 11:40", text: "Thank you. How long do we have before the ranking changes?" },
        { id: "saleh-x7.4", from: "Delivery app partner team", time: "18 Sep, 15:15", text: "The four week window started on the week of 14 September. If your rating returns to 4.0 or above, the count resets." },
      ],
    },
  ],
  requestables: [
    {
      id: "saleh-r-layout", title: "How a delivery order moves through the shop", from: "owner",
      describe: "Qais's sketch of the ground floor and the path of a delivery order from tablet to rider, showing where packing happens.",
      keywords: ["layout", "kitchen", "counter", "space", "where", "packing station", "floor plan", "map", "sketch", "flow", "process"],
      reply: "I drew how an order moves through the ground floor. The problem is the corner at the end. That is where bags get packed, and it is also where people pay.",
      delay: "minutes",
      exhibit: {
        id: "saleh-r1", number: "R1", kind: "flow", title: "Path of a delivery order at lunch", source: "Sketched by Qais Swais",
        steps: [
          { id: "tablet", label: "Tablet chimes at the till", who: "Nephew at the till" },
          { id: "rail", label: "Ticket printed and clipped to the rail", who: "Nephew at the till" },
          { id: "fry", label: "Fried in rail order with walk in tickets", who: "The head fryer" },
          { id: "build", label: "Plates and sandwiches assembled", who: "The sandwich maker" },
          { id: "pack", label: "Bagged with extras from the box", who: "Whoever is free" },
          { id: "rider", label: "Bag waits on the till counter for the rider", who: "Rider" },
        ],
        gap: { from: 3, to: 4, label: "Nobody owns packing at lunch" },
        note: "The till counter is about 1.5 metres wide. There is an unused shelf by the stairs that Qais thinks could hold a packing station.",
      },
    },
    {
      id: "saleh-r-riders", title: "Rider time at the restaurant", from: "ops",
      describe: "The delivery app export of how long riders wait at the restaurant between arrival and pickup, by time of day.",
      keywords: ["rider", "driver", "pickup", "courier", "wait", "delivery time", "arrival", "dispatch"],
      reply: "I asked Qais to export the rider data from the delivery app. It measures how long riders stand in the shop waiting for the bag.",
      delay: "minutes",
      exhibit: {
        id: "saleh-r2", number: "R2", kind: "table", title: "Average rider wait at the restaurant, September", source: "The delivery app export via Qais",
        columns: [col("band", "Time of day", "text"), col("orders", "Orders"), col("wait", "Rider wait before pickup (min)", "dec1")],
        rows: [["Before 12:30", 236, 3.8], ["12:30 to 14:15", 412, 10.6], ["14:15 to 18:00", 198, 4.1], ["After 18:00", 214, 3.5]],
        notes: ["A long rider wait means the rider arrived before the bag was ready."],
      },
    },
    {
      id: "saleh-r-money", title: "Monthly sales split, counter versus delivery", from: "owner",
      describe: "Six months of counter revenue, delivery revenue, the delivery app commission and packaging cost.",
      keywords: ["revenue", "sales", "money", "profit", "commission", "financial", "margin", "worth it", "income", "cost"],
      reply: "Here is the split for the last six months. The owner looks at the commission line and gets angry. I look at the delivery line and get excited.",
      delay: "minutes",
      exhibit: {
        id: "saleh-r3", number: "R3", kind: "table", title: "Monthly sales, April to September 2026 (JOD)", source: "Till totals and the delivery app statements",
        columns: [col("m", "Month", "text"), col("counter", "Counter sales"), col("delivery", "Delivery sales"), col("commission", "The delivery app commission"), col("packaging", "Delivery packaging")],
        rows: [["Apr 26", 17600, 4350, 957, 115], ["May 26", 17900, 4620, 1016, 122], ["Jun 26", 16800, 4800, 1056, 127], ["Jul 26", 16200, 5120, 1126, 136], ["Aug 26", 16900, 6240, 1373, 165], ["Sep 26", 17300, 7480, 1646, 198]],
        chart: { type: "line", x: "m", series: ["counter", "delivery"], label: "Counter and delivery sales" },
      },
    },
    {
      id: "saleh-r-saleh", title: "Who decides, and how involved the owner will be", from: "ops",
      describe: "Suhail's follow up call with the owner about his involvement, decision rights and media rules.",
      keywords: ["owner", "decision", "authority", "saleh", "agree", "approval", "father", "involvement", "commitment", "time"],
      reply: "I called the owner again. He was polite and clear. He will join the target meeting in week one and the handover at the end, nothing in between. He said Qais can try a packing station \"if it fits and nobody trips over it.\" No filming, at all.",
      delay: "minutes",
    },
  ],
  teaching: {
    coreIssue: "Delivery grew 53 percent in twelve weeks without anyone owning packing or dispatch. At lunch, delivery tickets queue behind walk in tickets on one rail, bags are packed by whoever is free, and the extras box runs empty. Lunch pack times roughly double, a third of lunch orders in the sample drew complaints, and the rating fell from 4.6 to 3.9 with a ranking penalty approaching.",
    primary: "operations",
    secondary: ["customer"],
    evidence: [
      "Exhibit 3: median pack time about 20 minutes in the rush against about 8 to 9 minutes outside it; 8 of 24 rush orders drew complaints, none of 16 outside it.",
      "Exhibit 2: cold food and missing items are 29 of 48 written complaints.",
      "Exhibit 6: no packing owner, extras box not refilled, fryer cannot tell delivery tickets apart.",
      "Exhibit 7: the four week ranking window started on 14 September.",
      "Requestable R2: riders wait over 10 minutes at lunch, so riders are not the cause.",
    ],
    traps: [
      "Blaming riders or the platform.",
      "Proposing marketing; demand is growing, fulfilment is failing.",
      "Proposing recipe or fryer changes the owner has ruled out.",
      "Ignoring the split authority between the owner and Qais.",
    ],
    unknowns: ["Whether the owner will commit time and space", "Whether a lunch packer is affordable", "Effect of changes on walk in service"],
    kpis: ["Complaints per 100 delivery orders", "Median lunch pack time", "The delivery app rating"],
    readiness: "Mixed. Qais is highly engaged and controls delivery data and packaging; the owner owns the kitchen and is lukewarm, available for only two touchpoints, and bans filming. Nominate with conditions: the owner's explicit agreement to a packing station trial.",
    conflicts: "Lead candidate Food creator's 2024 reel ranked the restaurant last and the owner still resents it. Applicant Candidate O's kitchen experience fits the packing problem.",
    recommendation: "conditional",
  },
};
