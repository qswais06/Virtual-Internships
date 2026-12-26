import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bug, MessagesSquare, Rocket } from "lucide-react";
import { Brand } from "@/components/sprint/Brand";
import "@/components/sprint/sprint.css";

export const metadata: Metadata = { title: "Launch night" };
const DAYS = [
  { icon: Bug, day: "Day 1", title: "Take apart real bugs", text: "A mentor sits with you through three failures from a real kind of launch. You find them, break them and explain them." },
  { icon: MessagesSquare, day: "Day 2", title: "Meet the client", text: "A shop owner who knows shoes, not computers. Ask well, design a fix alone, then agree on one with your team." },
  { icon: Rocket, day: "Day 3", title: "Run the launch", text: "Write the code, keep the shop alive when it breaks, and leave with a report about how you work." },
];
export default function Home() {
  return (
    <div className="lx" style={{ background: "#fff" }}>
      <header className="top" style={{ justifyContent: "space-between" }}><Brand /><Link className="btn alt sm" href="/admin">For companies</Link></header>
      <main>
        <section className="hero">
          <h1>180 pairs of sneakers. <em>300 sold.</em></h1>
          <p className="lead">Launch night is a three day backend internship. A shop had a terrible night, the next one is coming, and it is yours to fix.</p>
          <div className="row"><Link className="btn" href="/sprint">Continue my sprint <ArrowRight aria-hidden /></Link></div>
          <p className="soft small">First time here? Open the invite link the company sent you.</p>
        </section>
        <section className="days" aria-label="The three days">{DAYS.map(d => <div key={d.day} className="card"><d.icon aria-hidden /><p className="eye">{d.day}</p><h2>{d.title}</h2><p className="soft">{d.text}</p></div>)}</section>
      </main>
    </div>
  );
}
