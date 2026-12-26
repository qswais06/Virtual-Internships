import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { one } from "./db";

export type Person = { id: string; team_id: string; name: string; human: boolean; consent_at: Date | null; day: number };
const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 21 };
export const newToken = () => randomBytes(24).toString("hex");

export const byToken = (token: string) =>
  /^[0-9a-f]{48}$/.test(token) ? one<Person>("select p.id, p.team_id, p.name, p.human, p.consent_at, t.day from sprint.people p join sprint.teams t on t.id = p.team_id where p.token = $1", [token]) : Promise.resolve(undefined);
export async function student() {
  const p = await byToken((await cookies()).get("lx_student")?.value ?? "");
  return p?.consent_at ? p : undefined;
}
export async function signInStudent(token: string) { (await cookies()).set("lx_student", token, opts); }

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const mac = (s: string) => createHmac("sha256", process.env.ADMIN_PASSWORD ?? "").update(s).digest("hex");
export async function isAdmin() {
  return Boolean(process.env.ADMIN_PASSWORD) && same((await cookies()).get("lx_admin")?.value ?? "", mac("sprint-admin"));
}
const tries: number[] = [];
export async function signInAdmin(password: string): Promise<string | null> {
  if (!process.env.ADMIN_PASSWORD) return "Set ADMIN_PASSWORD in the environment first.";
  const now = Date.now();
  while (tries.length && now - tries[0] > 600_000) tries.shift();
  if (tries.length >= 20) return "Too many tries. Wait ten minutes.";
  if (!same(mac(password), mac(process.env.ADMIN_PASSWORD))) { tries.push(now); return "That password is not right."; }
  (await cookies()).set("lx_admin", mac("sprint-admin"), opts);
  return null;
}

// A browser on another site cannot post here with the user's cookie.
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}
