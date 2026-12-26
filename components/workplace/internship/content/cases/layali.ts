import type { CaseStudy, Cell } from "../../types";
import { col, q, section, textBlocks } from "../build";
import months from "../data/layali-months.json";
import late from "../data/layali-late.json";

export const layali: CaseStudy = {
  id: "layali",
  number: "SWAT C06",
  name: "Guesthouse",
  title: "Booked, but Not by Us",
  kind: "Nine room guesthouse with a rooftop café",
  area: "Jabal Al Weibdeh, Amman",
  teaser: "Guests love the rooftop. Booking sites take JOD 15,000 a year. The owner is rarely in town.",
  arrivesDay: 4,
  readingMinutes: 22,
  owner: { name: "Salma Nsour", role: "Manager, the guesthouse", voice: "Capable, warm, honest about her limits, slightly frustrated that decisions sit with the owner. Professional hospitality tone, replies in clear paragraphs." },
  facts: [
    { label: "Opened", value: "2019" },
    { label: "Rooms", value: "9, plus a rooftop café" },
    { label: "Booked through apps", value: "78 percent of nights" },
    { label: "Owner", value: "Often travelling" },
  ],
  cover: { scene: "guesthouse", tint: "#E2E9F3", accent: "#2E4F86" },
  sections: [
    section("open", "01:30, an alley in Weibdeh", [
      "At 01:30 on a Sunday in September, a couple from Lyon stood with their suitcases in a stepped alley below Paris Circle in Jabal Al Weibdeh, looking for a green door. Their flight had landed late. The night porter at the guesthouse had gone home at 23:00. The code for the key box had been sent to them that afternoon through the booking app, where it sat unread.",
      "They called the number on the guesthouse website. It rang in Istanbul, where the owner, the guesthouse owner, was asleep in a hotel with a tour group he was leading. Eventually a neighbour heard them and phoned the manager, Salma Nsour, who drove over in her pyjamas.",
      q("Lovely place, wonderful breakfast, terrible arrival. Nobody should have to wake a neighbour to get into their room.", "Review on StayFinder"),
    ]),
    section("business", "The business", [
      "The guesthouse owner, 46, bought a 1950s stone house in Jabal Al Weibdeh in 2018 and spent a year restoring it. The guesthouse opened in 2019 with nine rooms over three floors and a rooftop café with a view across to the Citadel. The café is open to the public from 10:00 to 23:00.",
      "The guesthouse owner's main business is a tour company, which runs group trips around Jordan and to Turkey and Egypt. He travels for much of the year. Since 2022 the guesthouse has been run day to day by Salma Nsour, 35, who previously worked at the front desk of a large hotel in Amman. She is supported by two housekeepers, a night porter who works from 19:00 to 23:00, and two café staff.",
      "Salma handles guests, staff, suppliers and the café. The guesthouse owner keeps pricing, the website and the booking apps for himself, and manages them from his phone.",
    ]),
    section("guests", "Guests and how they book", [
      "Most guests are international: Europeans make up almost half, followed by visitors from the Gulf, Jordanians on weekend breaks, and others. They stay two or three nights on average, often at the start or end of a trip to Petra and Wadi Rum.",
      "Most bookings come through two booking apps: StayFinder, which charges a 15 percent commission, and TripNest, which charges 18 percent. Direct bookings, through WhatsApp, Instagram, walk ins and returning guests, make up the rest. Exhibit 1 shows twelve months of room nights, prices and channels.",
      "The guesthouse's website was built in 2019. It has photos and a WhatsApp button but no way to book or pay online. The Instagram account has 9,800 followers, mostly attracted by sunset photos from the rooftop. Past guests are never contacted after they leave, although Salma estimates that about 140 have left an email address at check in.",
    ]),
    section("arrivals", "Late arrivals", [
      "Check in runs from 14:00 to 23:00. After that, guests are meant to use a key box by the door; the code is sent through the booking app on the day of arrival, if Salma or the porter remembers. There is no phone line staffed overnight, and the number on the website is the guesthouse owner's mobile.",
      "In August the night porter started writing late arrivals in a notebook at Salma's request. Exhibit 3 shows eight weeks of it. Reviews (Exhibit 2) praise the rooms, the breakfast and the view, and keep returning to the same complaint about arriving late at night.",
    ]),
    section("money", "Money", [
      "Over the last twelve months the guesthouse sold 2,219 room nights and earned about JOD 118,000 from rooms, at an average of JOD 44 to 61 a night depending on the season. Commissions to the two booking apps came to about JOD 14,900, which the guesthouse owner describes as \"a full time salary going to a company in another country.\"",
      "The rooftop café adds JOD 3,000 to 4,500 a month, most of it from guests (Exhibit 6). Staff, utilities, breakfast, laundry and maintenance take most of the rest. The guesthouse owner says the guesthouse makes \"a reasonable profit\" but has not shared figures beyond the rooms data.",
    ]),
    section("people", "Who decides", [
      "Salma is respected by guests and staff alike. Suhail's notes from their conversation are in Exhibit 4. She would welcome a squad but is open about what she cannot do: she cannot change prices, edit the website, or reply to booking app messages from the main account, because only the guesthouse owner holds those logins.",
      "The guesthouse owner's reply to Balesh's invitation is in Exhibit 5. He was enthusiastic, and brief.",
    ]),
    section("ask", "What the guesthouse wants", [
      "The guesthouse owner wants more direct bookings and fewer commissions. Salma wants late arrivals to stop being the worst moment of a guest's stay. Both would welcome a squad. Salma can give four hours a week and is on site daily. The guesthouse owner says he will be available \"on WhatsApp.\"",
      "The guesthouse has a back office where students could work, and the rooftop is quiet in the mornings.",
    ]),
  ],
  exhibits: [
    {
      id: "layali-x1", number: "1", kind: "table", title: "Rooms and booking channels by month, October 2025 to September 2026", source: "Booking app statements and Salma's room sheet",
      columns: [col("m", "Month", "text"), col("nights", "Room nights sold"), col("occ", "Occupancy (%)", "int"), col("adr", "Average price per night (JOD)", "int"), col("rev", "Room revenue (JOD)"), col("direct", "Direct nights"), col("sf", "StayFinder nights"), col("tn", "TripNest nights"), col("comm", "Commission paid (JOD)")],
      rows: months as Cell[][],
      chart: { type: "bar", x: "m", series: ["direct", "sf", "tn"], label: "Room nights by channel", stacked: true },
      notes: ["StayFinder charges 15 percent and TripNest 18 percent of the room price.", "Direct includes WhatsApp, Instagram, walk ins and returning guests."],
    },
    {
      id: "layali-x2", number: "2", kind: "reviews", title: "Selected guest reviews", source: "StayFinder and TripNest, selected by Suhail Qubti",
      items: [
        { id: "layali-x2.1", author: "Guest, France", rating: 4, when: "September", text: "Beautiful old house, breakfast on the roof was a dream. Arrival after midnight was stressful, no one answered." },
        { id: "layali-x2.2", author: "Ahmed, UAE", rating: 5, when: "September", text: "Salma made us feel at home. Great location to walk to Downtown." },
        { id: "layali-x2.3", author: "Guest, Germany", rating: 3, when: "August", text: "We received the key code after we arrived, through the app. Waited 25 minutes in the street." },
        { id: "layali-x2.4", author: "Guest, Spain", rating: 5, when: "August", text: "Best rooftop in Amman. We booked again directly for our last night and got a better price." },
        { id: "layali-x2.5", author: "Sam, UK", rating: 4, when: "August", text: "Lovely rooms, but the café gets loud until 11 on weekends." },
        { id: "layali-x2.6", author: "Guest, Jordan", rating: 5, when: "July", text: "A weekend escape in our own city. Staff are wonderful." },
        { id: "layali-x2.7", author: "Guest, Netherlands", rating: 3, when: "July", text: "Taxi driver could not find the place at night and nobody picked up the phone." },
        { id: "layali-x2.8", author: "Guest, Kuwait", rating: 4, when: "June", text: "Clean, quiet rooms. Wish there was a way to book on the website." },
        { id: "layali-x2.9", author: "Guest, Italy", rating: 5, when: "May", text: "Salma gave us the best restaurant tips. We will come back and book with them directly." },
        { id: "layali-x2.10", author: "Guest, Canada", rating: 4, when: "April", text: "Stunning views, simple rooms. Late check in instructions were confusing." },
      ],
    },
    {
      id: "layali-x3", number: "3", kind: "table", title: "Late arrivals logged by the night porter, last 8 weeks", source: "Night porter's notebook",
      columns: [col("week", "Week starting", "text"), col("arrivals", "Arrivals after 23:00"), col("problems", "Arrivals with a problem"), col("note", "Example from the notebook", "text", true)],
      rows: late as Cell[][],
    },
    {
      id: "layali-x4", number: "4", kind: "text", title: "Conversation with Salma", source: "Suhail Qubti, 26 September 2026",
      blocks: textBlocks("layali-x4", [
        "On authority: \"I run everything except the things that matter for bookings. I cannot change a price, I cannot edit the website, I cannot see the booking app messages unless the guesthouse owner forwards them. He is a good owner, but he is everywhere at once.\"",
        "On late arrivals: \"I can change what the porter does, and I can write better arrival messages. But the messages go through the app, and the app is on the guesthouse owner's phone. I have asked him for access twice.\"",
        "On direct bookings: \"Guests ask me at breakfast how to book directly next time. I give them my WhatsApp. I have no list, no system, nothing to send them.\"",
        "On a squad: \"I would love students here. But if they need the guesthouse owner for decisions, they will wait. Ask him when he is in Amman next.\"",
      ]),
    },
    {
      id: "layali-x5", number: "5", kind: "chat", title: "The guesthouse owner's reply to the SWAT invitation", source: "WhatsApp, forwarded by Suhail Qubti",
      people: ["Suhail (Balesh)", "The guesthouse owner"],
      messages: [
        { id: "layali-x5.1", from: "Suhail (Balesh)", time: "20 Sep, 11:05", text: "Hi the guesthouse owner, thank you for meeting last week. The SWAT sprint runs 8 November to 5 December. Hosts commit about three hours a week, plus the target meeting in week one and the handover. Would that work for you?" },
        { id: "layali-x5.2", from: "The guesthouse owner", time: "21 Sep, 23:48", text: "Hi Suhail! Happy to have students, great initiative. I am travelling a lot in November with groups but Salma can handle them, she is the best. Direct bookings are the dream, we pay a fortune to these platforms. Let's do it." },
        { id: "layali-x5.3", from: "Suhail (Balesh)", time: "22 Sep, 09:10", text: "Great. Salma mentioned some decisions need you, like pricing and the booking accounts. Could you give her access during the sprint?" },
        { id: "layali-x5.4", from: "The guesthouse owner", time: "24 Sep, 22:31", text: "Let's discuss when I am back. Thanks!" },
      ],
    },
    {
      id: "layali-x6", number: "6", kind: "table", title: "Rooftop café, last six months (JOD)", source: "Café till",
      columns: [col("m", "Month", "text"), col("guests", "Sales to guests"), col("public", "Sales to the public"), col("total", "Total")],
      rows: [["Apr 26", 3120, 1340, 4460], ["May 26", 2980, 1210, 4190], ["Jun 26", 2240, 990, 3230], ["Jul 26", 2010, 1080, 3090], ["Aug 26", 2150, 1170, 3320], ["Sep 26", 2860, 1130, 3990]],
    },
  ],
  requestables: [
    {
      id: "layali-r-calendar", title: "The guesthouse owner's availability during the sprint", from: "ops",
      describe: "The guesthouse owner's travel calendar for November and December, shared by his tour company office.",
      keywords: ["calendar", "schedule", "available", "availability", "travel", "november", "december", "when", "in amman", "tariq", "owner time", "meet"],
      reply: "I asked his tour company's office for the guesthouse owner's schedule. It does not look good for the sprint window.",
      delay: "minutes",
      exhibit: {
        id: "layali-r1", number: "R1", kind: "table", title: "The guesthouse owner's travel, November and December 2026", source: "The tour company's office",
        columns: [col("dates", "Dates", "text"), col("where", "Where", "text"), col("note", "Note", "text", true)],
        rows: [["1 to 7 Nov", "Amman", "Office days"], ["8 to 19 Nov", "Turkey", "Leading a group, limited signal"], ["20 to 22 Nov", "Amman", "Two days between groups"], ["23 Nov to 2 Dec", "Egypt", "Leading a group"], ["3 Dec onward", "Amman", ""]],
      },
    },
    {
      id: "layali-r-access", title: "Who can change prices, the website and booking messages", from: "owner",
      describe: "Salma's confirmation of which accounts and decisions she controls.",
      keywords: ["login", "access", "ota", "authority", "permission", "who decides", "decision", "account", "website", "pricing", "change price"],
      reply: "Honestly: I control the porter, housekeeping, the café, breakfast and how we welcome guests. Prices, the website and both booking app accounts are the guesthouse owner's. I have asked for access twice. If the students want to change anything there, it waits for him.",
      delay: "minutes",
    },
    {
      id: "layali-r-repeat", title: "Past guests and direct booking requests", from: "owner",
      describe: "Salma's count of past guest emails and how many guests asked about booking directly.",
      keywords: ["repeat", "past guests", "email list", "returning", "loyal", "direct booking", "book directly", "crm", "contact list"],
      reply: "About 140 guests left an email at check in since last year. We never wrote to any of them. At breakfast I would say two or three guests a week ask how to book directly next time.",
      delay: "minutes",
    },
    {
      id: "layali-r-porter", title: "What the night porter does", from: "owner",
      describe: "The night porter's duties, hours and what happens after 23:00.",
      keywords: ["porter", "night", "check in", "after hours", "key box", "late", "arrival process", "night shift"],
      reply: "Our porter, the night porter, works 19:00 to 23:00. He carries bags, answers the door, and should send the key box code to anyone arriving late. After 23:00 there is nobody. Extending his shift to 1:00 would cost about JOD 120 a month more.",
      delay: "minutes",
    },
  ],
  teaching: {
    coreIssue: "The guesthouse depends on booking apps for 78 percent of room nights, paying about JOD 14,900 a year in commission, and late arrivals are badly handled. The opportunity is real, but host readiness is weak: the owner will be abroad for almost the entire sprint, and the manager who is present has no authority over prices, the website or booking accounts.",
    primary: "marketing",
    secondary: ["finance", "customer"],
    evidence: [
      "Exhibit 1: direct nights about 22 percent; commission about JOD 14,900 on JOD 118,000 room revenue.",
      "Exhibit 3: 40 late arrivals in eight weeks, 12 with problems.",
      "Exhibit 4 and 5: Salma lacks access; the guesthouse owner defers the access question.",
      "Requestable R1: the guesthouse owner is away 8 to 19 November and 23 November to 2 December, covering almost all of the 8 November to 5 December sprint.",
      "Exhibit 2: guests ask to book directly; the website cannot take bookings.",
    ],
    traps: [
      "Being dazzled by the commission figure and nominating without checking readiness.",
      "Assuming Salma can approve changes.",
      "Designing a squad around decisions nobody present can make.",
    ],
    unknowns: ["Whether the guesthouse owner will delegate in writing", "Overall profitability", "Guests' willingness to book direct for a lower price"],
    kpis: ["Share of room nights booked directly", "Late arrivals with a problem per week"],
    readiness: "Weak for Cohort 1. Owner unavailable for most of the sprint, decision rights and data access held by the owner only. Defensible options: hold for Cohort 2, or a narrow conditional nomination limited to the late arrival process Salma controls, if the guesthouse owner delegates in writing.",
    conflicts: "Lead candidate Hospitality consultant fits the sector but knows the guesthouse owner socially and sees the program as a source of consulting clients.",
    recommendation: "hold",
  },
};
