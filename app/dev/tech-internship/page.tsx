import { notFound } from "next/navigation";
import type { Metadata } from "next";
import TechApp from "@/components/workplace/tech/TechApp";

export const metadata: Metadata = {
  title: "Engineering internship · preview",
  robots: { index: false, follow: false },
};

// Local preview of the Balesh engineering internship.
export default function TechInternshipPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <TechApp />;
}
