import type { Metadata } from "next";
import Admin from "@/components/sprint/Admin";

export const metadata: Metadata = { title: "Company side", robots: { index: false } };
export default function Page() { return <Admin />; }
