# Launch night

Working on this project? Start with [STATUS.md](STATUS.md): the current version, what was decided and what is open.

A three day backend internship for students, and the company side that runs it.

- **Day 1**: six pages the mentor reads with the student: theory, an everyday comparison, code, and a board the mentor draws on while talking. The mentor asks questions out loud, listens, and draws when something important is wrong. Every page has hand drawn pictures, and students can select any words to highlight them, write a note, or have them drawn or explained. Students can stop, ask, draw or jump to any second. Each page has its own exercises, 24 in all. In seven short exercises they also write the fixes in code, one small step at a time: the mentor explains, shows the same idea somewhere else, and gives a hint or a line only when they ask.
- **Day 2**, in four steps. Every student has a part of the solution: the stock, the payments, the gate or the pages.
  1. *The meeting.* A live call with the shop owner. Six things have to come out of it, so everybody can start. A student who gets stuck finds a note from the mentor on the table, and one who asks well gets a harder question. Hanging up early brings the mentor in with questions to pick from, and at the end the mentor fills in what is missing.
  2. *The whiteboard.* Parts, arrows and paper notes to drag and drop, with the student's own notebook beside it, and bad situations to try on the drawing.
  3. *Their file.* The board makes the files, with empty functions. The student writes the code, runs the tests, and pushes a branch with real git commands.
  4. *The team.* One shared board and one `main`. They read each other's branches, merge them, solve conflicts, and play launch night on the result until all of them agree. The practice teammate, played by AI, writes the parts nobody took, and joins a student who is alone.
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

### Voice

The mentor and the owner talk with the student in one of two ways. The screens are the same.

1. **The free voice.** Run `npm run voice:local` once. It fetches the open Kokoro voice model (92 MB, from huggingface.co) into `.voice-model`, and from then on the app speaks by itself: no account, no cost. The browser listens, so students need **Chrome** and have to allow the microphone. Everybody else can type and still hears the answer. An answer starts after about 3 to 5 seconds. One computer makes one voice at a time, so plan for one or two students talking in the same moment on a laptop. The server needs about 500 MB of memory for it.
2. **Retell**, a paid service for real phone like calls (about 25 US cents a minute, 20 calls at the same time). Put `RETELL_API_KEY` in `.env.local`, run `npm run voice:setup` once, which makes two agents and writes their ids into the file, and restart the app. Use this one for a demo with many students at once.

Retell is used first when it is set up. When it refuses a call (no credit, too many calls), the free voice takes over, and without the free voice the same screens work in writing.

The lesson itself is recorded in `public/voice`. After changing a line in `lib/sprint/course.ts` or `lib/sprint/narration.ts`, run `npm run voice` (Retell, needs a Mac and Chrome) or `npm run voice:local` (free, needs a Mac). Lines without a recording are shown as text.

`npm run demo` plays all three days as a demo team and checks the rules. It replaces the team called "Demo team".

**Spoilers:** the answers are in `lib/sprint/story.ts`, `meeting.ts`, `mates.ts`, `trials.ts`, `scripts/sprint/solutions.ts` and `scripts/sprint/files.ts`. Keep this repository away from students.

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
