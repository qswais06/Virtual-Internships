import type { CaseStudy, Cell } from "../../types";
import { col, q, section, textBlocks } from "../build";
import gbp from "../data/sukkar-gbp.json";
import dayparts from "../data/sukkar-dayparts.json";

export const sukkar: CaseStudy = {
  id: "sukkar",
  number: "SWAT C05",
  name: "Dessert shop",
  title: "Zarqa's Best Kept Secret",
  kind: "Dessert shop",
  area: "New Zarqa, Zarqa",
  teaser: "A queue out the door on Friday night, an empty shop on Monday afternoon, and 41 Google reviews.",
  arrivesDay: 3,
  readingMinutes: 22,
  owner: { name: "Qais Swais", role: "Owner, the dessert shop", voice: "Proud craftsman, generous, plain spoken, not very digital. Short messages, sometimes voice note style. His nephew helps with anything online." },
  facts: [
    { label: "Founded", value: "2015" },
    { label: "Seats", value: "12" },
    { label: "Open", value: "11:00 to 23:30 (Friday from 13:00)" },
    { label: "Google", value: "4.7 from 41 reviews" },
  ],
  cover: { scene: "knafeh", tint: "#F7E3D3", accent: "#C2541C" },
  sections: [
    section("open", "Friday 22:15, and Monday 15:00", [
      "At 22:15 on a Friday in September there were 23 people in the queue outside the dessert shop, on a side street in New Zarqa. Qais Swais was cutting into the third tray of the night, the cheese stretching in long white threads under the orange crust while children pressed against the glass to watch.",
      "At 15:00 the following Monday, the same shop was empty. One counter assistant was scrolling her phone; the other was wiping trays that were already clean.",
      "A customer who had come from Amman with her cousin that Friday asked Qais the question he hears more and more often: why had she never heard of this place? Suhail later typed \"knafeh Zarqa\" into Google Maps on his phone. The dessert shop appeared seventh, with a listed closing time of 21:00. The shop closes at 23:30.",
      q("I make the best knafeh in Zarqa. People who taste it come back. The problem is they don't taste it.", "Qais Swais, owner"),
    ]),
    section("business", "The business", [
      "Qais, 39, trained for eight years at a large sweets maker in Zarqa before opening the dessert shop in 2015 with his savings and a partner who left in 2018. The shop is about 60 square metres with twelve seats, a long glass counter and an open window onto the round copper trays, so customers can watch the knafeh being turned and cut.",
      "The product is the business (Exhibit 1). Qais makes knafeh nabulsieh and knafeh khishneh, sold by the portion or by the kilo, plus halawet el jibn and muhallabia. He buys his cheese from a family supplier who has served him since he opened and he will not switch, even though the price has risen. Knafeh is made fresh in trays through the day: about six trays on weekdays and ten on Thursdays and Fridays. He rarely has more than a tray left at closing.",
      "The dessert shop is open from 11:00 to 23:30, and from 13:00 on Fridays. Qais makes and cuts the knafeh himself, with two counter staff and a part time washer.",
    ]),
    section("customers", "Customers", [
      "In September, Suhail and Qais's nephew the nephew asked 80 customers on Friday and Saturday nights two short questions: where they live, and how they first heard about the shop (Exhibit 4). Most live nearby and most came because someone told them.",
      "The weekly pattern is steep (Exhibit 3). Thursday and Friday nights are packed with families. Weekday afternoons are quiet, even though Zarqa's schools and the Hashemite University are not far away. Qais says weekday afternoons used to be better before two competitors opened branches with seating and delivery.",
      "Reviews are excellent but few (Exhibit 6). The shop has 41 Google reviews averaging 4.7. Its two best known competitors in Zarqa have many more reviews and lower ratings (Exhibit 5).",
    ]),
    section("online", "How people find the dessert shop", [
      "Qais is not online by temperament. The nephew set up the Google listing in 2019 and the Instagram account in 2020. Qais has access to the Google listing's insights through his phone but has never opened them; the nephew exported twelve weeks for Suhail (Exhibit 2).",
      "The nephew posted on Instagram two or three times a month until he started university this year. Since mid August there have been no posts at all (Exhibit 7). The best performing posts were short videos of the cheese being pulled. The account has 2,100 followers.",
      "The dessert shop is not on any delivery app. Qais has been approached by a delivery app twice and has hesitated, because he worries that knafeh does not travel well and because, as he puts it, the app takes a quarter of the price.",
      q("My cousin films the cheese with his phone and the video goes everywhere. Then nobody posts for two months. We are not consistent. I know it.", "Qais Swais"),
    ]),
    section("money", "Money", [
      "Outside Ramadan, the dessert shop takes about JOD 10,000 a month. During Ramadan revenue roughly doubles. Ingredients, mostly cheese, semolina, sugar syrup and ghee, cost about 40 percent of sales. Rent is a modest JOD 450, wages for three staff come to about JOD 1,300 including social security, and Qais's profit before his own pay is usually between JOD 3,500 and JOD 4,000 a month.",
      "Qais has set aside JOD 150 a month for marketing and has not spent it. He is unsure what to spend it on, and suspicious of anyone who promises followers.",
    ]),
    section("ask", "What Qais wants", [
      "Qais wants two things: busier weekday afternoons, and customers from Amman who come because they found him, not because a cousin brought them. He can give about three hours a week, in the weekday afternoons when the shop is quiet. The nephew can help online in the evenings.",
      "Students would be welcome in the shop and behind the counter, though not at the trays, which he guards closely. He is happy to be filmed and would like the squad to post content, as long as nobody promises discounts without asking him.",
      "Zarqa is about 25 kilometres from central Amman. For a student living in West Amman the trip takes 40 minutes to an hour each way by bus or shared taxi.",
    ]),
  ],
  exhibits: [
    {
      id: "sukkar-x1", number: "1", kind: "table", title: "Products, prices and ingredient cost", source: "Qais Swais, September 2026",
      columns: [col("item", "Product", "text", true), col("price", "Price (JOD)", "jod2"), col("cost", "Ingredient cost (JOD)", "jod2")],
      rows: [
        ["Knafeh nabulsieh, portion", 1.75, 0.72], ["Knafeh nabulsieh, per kg", 9.0, 3.9], ["Knafeh khishneh, portion", 1.75, 0.7],
        ["Halawet el jibn, piece", 0.5, 0.18], ["Muhallabia, cup", 1.25, 0.4], ["Tea or Arabic coffee", 0.5, 0.08],
      ],
      notes: ["The average ticket is about JOD 2.05."],
    },
    {
      id: "sukkar-x2", number: "2", kind: "table", title: "Google listing insights, weekly, 6 July to 27 September", source: "Google Business Profile, exported by the nephew",
      intro: "Views: times the listing was seen. Direct searches: people searching the shop's name. Discovery searches: people searching a category such as knafeh near me.",
      columns: [col("week", "Week starting", "text"), col("views", "Views"), col("direct", "Direct searches"), col("discovery", "Discovery searches"), col("directions", "Direction requests"), col("calls", "Calls"), col("reviews", "New reviews")],
      rows: gbp as Cell[][],
      chart: { type: "line", x: "week", series: ["views", "discovery", "directions"], label: "Listing activity per week" },
    },
    {
      id: "sukkar-x3", number: "3", kind: "table", title: "Average transactions per week, by day and time", source: "Till reports, last eight weeks",
      columns: [col("day", "Day", "text"), ...dayparts.dayparts.map((d, i) => col("p" + i, d)), col("total", "Day total")],
      rows: dayparts.rows as Cell[][],
      chart: { type: "bar", x: "day", series: ["p0", "p1", "p2"], label: "Transactions by time of day" },
    },
    {
      id: "sukkar-x4", number: "4", kind: "table", title: "Customer questions, Friday and Saturday nights (80 customers)", source: "Asked by Suhail Qubti and the owner's nephew, September 2026",
      columns: [col("question", "Question", "text", true), col("answer", "Answer", "text", true), col("n", "Customers")],
      rows: [
        ["Where do you live?", "Within 2 km of the shop", 57], ["Where do you live?", "Elsewhere in Zarqa", 12], ["Where do you live?", "Amman", 9], ["Where do you live?", "Elsewhere", 2],
        ["How did you first hear about us?", "Friends or family", 50], ["How did you first hear about us?", "Walking past", 11], ["How did you first hear about us?", "Google Maps", 6], ["How did you first hear about us?", "Instagram", 5], ["How did you first hear about us?", "Other", 8],
      ],
      notes: ["Asked on the two busiest nights of the week only."],
    },
    {
      id: "sukkar-x5", number: "5", kind: "table", title: "Competitor snapshot, September 2026", source: "Public pages, collected by Suhail Qubti",
      columns: [col("name", "Shop", "text"), col("rating", "Google rating", "dec1"), col("reviews", "Google reviews"), col("followers", "Instagram followers"), col("posts", "Posts in last 30 days"), col("delivery", "On a delivery app", "text")],
      rows: [["Al Zarqa Sweets", 4.3, 1240, 18500, 22, "Yes"], ["Nabulsi House", 4.5, 680, 7900, 9, "Yes"], ["The dessert shop", 4.7, 41, 2100, 0, "No"]],
    },
    {
      id: "sukkar-x6", number: "6", kind: "reviews", title: "Recent Google reviews", source: "Google Maps",
      items: [
        { id: "sukkar-x6.1", author: "Customer", rating: 5, when: "3 weeks ago", text: "The best knafeh I have had outside Nablus. Cheese is perfect, not too salty, syrup is light." },
        { id: "sukkar-x6.2", author: "Customer", rating: 5, when: "1 month ago", text: "Came at 10pm because Google said closed at 9, it was open and full. Worth the queue." },
        { id: "sukkar-x6.3", author: "Customer", rating: 4, when: "2 months ago", text: "Amazing knafeh, small shop, hard to find parking on Friday nights." },
        { id: "sukkar-x6.4", author: "Customer", rating: 5, when: "3 months ago", text: "My family has been coming since 2016. Qais cuts it in front of you. Never disappointed." },
        { id: "sukkar-x6.5", author: "Customer", rating: 5, when: "4 months ago", text: "Drove from Amman after seeing a video. Worth it. Wish they delivered." },
        { id: "sukkar-x6.6", author: "Customer", rating: 4, when: "6 months ago", text: "Great product. The listing photos are old, the shop looks much better now." },
      ],
    },
    {
      id: "sukkar-x7", number: "7", kind: "table", title: "Last 12 Instagram posts", source: "Instagram insights, exported by the nephew",
      columns: [col("date", "Date", "text"), col("type", "Type", "text"), col("subject", "Subject", "text", true), col("reach", "Reach"), col("likes", "Likes"), col("saves", "Saves")],
      rows: [
        ["9 Apr", "Photo", "Eid opening hours", 410, 38, 2], ["16 Apr", "Video", "Cheese pull, tray 1", 9820, 812, 140], ["29 Apr", "Photo", "Knafeh by the kilo", 520, 44, 6],
        ["8 May", "Photo", "Qais at the counter", 610, 71, 3], ["21 May", "Video", "Turning the tray", 4380, 366, 58], ["3 Jun", "Photo", "Muhallabia cups", 330, 25, 1],
        ["17 Jun", "Photo", "Exam season offer", 290, 19, 0], ["1 Jul", "Video", "Cheese pull, slow motion", 6150, 540, 97], ["12 Jul", "Photo", "Family tray", 480, 40, 4],
        ["24 Jul", "Photo", "New counter", 350, 31, 1], ["4 Aug", "Video", "Night queue", 3120, 255, 21], ["14 Aug", "Photo", "Halawet el jibn", 300, 22, 2],
      ],
      notes: ["No posts since 14 August."],
    },
  ],
  requestables: [
    {
      id: "sukkar-r-listing", title: "What the Google listing actually shows", from: "ops",
      describe: "Suhail's check of the Google listing details: hours, category, photos, menu, phone.",
      keywords: ["google", "listing", "maps", "profile", "hours", "photos", "category", "business profile", "search", "found online"],
      reply: "I went through the Google listing line by line. A few things are wrong or missing.",
      delay: "minutes",
      exhibit: {
        id: "sukkar-r1", number: "R1", kind: "text", title: "Google listing check", source: "Suhail Qubti, 27 September 2026",
        blocks: textBlocks("sukkar-r1", [
          "Hours listed: 11:00 to 21:00 every day. Actual: 11:00 to 23:30, Friday from 13:00.",
          "Category: Bakery. Competitors are listed as Dessert shop and Knafeh restaurant, which is what people search for.",
          "Photos: 9 in total, the newest from 2022, before the shop was refitted.",
          "Menu and prices: none. Website: none. Phone number: correct.",
          "Owner replies to reviews: none ever. The listing has never been edited since 2019.",
        ]),
      },
    },
    {
      id: "sukkar-r-delivery", title: "What a delivery app would cost", from: "ops",
      describe: "Terms the delivery app offered Qais: commission, onboarding time and packaging requirements.",
      keywords: ["delivery", "app", "tawseel", "online orders", "commission", "home delivery", "order online"],
      reply: "I asked the delivery app what they offered Qais. Commission is 25 percent for desserts, onboarding takes about three weeks, and they require sealed packaging. Qais worries the cheese hardens within twenty minutes, which matters for any delivery idea.",
      delay: "minutes",
    },
    {
      id: "sukkar-r-weekday", title: "Weekday afternoon sales by hour", from: "owner",
      describe: "Till report of average transactions by hour on Sunday to Wednesday afternoons.",
      keywords: ["hourly", "by hour", "pos", "afternoon", "weekday", "quiet hours", "slow hours", "till"],
      reply: "The nephew printed this from the till. Weekdays only, Sunday to Wednesday, last eight weeks average.",
      delay: "minutes",
      exhibit: {
        id: "sukkar-r2", number: "R2", kind: "table", title: "Average weekday transactions by hour, Sunday to Wednesday", source: "Till report",
        columns: [col("hour", "Hour", "text"), col("tx", "Transactions per day")],
        rows: [["11:00", 3], ["12:00", 5], ["13:00", 7], ["14:00", 6], ["15:00", 6], ["16:00", 8], ["17:00", 10], ["18:00", 11], ["19:00", 13], ["20:00", 18], ["21:00", 22], ["22:00", 14], ["23:00", 5]],
      },
    },
    {
      id: "sukkar-r-reviews", title: "Whether the shop asks for reviews", from: "owner",
      describe: "Qais's answer about whether the shop ever asks customers for reviews or follows up.",
      keywords: ["ask for reviews", "review request", "ratings", "feedback", "more reviews", "qr", "reviews"],
      reply: "We never ask. I feel shy to ask people to write about us. If they like it, they come back. The nephew says other shops put a QR code on the counter. I don't know.",
      delay: "minutes",
    },
  ],
  teaching: {
    coreIssue: "An excellent product with loyal locals is nearly invisible to anyone outside the neighbourhood: the Google listing shows wrong hours and category with nine old photos, reviews arrive at about one a month, and Instagram has gone silent. Weekday afternoons are quiet while Thursday and Friday nights overflow. The opportunity is basic discoverability, not paid advertising.",
    primary: "marketing",
    secondary: ["customer"],
    evidence: [
      "Exhibit 2: four new reviews in twelve weeks; discovery searches and direction requests flat.",
      "Exhibit 4: 62 percent heard through friends or family; only 6 found the shop on Google Maps.",
      "Exhibit 5: competitors have 17 to 30 times more reviews and are on delivery apps.",
      "Exhibit 7: videos reach 10 to 30 times more people than photos; no posts since 14 August.",
      "Exhibit 3: Sunday to Wednesday afternoons are a fraction of Thursday and Friday nights.",
      "Requestable R1: hours, category and photos on the listing are wrong or stale.",
    ],
    traps: [
      "Starting with paid ads or a website before fixing the listing and review capture.",
      "Jumping onto a delivery app without checking the 25 percent commission and how knafeh travels.",
      "Claiming review growth will drive sales without a measure of visits.",
      "Ignoring the commute from Amman when planning student time.",
    ],
    unknowns: ["How many people search and give up", "Whether Amman customers will travel", "Afternoon demand if people knew it was open"],
    kpis: ["New Google reviews per week", "Direction requests per week", "Sunday to Wednesday afternoon transactions"],
    readiness: "Good host. Engaged owner with full authority, till and listing data, operating since 2015, happy with filming. Distance from Amman affects squad logistics.",
    conflicts: "Applicant Candidate F worked two summers at Nabulsi House, a direct competitor, though he lives in Zarqa. Lead candidate Food reviewer did a paid review for Al Zarqa Sweets and has no operating experience.",
    recommendation: "nominate",
  },
};
