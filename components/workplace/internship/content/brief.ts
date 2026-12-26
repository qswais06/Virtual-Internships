import type { ReadingDoc } from "../types";
import { col, q, section } from "./build";

// The internal program brief the intern reads on Day 1. It is a condensed, internship
// friendly version of docs/plans/swat-teams.md; the dates are the planned Window 1 dates.
export const programBrief: ReadingDoc = {
  id: "brief",
  number: "Balesh internal",
  title: "SWAT Cohort 1: Full House",
  subtitle: "Program brief for the operations team. Read this before your first case.",
  sections: [
    section("what", "What SWAT is", [
      "SWAT stands for Students With A Target. A squad of three to five students spends four weeks inside one small business, fixes one measurable problem, and hands the fix over so the owner can keep using it. Each squad is coached by a squad lead: an experienced Jordanian operator who has run a business and knows how to coach rather than do the work.",
      "SWAT exists because two groups need each other. Small businesses in Amman have real bottlenecks and cannot afford consultants. Students have energy and fresh skills but cannot get experience without experience. A SWAT squad gives the business four weeks of focused help and gives every student a piece of verified work they can prove.",
      q("One squad. One business. One bottleneck. One target. Four weeks.", "The Rule of One"),
      "The Rule of One is what makes four weeks enough. Squads always find five problems in week one. They fix one and hand over a list of the other four.",
    ]),
    section("cohort", "Cohort 1 at a glance", [
      "Theme: Full House, independent food and hospitality businesses in Amman and Zarqa. Food businesses move quickly, their numbers are easy to explain, and owners are used to people coming in and out.",
      "Size: four squads, which means four host businesses and four squad leads. A fifth host should be ready as a backup in case one withdraws.",
      "Dates: bootcamp on 6 and 7 November 2026, the sprint from 8 November to 5 December, Demo Day on 8 December. Hosts and leads must be available inside that window.",
      "Squads: three or four students each in Cohort 1, chosen from the applicant pool that opens next week.",
    ]),
    section("host", "What a good host looks like", [
      "We choose businesses that need help and can act on it, not businesses that are simply struggling. A host must pass these checks:",
      "Owner engagement: the person who can say yes is present, interested, and can give about three hours a week plus the target meeting in week one and the handover at the end.",
      "Authority: someone available during the sprint can approve and implement a change within days.",
      "Data: there is at least one baseline the squad can measure against, even if it is a paper notebook.",
      "History and safety: at least a year of operation, and premises where students can work safely. Students never work in a family home or in a kitchen during production.",
      "Fit: the business suits the Full House theme, and at least two of the four hosts should fit our mission profile, for example women led, home based, or outside West Amman.",
      "Conflicts: the host has no conflict with the lead we assign, such as a supplier relationship, a family tie, or a past public review.",
      "When you nominate a business, say clearly what kind of problem the squad would work on: operations, finance, marketing, customer experience, or people. Then say what the squad would measure.",
    ]),
    section("squads", "How squads are formed", [
      "Each squad needs a mix of strengths. At minimum: one person comfortable with numbers, one with content and design, and one with tech or data. The remaining seats go to whatever the business needs most, such as operations or customer communication.",
      "Other rules, in order: everyone in a squad shares at least one weekly half day when they can all be at the business; no more than two students from the same university in one squad; a gender balance close to the cohort target of at least 40 percent women; and a realistic commute to the host.",
      "Squad roles: a coordinator who runs the weekly standup, a data lead who owns the target and the measurements, an owner liaison who is the single point of contact for the host, a build lead who owns the fix, and a story lead who owns the results memo and the pitch. In a squad of three or four, people hold two roles.",
      "Some students apply together as a team. Keep a team together when it fits the business and the rules; split it when it does not, and explain why.",
    ]),
    section("leads", "What squad leads do", [
      "Leads coach. They do not do the work. They attend four fixed touchpoints: the bootcamp panel, the target meeting at the end of week one, the mid sprint review, and Demo Day. They respect the Rule of One, escalate problems early, and never sell their own services to a host.",
      "Leads must have run a business or operation in Jordan. A creator with a large audience but no operating experience can be an ambassador who amplifies the program, but not a squad lead.",
      "Every lead must disclose any relationship with a host: suppliers, family, past reviews or public content. A disclosed conflict is manageable if we assign the lead elsewhere. A hidden one is not.",
    ]),
    section("role", "Your role for the next two weeks", [
      "You are joining the SWAT operations team as an intern. Your work feeds directly into the Cohort 1 plan that your manager takes to the sponsor.",
      "Week one: read the candidate host businesses, investigate them properly, ask for what is missing, and nominate the ones that should host a squad, with the kind of problem each squad would work on.",
      "Week two: build a squad for each host from the applicant pool, match a lead to each squad, and write the kickoff brief each squad will read on its first day. On Thursday of week two you present the Cohort 1 plan to your manager.",
      "Nobody expects you to know the answers. We expect you to look carefully, write down what you see, ask good questions, and make a recommendation you can explain.",
    ]),
  ],
  exhibits: [
    {
      id: "brief-x1", number: "1", kind: "table", title: "Target ideas for food and hospitality hosts", source: "SWAT program brief, KPI menu",
      columns: [col("kpi", "What a squad could measure", "text", true), col("how", "How to measure it", "text", true), col("moves", "Moves within 4 weeks", "text")],
      rows: [
        ["Daily transactions or covers", "Till count or a tally by time of day", "High"],
        ["Average ticket", "Revenue divided by transactions", "High"],
        ["Delivery orders per week", "Delivery app dashboard", "High"],
        ["New Google reviews per week", "Google listing", "High"],
        ["Order to serve or pack time", "Stopwatch sample of 30 orders a week", "High"],
        ["Food waste or leftovers", "Daily count or weight", "Medium"],
        ["Repeat customers captured", "A WhatsApp list or stamp card", "High"],
        ["Cancellations and no shows", "Bookings against arrivals", "Medium"],
        ["Share of direct bookings", "Booking records by channel", "Medium"],
        ["Margin per dish or product", "Ingredient cost card against price", "Medium"],
      ],
      notes: ["Pick one primary target per squad. Anything else is exploratory."],
    },
  ],
};
