import type { Metadata } from "next";
import Sprint from "@/components/sprint/Sprint";

export const metadata: Metadata = { title: "Launch night", robots: { index: false } };
export default function Page() { return <Sprint />; }
