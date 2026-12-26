// Typed RPC calls for the redesign (Grow, Passport, Radar, Pipeline, Trust). The generated
// lib/db/types.ts predates migrations 0112 to 0116, so calls go through this one shim
// instead of a cast at every call site. Regenerate types after the migrations are applied
// to production and this can narrow to the generated signatures.
import type { SupabaseClient } from "@supabase/supabase-js";

type AnyClient = SupabaseClient<any, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type RawError = { code?: string; message: string; details?: string | null } | null;
type RpcCapable = { rpc: (fn: string, p?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: RawError }> };

export class RpcError extends Error {
  code?: string;
  /** The redesign migrations are not applied to this database yet. */
  notEnabled: boolean;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
    this.notEnabled = code === "PGRST202" || code === "42883" || code === "42P01" || code === "PGRST205";
  }
}

// P0001 is our own friendly raise (safe to show). 42501 is a permission failure.
export function friendly(err: RawError): RpcError {
  if (!err) return new RpcError("Something went wrong.");
  if (err.code === "P0001" || err.code === "P0002") return new RpcError(err.message, err.code);
  if (err.code === "42501") return new RpcError("You do not have access to do that.", err.code);
  const e = new RpcError("Something went wrong. Please try again.", err.code);
  if (e.notEnabled) e.message = "This part of Balesh is not switched on yet.";
  return e;
}

export async function rpc<T>(supabase: AnyClient, fn: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as RpcCapable).rpc(fn, params);
  if (error) throw friendly(error);
  return data as T;
}

export const isNotEnabled = (e: unknown) => e instanceof RpcError && e.notEnabled;
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

// Untyped table access for the new tables (RLS still applies).
export function table(supabase: AnyClient, name: string) {
  return (supabase as unknown as { from: (t: string) => ReturnType<AnyClient["from"]> }).from(name);
}
