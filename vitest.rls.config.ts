import { defineConfig } from "vitest/config";

// Separate config so the RLS integration suite never runs in the default
// `npm test` (which must stay fast + offline). Run with `npm run test:rls`
// against a NON-PRODUCTION Supabase — see tests/rls/README.md.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rls/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
