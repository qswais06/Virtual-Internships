# Virtual internship

**Read `STATUS.md` first.** It says what the app does today, what was decided, what was turned down and what
is still open. Update it before every push.

A standalone hackathon project: a virtual internship plus the company console for task and
intern management. It started as a copy from the Balesh web app and is developed on its own.
Do not read from, write to or sync with the Balesh repository or its database.

## Launch night, the current product

- `lib/sprint/content.ts`: what students see. `story.ts`: answers and the client's true story, server only.
- `lib/sprint/student.ts`, `admin.ts`: every action. `metrics.ts`: the five measures. `ai.ts`: the only door to the model.
- `lib/sprint/course.ts`: the Day 1 pages, what the mentor says about them and what they draw, server only. A drawing or highlight starts when its cue word is spoken. `narration.ts`: short spoken reactions. After changing a spoken line run `npm run voice`. `voice.ts`: which recording belongs to which line. `voices.ts`: the voices.
- `lib/sprint/speech.ts`, `speech-worker.mjs`: the free voice, on its own thread because making sound would block the server. `pieces.ts` cuts a reply into breaths, the same on the page and the server. `ahead()` speaks the first sentences while the model still writes the rest, so keep `reply` as early as possible in a schema. Restart the app after changing these.
- `lib/sprint/coding.ts`: the small steps of the seven Day 1 coding exercises (what the mentor says, an example, a hint, the line and why it works), server only. Their tests are in `content.ts` and the code after every step in `scripts/sprint/solutions.ts`; a unit test keeps the three together. The functions are the ones students need again on Day 2.
- `lib/sprint/figures.ts`: the drawings inside the Day 1 pages. A test checks that each one belongs to a text.
- `lib/sprint/live.ts`: live talk over Retell. The brief for every call is written here, and every word comes back through `app/api/sprint/live`. Each live action needs a way to work in writing.
- `lib/sprint/trials.ts`: the situations students can test a design against, and the practice teammate.
- Day 2: `meeting.ts` is what everybody has to know after the meeting, the notes the mentor slides over and when. `build.ts` holds the four parts (`TRACKS`: file, branch, tests), the shop's code, launch night and its checks. `board.ts` is the whiteboard: the stickies are the truth, and `lists()` makes decisions, problems and questions out of them. `git.ts` is a small git that runs on data, without a disk. `team.ts` has the actions: the desk of each student, the team's repository, merging. `mates.ts` is the code the practice teammate brings, server only.
- Student code runs only in the browser of the student, in a worker (`runner.ts`). The server never runs it, so passed tests are a claim. The company side says so.
- `components/sprint/`: all screens. `Sheet.tsx` is the page with its drawings, highlights and notes, `player.ts` plays the lesson to the second, `pen.tsx` draws everything by hand, `talk.ts` is the live conversation, `mentor.tsx` its controls, `Tasks.tsx` the exercises, `Pad.tsx` the notebook, `Meeting.tsx`, `Board.tsx`, `Make.tsx` and `Term.tsx` the meeting, the whiteboard, the file and the git terminal, `Room.tsx` and `Code.tsx` the team room. `app/api/sprint`, `app/api/admin`: the routes.
- Nothing in the lesson is locked: a student can stop, ask or jump anywhere, and comes back to the same second.
- Guide first: read code together before asking for the problem, and give hints before answers. Never write in the notebook, on the page, on the board or in the code for a student. Help only with what they started, when they ask.
- Every AI call needs a fallback for a null answer. Never send levels, notes or story facts to a student.
- People at the company decide. Scores never pick or reject anyone.

## Layout of the earlier version

- `app/dev/tech-internship`, `app/dev/workplace`: the two intern workspaces.
- `app/dev/vi-console`: the company console.
- `app/api/dev/*`: AI routes.
- `components/workplace/`: all of the product code.
- `supabase/`: local database (`0001_staff`, `0120_vi_company_console`).

The `/dev` pages and API routes return 404 in production builds.

## Checks

`npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`. Never commit `.env*` files
other than `.env.example`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
