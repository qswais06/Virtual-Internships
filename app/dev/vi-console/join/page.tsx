import { notFound } from "next/navigation";
import type { Metadata } from "next";
import JoinTeam from "@/components/workplace/console/JoinTeam";

export const metadata: Metadata = {
  title: "Join your company's internship console",
  robots: { index: false, follow: false },
};

// A teammate opens their invite link here: sign in or create an account, then join the team.
export default function JoinTeamPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <JoinTeam />;
}
