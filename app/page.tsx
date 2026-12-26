import Link from "next/link";

const PLACES = [
  { href: "/dev/tech-internship", title: "Engineering internship", text: "The intern's workspace: tickets, code, reviews and the virtual mentor." },
  { href: "/dev/workplace", title: "Operations internship", text: "The intern's workspace for the ten day operations programme." },
  { href: "/dev/vi-console", title: "Company console", text: "Task management and intern management for the host company." },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Virtual internship</h1>
      <ul className="mt-8 space-y-3">
        {PLACES.map(p => (
          <li key={p.href}>
            <Link href={p.href} className="block rounded-xl border border-border bg-surface p-5 hover:border-foreground">
              <span className="font-medium">{p.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{p.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
