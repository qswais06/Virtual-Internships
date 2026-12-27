# Virtual internship

A standalone hackathon project: a virtual internship plus the company console for task and
intern management. It started as a copy from the Balesh web app and is developed on its own.
Do not read from, write to or sync with the Balesh repository or its database.

## Launch night, the current product

- `lib/sprint/content.ts`: what students see. `story.ts`: answers and the client's true story, server only.
- `lib/sprint/student.ts`, `admin.ts`: every action. `metrics.ts`: the five measures. `ai.ts`: the only door to the model.
- `lib/sprint/course.ts`: the Day 1 pages, what the mentor says about them and what they draw, server only. A drawing or highlight starts when its cue word is spoken. `narration.ts`: short spoken reactions. After changing a spoken line run `npm run voice`. `voice.ts`: speaking and listening.
- `lib/sprint/trials.ts`: the situations students can test a design against, and the practice teammate.
- `components/sprint/`: all screens. `player.ts` plays the lesson to the second, `pen.tsx` draws everything by hand, `mentor.tsx` is every conversation with the mentor or the owner, `Tasks.tsx` the exercises, `Room.tsx` the team room. `app/api/sprint`, `app/api/admin`: the two routes.
- Nothing in the lesson is locked: a student can stop, ask or jump anywhere, and comes back to the same second.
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
