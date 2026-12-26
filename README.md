# Virtual internship

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3100.

## Company console with a real database

The console has a sample preview that needs no database. For accounts, invites and syncing,
start Docker, then:

```bash
supabase start
cp .env.example .env.local   # paste the anon key printed above
LOCAL_SERVICE_ROLE_KEY=<service_role key> VI_DEMO_PASSWORD=<choose one> npm run seed
```

Demo accounts are listed at the top of `scripts/dev/seed-vi-console.mts`.
