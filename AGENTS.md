# Virtual internship

A standalone hackathon project: a virtual internship plus the company console for task and
intern management. It started as a copy from the Balesh web app and is developed on its own.
Do not read from, write to or sync with the Balesh repository or its database.

## Layout

- `app/dev/tech-internship`, `app/dev/workplace`: the two intern workspaces.
- `app/dev/vi-console`: the company console.
- `app/api/dev/*`: AI routes.
- `components/workplace/`: all of the product code.
- `supabase/`: local database (`0001_staff`, `0120_vi_company_console`).

The `/dev` pages and API routes return 404 in production builds.

## Checks

`npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`. Never commit `.env*` files
other than `.env.example`.
