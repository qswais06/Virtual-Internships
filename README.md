# Launch night

A three day backend internship for students, and the company side that runs it.

- **Day 1**: six pages the mentor reads with the student: theory, an everyday comparison, code, and a board the mentor draws on while talking. Students can stop, ask, draw or jump to any second. Each page has its own exercises, 24 in all.
- **Day 2**: a call with the shop owner while a notebook writes itself, a first solution the student can test against bad situations, then a team room to argue, draw, vote, test and agree on one plan. A student alone can invite a practice teammate, played by AI.
- **Day 3**: two coding tasks, a live outage, a message to the client, and a personal report.
- **Company side** (`/admin`): teams, invite links, opening days, everything each student did, how ideas moved in a team, stepping in as mentor, and inviting someone to real work.

## Run it

You need Node and any Postgres database.

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL, ADMIN_PASSWORD and ANTHROPIC_API_KEY
npm run dev
```

Open http://127.0.0.1:3100/admin, add a team and its students, and send each student their link.
Tables are created on first use. Without an AI key everything still runs, with simple built in replies.

`npm run voice` records new and changed lines from `lib/sprint/course.ts` and `lib/sprint/narration.ts`. It needs `OPENAI_API_KEY` and a Mac.

`npm run demo` plays all three days as a demo team and checks the rules. It replaces the team called "Demo team".

**Spoilers:** the answers are in `lib/sprint/story.ts`, `lib/sprint/trials.ts` and `scripts/sprint/solutions.ts`. Keep this repository away from students.

# The earlier version

The first virtual internship and its console are still under `/dev`, in development only.

## Company console with a real database

The steps above give the sample preview, with no database. For accounts, invites and syncing,
start Docker, then:

```bash
supabase start
# paste the anon key printed above into .env.local
LOCAL_SERVICE_ROLE_KEY=<service_role key> VI_DEMO_PASSWORD=<choose one> npm run seed
```

Demo accounts are listed at the top of `scripts/dev/seed-vi-console.mts`.
