"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import BaleshLogo from "@/components/BaleshLogo";
import { createClient } from "@/lib/supabase/client";
import { errorText, rpc } from "@/lib/db/rpc";
import AuthCard from "./AuthCard";
import { Button } from "./ui";

// Accepts a team invite (/dev/vi-console/join?token=...). The invite only joins an account
// with the invited email; the server checks that.

type Step = { kind: "checking" } | { kind: "signin" } | { kind: "error"; text: string; email: string } | { kind: "missing" };

export default function JoinTeam() {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "checking" });

  const accept = useCallback(async () => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!/^[0-9a-f]{64}$/.test(token)) { setStep({ kind: "missing" }); return; }
    const sb = createClient();
    const { data } = await sb.auth.getSession();
    if (!data.session) { setStep({ kind: "signin" }); return; }
    try {
      const cohort = await rpc<string>(sb, "vi_accept_member_invite", { p_token: token });
      router.replace(`/dev/vi-console?cohort=${cohort}`);
    } catch (e) {
      setStep({ kind: "error", text: errorText(e), email: data.session.user.email ?? "" });
    }
  }, [router]);
  // accept only sets state after awaiting the session, never synchronously.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void accept(); }, [accept]);

  return (
    <main className="emp grid min-h-dvh place-items-center bg-muted px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-sm">
        <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground"><BaleshLogo size={18} /> Internship console</p>
        <h1 className="mt-3 text-xl font-semibold tracking-tight">Join your company&apos;s team</h1>
        <div className="mt-5">
          {step.kind === "checking" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking your invite</p>}
          {step.kind === "missing" && <p className="text-sm text-muted-foreground">This link is incomplete. Open the full link from your invite, or ask your team for a new one.</p>}
          {step.kind === "signin" && <AuthCard account="employer" note="Sign in or create an account with the email your invite was sent to." onDone={() => { setStep({ kind: "checking" }); void accept(); }} />}
          {step.kind === "error" && (
            <div className="space-y-4">
              <p className="text-sm text-brand-danger-ink" role="alert">{step.text}</p>
              <p className="text-[13px] text-muted-foreground">Signed in as {step.email}.</p>
              <Button icon={LogOut} onClick={async () => { await createClient().auth.signOut(); setStep({ kind: "signin" }); }}>Sign out and use another account</Button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
