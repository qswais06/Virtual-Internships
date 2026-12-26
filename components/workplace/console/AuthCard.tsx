"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { passwordPolicyIssue } from "@/lib/auth/passwordStrength";
import { Button, Field, inputCls } from "./ui";

// Sign in, or create a Balesh account, without leaving the page. Company staff get an
// account with no company attached (their access comes from the cohort invite); interns get
// a student account. Used by the console, the team invite link and the internship join link.

export default function AuthCard({ account, email: invitedEmail = "", onDone, note }: {
  account: "employer" | "student";
  email?: string;
  onDone: () => void;
  note?: string;
}) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const sb = createClient();
    if (mode === "in") {
      setBusy(true);
      const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (err) { setError(err.message === "Invalid login credentials" ? "That email and password do not match." : err.message); return; }
      onDone();
      return;
    }
    const issue = passwordPolicyIssue(password);
    if (issue) { setError(issue); return; }
    if (!name.trim()) { setError("Add your name."); return; }
    if (!consent) { setError("Agree to the terms to create an account."); return; }
    setBusy(true);
    const { data, error: err } = await sb.auth.signUp({
      email: email.trim(), password,
      options: { data: { account_type: account, full_name: name.trim(), terms_accepted: true } },
    });
    setBusy(false);
    if (err) { setError(err.message); return; }
    if (data.session) onDone(); else setSent(true);
  }

  if (sent) return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">Check your email</p>
      <p className="text-muted-foreground">We sent a link to {email}. Confirm your account, then open this page again.</p>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <div className="flex gap-1.5" role="group" aria-label="Sign in or create an account">
        {(["in", "up"] as const).map(m => (
          <button key={m} type="button" onClick={() => { setMode(m); setError(""); }} aria-pressed={mode === m}
            className={`h-9 flex-1 rounded-lg text-[13px] font-medium ${mode === m ? "bg-foreground text-white" : "border border-border text-muted-foreground hover:text-foreground"}`}>
            {m === "in" ? "I have an account" : "Create an account"}
          </button>
        ))}
      </div>
      {mode === "up" && <Field label="Full name">{id => <input id={id} value={name} onChange={e => setName(e.target.value)} className={inputCls} autoComplete="name" />}</Field>}
      <Field label="Email" hint={invitedEmail ? "Use the email your invite was sent to." : undefined}>{id => <input id={id} type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputCls} autoComplete="email" required />}</Field>
      <Field label="Password" hint={mode === "up" ? "At least 8 characters with upper and lower case letters, a number and a symbol." : undefined}>
        {id => <input id={id} type="password" value={password} onChange={e => setPassword(e.target.value)} className={inputCls} autoComplete={mode === "in" ? "current-password" : "new-password"} required />}
      </Field>
      {mode === "up" && (
        <label className="flex items-start gap-2 text-[13px] text-muted-foreground">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
          <span>I agree to the <Link href="/terms" target="_blank" className="text-brand-dark underline">Terms</Link> and the <Link href="/privacy" target="_blank" className="text-brand-dark underline">Privacy Policy</Link>.</span>
        </label>
      )}
      {error && <p className="text-sm text-brand-danger-ink" role="alert">{error}</p>}
      <Button type="submit" variant="primary" className="w-full" icon={busy ? Loader2 : mode === "in" ? LogIn : UserPlus} disabled={busy}>
        {mode === "in" ? "Sign in" : "Create account"}
      </Button>
    </form>
  );
}
