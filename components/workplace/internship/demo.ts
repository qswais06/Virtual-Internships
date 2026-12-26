// A sample intern for demos: the internship as it looks on a chosen day for someone who did all
// the earlier days' work. Built by replaying the same actions a real intern would take, using the
// internship's own content (case teaching notes, applicants, leads), so every page is filled in
// and consistent with how the app checks progress. Local preview only.

import { CASES, CASE_BY_ID, DAYS, HOST_CRITERIA, caseArrived } from "./content/program";
import { APPLICANTS, FAMILIES, LEADS } from "./content/people";
import { programBrief } from "./content/brief";
import { initialState, reducer, type Action, type Recommendation, type State } from "./store";
import { hosts, sharedSlots } from "./selectors";
import type { CaseId, HighlightColor, SquadRole } from "./types";

const firstSentence = (text: string) => (text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text).trim();
const FAMILY_ROLE: Record<string, SquadRole> = { numbers: "data", tech: "build", content: "story", operations: "coordinator", customers: "liaison" };

function recommendationOf(text: string): Recommendation {
  const t = text.toLowerCase();
  return t.includes("hold") ? "hold" : t.includes("condition") ? "conditional" : "nominate";
}

// Whether a group of students passes the formation checks (size aside): numbers, content and
// tech covered, a shared half day, at most two from one university, and a gender balance.
function passes(ids: string[]) {
  const people = ids.map(id => APPLICANTS.find(a => a.id === id)!);
  const covers = (f: string) => people.some(a => a.family === f || a.second === f);
  const unis = people.reduce<Record<string, number>>((acc, p) => { acc[p.uniShort] = (acc[p.uniShort] ?? 0) + 1; return acc; }, {});
  return ["numbers", "content", "tech"].every(covers) && sharedSlots(ids).length > 0
    && Object.values(unis).every(n => n <= 2) && people.filter(p => p.gender === "F").length / ids.length >= 0.4;
}

// Three students per host who pass every formation check, nobody placed twice: a search across
// all the hosts together, so an early squad never leaves a later host without a valid one.
function chooseSquads(hostIds: CaseId[]): Record<string, string[]> {
  const all = APPLICANTS.map(a => a.id);
  const out: Record<string, string[]> = {};
  const search = (h: number, used: Set<string>): boolean => {
    if (h === hostIds.length) return true;
    const pool = all.filter(id => !used.has(id));
    for (let i = 0; i < pool.length; i++)
      for (let j = i + 1; j < pool.length; j++)
        for (let k = j + 1; k < pool.length; k++) {
          const ids = [pool[i], pool[j], pool[k]];
          if (!passes(ids)) continue;
          out[hostIds[h]] = ids;
          if (search(h + 1, new Set([...used, ...ids]))) return true;
        }
    delete out[hostIds[h]];
    return false;
  };
  search(0, new Set());
  return out;
}

// A lead with no tie to the host: nothing in their disclosures or the case's conflicts names it.
function chooseLead(host: CaseId, taken: Set<string>): string | null {
  const c = CASE_BY_ID[host];
  const conflicts = (c.teaching.conflicts ?? "").toLowerCase();
  const owner = c.owner.name.toLowerCase();
  const lead = LEADS.find(l => !taken.has(l.id)
    && !conflicts.includes(l.name.split(" ")[0].toLowerCase())
    && ![c.name.toLowerCase(), owner].some(x => `${l.disclosures} ${l.background}`.toLowerCase().includes(x)));
  return lead?.id ?? null;
}

export function sampleState(target: number, now = Date.now(), keep?: Partial<Pick<State, "ai" | "pacing">>): State {
  const day = Math.max(1, Math.min(10, Math.round(target)));
  let s: State = { ...initialState(now), welcomed: true, ...keep };
  const act = (...actions: Action[]) => { for (const a of actions) s = reducer(s, a); };
  let seq = 0;
  const id = (p: string) => `demo-${p}-${++seq}`;

  const highlight = (doc: CaseId, d: number) => {
    const blocks = CASE_BY_ID[doc].sections.flatMap(sec => sec.blocks).filter(b => b.type === "p" && b.text.length > 40);
    const picked = [...blocks.filter(b => /\d/.test(b.text)).slice(0, 3), ...blocks.filter(b => !/\d/.test(b.text))].slice(0, 6);
    const colors: HighlightColor[] = ["problem", "strength", "question"];
    picked.forEach((b, i) => {
      const quote = firstSentence(b.text);
      const end = b.text.indexOf(quote) + quote.length;
      const color: HighlightColor = /\d/.test(quote) ? "number" : colors[i % colors.length];
      const note = { number: "Key number for the debrief.", problem: "Looks like the real bottleneck.", strength: "Something a squad can build on.", question: "Ask the owner about this." }[color];
      act({ type: "addEvidence", evidence: { id: id("ev"), doc, anchor: { kind: "text", block: b.id, start: end - quote.length, end, quote }, color, note, at: now, day: d } });
    });
    for (const sec of CASE_BY_ID[doc].sections) act({ type: "readSection", doc, section: sec.id });
  };

  const sign = (doc: CaseId) => {
    const t = CASE_BY_ID[doc].teaching;
    act({ type: "debrief", doc, patch: {
      recommendation: recommendationOf(t.recommendation), category: t.primary, secondary: t.secondary,
      bottleneck: firstSentence(t.coreIssue), evidence: t.evidence.slice(0, 3).join("\n"), unknowns: t.unknowns.slice(0, 2).join("\n"),
      kpi: t.kpis[0] ?? "", mentorNote: "", drafted: "guide", signedAt: now, updatedAt: now,
    } });
  };

  const endDay = (d: number) => {
    const plan = DAYS.find(x => x.day === d)!;
    const cases = CASES.filter(c => c.arrivesDay === d).map(c => c.name);
    act({ type: "heard", day: d });
    act({ type: "eod", day: d, entry: {
      did: `${plan.title}. ${plan.tasks.filter(t => t.rule.kind !== "eod").map(t => t.title).join("; ")}.`,
      found: cases.length ? `${cases.join(" and ")}: ${cases.map(n => firstSentence(CASES.find(c => c.name === n)!.teaching.coreIssue)).join(" ")}` : "Things are coming together; the notes from earlier days made today faster.",
      need: "Nothing blocking right now.",
      at: now,
    } });
    act({ type: "eodReply", day: d, reply: { text: "Thanks, clear update. Keep writing down what you see before deciding; it shows in your work. See you tomorrow.", mode: "guide", at: now } });
  };

  for (let d = 1; d < day; d++) {
    if (d > 1) act({ type: "jump", day: d, now });
    for (const task of DAYS.find(x => x.day === d)!.tasks) {
      const r = task.rule;
      switch (r.kind) {
        case "film": act({ type: "film", film: r.film }); break;
        case "read":
          if (r.doc === "brief") for (const sec of programBrief.sections) act({ type: "readSection", doc: "brief", section: sec.id });
          act({ type: "readDone", doc: r.doc, done: true });
          break;
        case "evidence": if (r.doc !== "brief") highlight(r.doc, d); break;
        case "debrief": sign(r.doc); break;
        case "allDebriefs": for (const c of CASES) if (!s.debriefs[c.id]?.signedAt) sign(c.id); break;
        case "request": {
          const c = CASES.find(x => caseArrived(x.id, d) && x.requestables.some(q => q.from === "ops")) ?? CASES[0];
          const want = c.requestables.find(q => q.from === "ops") ?? c.requestables[0];
          const thread = want.from === "ops" ? "qubti" : `owner-${c.id}`;
          act({ type: "send", message: { id: id("msg"), thread, from: "intern", text: `Could you send ${want.title.toLowerCase()} for ${c.name}? I need it to check whether the problem is what it looks like before I recommend anything.`, at: now, day: d, request: { doc: c.id, need: want.title, why: "To check the bottleneck before I recommend anything." } } });
          const pending = { id: id("reply"), thread, from: thread, text: "Here it is. Shout if anything is unclear.", attachments: [want.id], dueAt: now };
          act({ type: "schedule", pending: [pending] }, { type: "deliver", ids: [pending.id], now });
          break;
        }
        case "shortlistScores":
          for (const c of CASES) {
            const rec = s.debriefs[c.id]?.recommendation ?? "conditional";
            const base = rec === "nominate" ? 4 : rec === "conditional" ? 3 : 2;
            HOST_CRITERIA.forEach((cr, i) => act({ type: "score", doc: c.id, criterion: cr.id, value: Math.max(1, Math.min(5, base + (i % 3 === 0 ? 1 : i % 3 === 1 ? 0 : -1))) }));
          }
          break;
        case "shortlistSubmitted": {
          const order = (rec: string) => (rec === "nominate" ? 0 : rec === "conditional" ? 1 : 2);
          const ranked = [...CASES].sort((a, b) => order(s.debriefs[a.id]?.recommendation ?? "") - order(s.debriefs[b.id]?.recommendation ?? ""));
          const picks = ranked.slice(0, 4).map(c => c.id);
          const backup = ranked[4]?.id ?? "";
          const memo = `Recommended hosts:\n${picks.map(p => `${CASE_BY_ID[p].name}: ${firstSentence(CASE_BY_ID[p].teaching.coreIssue)}`).join("\n")}\n\nBackup: ${backup ? CASE_BY_ID[backup as CaseId].name : "none"}.\n\nNot recommended for now, and why:\n${ranked.slice(5).map(c => `${c.name}: ${firstSentence(c.teaching.readiness)}`).join("\n") || "None."}`;
          act({ type: "shortlist", patch: { picks, backup, memo, submittedAt: now, feedback: { text: "Strong shortlist. Your reasons come from the evidence, not from who was friendliest. Before you lock it in, check each owner's time for the sprint once more.", mode: "guide", at: now } } });
          break;
        }
        case "shortlistFinal": act({ type: "shortlist", patch: { finalAt: now, finalNote: "Locked in as sent; each owner has confirmed the time they can give." } }); break;
        case "profilesViewed": for (const a of APPLICANTS.slice(0, Math.max(r.min, 12))) act({ type: "viewProfile", id: a.id }); break;
        case "longlist": {
          const squads = chooseSquads(hosts(s));
          const spare = APPLICANTS.map(a => a.id).filter(x => !Object.values(squads).flat().includes(x));
          Object.entries(squads).forEach(([h, ids], i) => [...ids, spare[i]].filter(Boolean).forEach(x => act({ type: "longlist", host: h as CaseId, id: x, on: true })));
          break;
        }
        case "squads": {
          const squads = chooseSquads(hosts(s));
          for (const [h, ids] of Object.entries(squads)) for (const x of ids) {
            const a = APPLICANTS.find(p => p.id === x)!;
            act({ type: "addMember", host: h as CaseId, id: x }, { type: "updateMember", host: h as CaseId, id: x, patch: { role: FAMILY_ROLE[a.family] ?? "coordinator", reason: `Strong in ${FAMILIES[a.family].label.toLowerCase()}; free on the squad's shared half day.` } });
          }
          break;
        }
        case "leads": {
          const taken = new Set<string>();
          for (const h of hosts(s)) {
            const lead = chooseLead(h, taken);
            if (!lead) continue;
            taken.add(lead);
            act({ type: "lead", host: h, lead, reason: `${LEADS.find(l => l.id === lead)!.headline} No tie to ${CASE_BY_ID[h].name}.` });
          }
          break;
        }
        case "replacement": {
          const w = s.withdrawn;
          if (!w) break;
          const placed = new Set(Object.values(s.squads).flatMap(q => q?.members.map(m => m.id) ?? []));
          const members = s.squads[w.host]?.members.map(m => m.id) ?? [];
          const free = APPLICANTS.filter(a => a.id !== w.student && !placed.has(a.id));
          const pick = free.find(a => passes([...members, a.id])) ?? free.find(a => sharedSlots([...members, a.id]).length > 0) ?? free[0];
          if (pick) act({ type: "addMember", host: w.host, id: pick.id }, { type: "updateMember", host: w.host, id: pick.id, patch: { role: FAMILY_ROLE[pick.family] ?? "coordinator", reason: "Free on the same half day and covers what the squad lost." } });
          break;
        }
        case "kickoffs":
          for (const h of hosts(s)) {
            const c = CASE_BY_ID[h], squad = s.squads[h];
            const names = (squad?.members ?? []).map(m => APPLICANTS.find(a => a.id === m.id)?.name.split(" ")[0]).filter(Boolean).join(", ");
            const lead = LEADS.find(l => l.id === squad?.lead)?.name ?? "the lead";
            const kpi = c.teaching.kpis[0] ?? "one measured target";
            act({ type: "kickoff", host: h, patch: { kpi, baseline: "From the exhibits in the case file, confirmed with the owner in week one.", target: "Agreed with the owner at the target meeting.", updatedAt: now,
              text: `Kickoff brief for ${c.name}. The squad (${names}) works with ${lead} on one target: ${kpi}. Week one: first visit, observe a full shift, collect the numbers named in the case file, interview the owner, then agree the target and how it is logged every day. House rules: respect the kitchen during service, no customer data, ask before filming. The owner is reached through the lead.` } });
          }
          break;
        case "finalSubmitted":
          act({ type: "final", patch: { summary: "Four hosts, four squads, four leads, each with one measured target.", risks: "Owner time in week one; the withdrawn student's replacement is new to the squad.", reflection: "Writing down what I saw before deciding made every later step easier.", submittedAt: now } });
          break;
        case "eod": break;
      }
    }
    endDay(d);
  }
  if (day > 1) act({ type: "jump", day, now });
  return s;
}
