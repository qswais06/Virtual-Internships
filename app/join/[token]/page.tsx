import type { Metadata } from "next";
import Join from "@/components/sprint/Join";
import { byToken } from "@/lib/sprint/auth";
import { one } from "@/lib/sprint/db";
import "@/components/sprint/sprint.css";

export const metadata: Metadata = { title: "Join the sprint", robots: { index: false }, referrer: "no-referrer" };
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, p = await byToken(token);
  if (!p) return <div className="lx"><main className="stage"><div className="in"><h1>This link does not work</h1><p>Check that you copied all of it, or ask the company for a new one.</p></div></main></div>;
  const t = await one<{ name: string }>("select name from sprint.teams where id=$1", [p.team_id]);
  return <Join token={token} name={p.name} team={t!.name} back={Boolean(p.consent_at)} />;
}
