import { createBrowserClient } from "@supabase/ssr";

// Browser (Client Component) Supabase client. Uses the publishable/anon key —
// safe to ship to the browser; all access is governed by RLS.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
