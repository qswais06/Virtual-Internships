import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ConsoleApp from "@/components/workplace/console/ConsoleApp";

export const metadata: Metadata = {
  title: "Internship console · preview",
  robots: { index: false, follow: false },
};

// Local preview of the company console for a virtual internship. Host companies' own staff
// use it; it is separate from the Balesh staff console under /admin.
export default function InternshipConsolePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ConsoleApp />;
}
