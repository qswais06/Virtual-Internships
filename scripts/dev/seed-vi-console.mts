#!/usr/bin/env -S npx tsx
// Demo cohort for the virtual internship company console (migration 0120). LOCAL STACK ONLY.
//
//   1. Local Supabase running, migration 0120 applied with psql.
//   2. export LOCAL_SERVICE_ROLE_KEY=<service_role key from `supabase status`>
//   3. npx tsx scripts/dev/seed-vi-console.mts
//
// Re-running replaces every demo cohort (the old one and the one named by VI_SEED_COMPANY). The
// interns are the console's sample interns with neutral labels (Intern A, Intern B); the team
// members carry role labels, not personal names. Accounts (local only, never use these anywhere else):
//   vi-owner@demo.balesh.test     owner of the demo cohort
//   vi-reviewer@demo.balesh.test  reviewer
//   vi-intern@demo.balesh.test    an invited intern, to try the join link
//   password: whatever you set in VI_DEMO_PASSWORD (8+ characters, mixed case, a number, a symbol)
// @ts-expect-error: pg has no type declarations installed in this repo (dev script only).
import pg from "pg";
import { seedState } from "../../components/workplace/console/seed";
import { PROGRAM_NAME } from "../../components/workplace/console/program";

const API = process.env.LOCAL_SUPABASE_URL ?? "http://127.0.0.1:54321";
const KEY = process.env.LOCAL_SERVICE_ROLE_KEY;
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const PASSWORD = process.env.VI_DEMO_PASSWORD ?? "";
// VI_SEED_COMPANY can name another host company; the default is the Balesh demo.
const COMPANY = process.env.VI_SEED_COMPANY ?? "Balesh Engineering (demo)";
const APP = process.env.LOCAL_APP_URL ?? "http://localhost:3000";

for (const url of [API, DB]) {
  if (!/(127\.0\.0\.1|localhost)/.test(url)) { console.error(`Refusing to seed a non local target: ${url}`); process.exit(1); }
}
if (!PASSWORD) { console.error("Set VI_DEMO_PASSWORD, the password for the local demo accounts."); process.exit(1); }
if (!KEY) { console.error("Set LOCAL_SERVICE_ROLE_KEY (from `supabase status`)."); process.exit(1); }

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
async function ensureUser(email: string, meta: Record<string, unknown>): Promise<string> {
  const res = await fetch(`${API}/auth/v1/admin/users`, { method: "POST", headers, body: JSON.stringify({ email, password: PASSWORD, email_confirm: true, user_metadata: meta }) });
  if (res.ok) return ((await res.json()) as { id: string }).id;
  for (let page = 1; page < 20; page++) {
    const list = (await fetch(`${API}/auth/v1/admin/users?per_page=200&page=${page}`, { headers }).then(r => r.json())) as { users?: { id: string; email: string }[] };
    const found = list.users?.find(u => u.email === email);
    if (found) return found.id;
    if (!list.users?.length) break;
  }
  throw new Error(`Could not create or find ${email}: ${await res.text()}`);
}

// Six Sunday to Thursday workdays before today, so today is day 7 of 10.
function startDate(now: Date) {
  const d = new Date(now);
  let left = 6;
  while (left > 0) { d.setDate(d.getDate() - 1); if (d.getDay() !== 5 && d.getDay() !== 6) left--; }
  return d.toISOString().slice(0, 10);
}
const token = () => (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "");

const now = Date.now();
const sample = seedState(now);
const ownerUser = await ensureUser("vi-owner@demo.balesh.test", { account_type: "employer", full_name: "Engineering lead", terms_accepted: true });
const reviewerUser = await ensureUser("vi-reviewer@demo.balesh.test", { account_type: "employer", full_name: "QA reviewer", terms_accepted: true });
await ensureUser("vi-intern@demo.balesh.test", { account_type: "student", full_name: "Demo Intern", terms_accepted: true });

const db = new pg.Client({ connectionString: DB });
await db.connect();
try {
  await db.query("begin");
  await db.query("delete from public.vi_cohorts where company_name = any($1)", [[COMPANY, "Balesh Engineering (demo)"]]);
  const { rows: [cohort] } = await db.query("insert into public.vi_cohorts (company_name, program, name, starts_on) values ($1, $2, $3, $4) returning id", [COMPANY, PROGRAM_NAME, "Cohort 1", startDate(new Date(now))]);

  const member = async (email: string, name: string, title: string, role: string, user: string | null) => {
    const { rows: [m] } = await db.query(
      "insert into public.vi_members (cohort_id, user_id, email, name, title, role, status, invite_token, joined_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id",
      [cohort.id, user, email, name, title, role, user ? "active" : "invited", user ? null : token(), user ? new Date(now) : null]);
    return m.id as string;
  };
  const members: Record<string, string> = {
    "m-swais": await member("vi-owner@demo.balesh.test", "Engineering lead", "Owner of this cohort", "owner", ownerUser),
    "m-nsour": await member("vi-reviewer@demo.balesh.test", "QA reviewer", "Reviews pull requests", "reviewer", reviewerUser),
    "m-qubti": await member("vi-admin@demo.balesh.test", "Product lead", "Writes briefs", "admin", null),
  };
  await member("talent@demo.balesh.test", "", "Talent team", "viewer", null);

  const interns: Record<string, string> = {};
  for (const i of sample.interns) {
    const invited = i.status === "invited";
    const summary = invited ? null : { day: i.day, status: i.status, items: i.items, help: i.help, standups: i.standups, requests: i.requests, notes: i.notes, threads: i.threads };
    const { rows: [r] } = await db.query(
      `insert into public.vi_interns (cohort_id, email, name, university, major, status, invite_token, added_at, joined_at, last_active_at, summary, summary_at)
       values ($1, $2, $3, $4, $5, $6, $7, to_timestamp($8 / 1000.0), $9, $10, $11, $12) returning id`,
      [cohort.id, i.email.replace("@student.example", "@demo.balesh.test"), i.name, i.university, i.major, i.status, invited ? token() : null, i.addedAt,
       invited ? null : new Date(i.addedAt), invited ? null : new Date(i.lastActive), summary, invited ? null : new Date(now)]);
    interns[i.id] = r.id;
  }
  const joinToken = token();
  await db.query("insert into public.vi_interns (cohort_id, email, name, university, major, invite_token) values ($1, $2, $3, $4, $5, $6)",
    [cohort.id, "vi-intern@demo.balesh.test", "Demo Intern", "University of Jordan", "Computer Science", joinToken]);

  for (const [thread, list] of Object.entries(sample.messages)) {
    for (const m of list) {
      await db.query("insert into public.vi_messages (cohort_id, intern_id, from_member, from_intern, body, created_at) values ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0))",
        [cohort.id, thread === "all" ? null : interns[thread], m.from === "intern" ? null : members[m.from] ?? null, m.from === "intern", m.text, m.at]);
    }
  }
  for (const [intern, body] of Object.entries(sample.notes)) {
    await db.query("insert into public.vi_notes (intern_id, body, updated_by) values ($1, $2, $3)", [interns[intern], body, members["m-swais"]]);
  }
  await db.query("commit");
  console.log(`Demo cohort ${cohort.id}: ${sample.interns.length + 1} interns, 4 team members.`);
  console.log(`Console: ${APP}/dev/vi-console  (sign in as vi-owner@demo.balesh.test)`);
  console.log(`Intern join link: ${APP}/dev/tech-internship?join=${joinToken}`);
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
