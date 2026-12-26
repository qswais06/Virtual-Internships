// Minimal Supabase REST helpers for the RLS suite — plain fetch against
// PostgREST + GoTrue admin, no SDK dependency. Reads creds from env; the suite
// skips entirely if they're absent (see isolation.test.ts).

export const URL = process.env.RLS_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const ANON = process.env.RLS_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SERVICE = process.env.RLS_SUPABASE_SERVICE_ROLE_KEY ?? "";

// Guard: only run when explicitly configured against a NON-prod project.
// RLS_ALLOW_PROD=1 overrides the localhost/staging check (use with care).
export const RLS_ENABLED =
  !!URL && !!ANON && !!SERVICE &&
  (process.env.RLS_ALLOW_PROD === "1" || /localhost|127\.0\.0\.1|staging|test/i.test(URL));

type Json = Record<string, unknown>;

// Create a confirmed user via the GoTrue admin API (service role).
export async function adminCreateUser(email: string, password: string, meta: Json): Promise<string> {
  const res = await fetch(`${URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: meta }),
  });
  const j = (await res.json()) as Json;
  if (!res.ok || !j.id) throw new Error(`adminCreateUser failed: ${JSON.stringify(j)}`);
  return j.id as string;
}

export async function adminDeleteUser(id: string): Promise<void> {
  await fetch(`${URL}/auth/v1/admin/users/${id}`, {
    method: "DELETE",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
  });
}

// Password sign-in → access token for acting AS that user (RLS applies).
export async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const j = (await res.json()) as Json;
  if (!res.ok || !j.access_token) throw new Error(`signIn failed: ${JSON.stringify(j)}`);
  return j.access_token as string;
}

// REST read as a given identity (token = a user's JWT, or ANON for anonymous).
export async function restGet(path: string, token: string): Promise<{ status: number; rows: unknown[] }> {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    headers: { apikey: ANON, Authorization: `Bearer ${token}` },
  });
  const rows = res.ok ? ((await res.json()) as unknown[]) : [];
  return { status: res.status, rows: Array.isArray(rows) ? rows : [] };
}

// REST write (PATCH/POST/RPC) as a given identity. Returns status + body.
export async function restWrite(
  path: string,
  token: string,
  method: "PATCH" | "POST",
  body: Json,
): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
  });
  let parsed: unknown = null;
  try { parsed = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body: parsed };
}

export const rid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}@baleshsim.test`;
