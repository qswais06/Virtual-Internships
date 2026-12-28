import "server-only";
import { Pool, types, type QueryResultRow } from "pg";

// Plain Postgres through DATABASE_URL, so the same code runs on a laptop, Supabase or Replit.
// Tables live in their own "sprint" schema and are created on first use. Only the server
// reads or writes them.
types.setTypeParser(20, v => Number(v)); // bigint ids and counts

const SCHEMA = `
create schema if not exists sprint;
create table if not exists sprint.teams (
  id uuid primary key default gen_random_uuid(), name text not null, day int not null default 1 check (day between 0 and 3),
  created_at timestamptz not null default now());
create table if not exists sprint.people (
  id uuid primary key default gen_random_uuid(), team_id uuid not null references sprint.teams(id) on delete cascade,
  name text not null, token text not null unique, consent_at timestamptz, last_seen timestamptz,
  human boolean not null default false, notes text not null default '', admin_note text not null default '',
  report jsonb, offer jsonb, created_at timestamptz not null default now());
alter table sprint.people add column if not exists pad jsonb not null default '[]';
alter table sprint.people add column if not exists place jsonb;
alter table sprint.people add column if not exists marks jsonb not null default '[]';
-- day 2: which file is theirs, the notes the mentor slid over, when they left the meeting, and their clone of the code
alter table sprint.people add column if not exists track text;
alter table sprint.people add column if not exists slips jsonb not null default '[]';
alter table sprint.people add column if not exists left_call timestamptz;
alter table sprint.people add column if not exists desk jsonb;
create table if not exists sprint.events (
  id bigserial primary key, person_id uuid not null references sprint.people(id) on delete cascade,
  kind text not null, step text not null default '', data jsonb not null default '{}', at timestamptz not null default now());
create index if not exists events_person on sprint.events (person_id, id);
create table if not exists sprint.answers (
  person_id uuid not null references sprint.people(id) on delete cascade, step text not null, attempt int not null default 1,
  data jsonb not null default '{}', level int, note text not null default '', seconds int not null default 0,
  at timestamptz not null default now(), primary key (person_id, step, attempt));
create table if not exists sprint.messages (
  id bigserial primary key, team_id uuid not null references sprint.teams(id) on delete cascade,
  person_id uuid references sprint.people(id) on delete cascade, thread text not null, role text not null,
  author text not null, body text not null, reply_to bigint, meta jsonb not null default '{}', at timestamptz not null default now());
create unique index if not exists one_opening on sprint.messages (person_id) where thread = 'client' and meta ? 'opening';
create index if not exists messages_team on sprint.messages (team_id, thread, id);
create table if not exists sprint.facts (
  person_id uuid not null references sprint.people(id) on delete cascade, fact text not null, message_id bigint,
  at timestamptz not null default now(), primary key (person_id, fact));
alter table sprint.facts add column if not exists via text not null default 'asked'; -- asked, or mentor when it came from the mentor's page
-- the team's code. rev goes up with every write, so two people never overwrite each other
create table if not exists sprint.repos (team_id uuid primary key references sprint.teams(id) on delete cascade, doc jsonb not null, night jsonb, rev int not null default 1);
-- small details the client made up while talking. Shared by every student so the story never splits.
create table if not exists sprint.canon (id bigserial primary key, detail text not null, at timestamptz not null default now());
create table if not exists sprint.designs (
  person_id uuid primary key references sprint.people(id) on delete cascade, doc jsonb not null, why text not null default '',
  submitted_at timestamptz, updated_at timestamptz not null default now());
alter table sprint.designs add column if not exists draft jsonb;
alter table sprint.designs add column if not exists draft_of text;
-- one row for each live talk. joined turns true when the sound really started, secs when it is over
create table if not exists sprint.calls (
  id text primary key, person_id uuid not null references sprint.people(id) on delete cascade, team_id uuid not null, author text not null,
  kind text not null, step text not null default '', meta jsonb not null default '{}', joined boolean not null default false, secs int, started_at timestamptz not null default now());
create index if not exists calls_person on sprint.calls (person_id, kind);
create unique index if not exists one_live_turn on sprint.messages ((meta->>'item')) where meta ? 'item';
create table if not exists sprint.solutions (
  team_id uuid primary key references sprint.teams(id) on delete cascade, doc jsonb not null, version int not null default 1,
  approvals uuid[] not null default '{}', ideas jsonb not null default '[]', scribed_to bigint not null default 0,
  busy_until timestamptz, sent_at timestamptz, client_reply text);
create table if not exists sprint.revisions (
  id bigserial primary key, team_id uuid not null references sprint.teams(id) on delete cascade, version int not null,
  person_id uuid, summary text not null, doc jsonb not null, at timestamptz not null default now());
`;

const g = globalThis as unknown as { sprintPool?: Pool; sprintReady?: Promise<unknown> };
function pool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  return (g.sprintPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
}
export async function q<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  g.sprintReady ??= pool().query(SCHEMA).catch(e => { g.sprintReady = undefined; throw e; });
  await g.sprintReady;
  return (await pool().query<T>(sql, params)).rows;
}
export const one = async <T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0] as T | undefined;
export const log = (person: string, kind: string, step = "", data: object = {}) => q("insert into sprint.events (person_id, kind, step, data) values ($1,$2,$3,$4)", [person, kind, step, JSON.stringify(data)]);
