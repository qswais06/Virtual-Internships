import { notFound } from "next/navigation";
import type { Metadata } from "next";
import InternshipApp from "@/components/workplace/internship/InternshipApp";

export const metadata: Metadata = { title: "SWAT operations internship · preview", robots: { index: false, follow: false } };
export default function WorkplacePreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <InternshipApp />;
}
