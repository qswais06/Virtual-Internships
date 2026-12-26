# Virtual internship

A standalone hackathon project: a virtual internship plus the company console for task and
intern management. It started as a copy from the Balesh web app and is developed on its own.
Do not read from, write to or sync with the Balesh repository or its database.

## Launch night, the current product

- `lib/sprint/content.ts`: what students see. `story.ts`: answers and the client's true story, server only.
- `lib/sprint/student.ts`, `admin.ts`: every action. `metrics.ts`: the five measures. `ai.ts`: the only door to the model.
- `lib/sprint/narration.ts`: the mentor's spoken story and its drawings, server only. After changing a line run `npm run voice`. `voice.ts`: speaking and listening.
- `components/sprint/`: all screens. `app/api/sprint`, `app/api/admin`: the two routes.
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
