# Virtual internship

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://127.0.0.1:3100.

## Company console with a real database

The steps above give the sample preview, with no database. For accounts, invites and syncing,
start Docker, then:

```bash
supabase start
# paste the anon key printed above into .env.local
LOCAL_SERVICE_ROLE_KEY=<service_role key> VI_DEMO_PASSWORD=<choose one> npm run seed
```

Demo accounts are listed at the top of `scripts/dev/seed-vi-console.mts`.
