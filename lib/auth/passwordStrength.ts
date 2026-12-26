// Shared password strength scoring + presentation, used by every auth form so the
// "show password" + strength UX is identical everywhere (signup, hire, reset, settings).

// 0 = none · 1 Weak · 2 Fair · 3 Good · 4 Strong
export function scorePassword(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

// Mirrors the Supabase Auth password policy (Dashboard → Authentication → Passwords):
// min length 8 + at least one lowercase, uppercase, digit, and symbol. KEEP IN SYNC with
// the dashboard — this is the client-side pre-check so users get a friendly message
// instead of Supabase's raw "weak password" error after submit.
export function passwordPolicyIssue(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (!/[a-z]/.test(pw)) return "Add a lowercase letter.";
  if (!/[A-Z]/.test(pw)) return "Add an uppercase letter.";
  if (!/\d/.test(pw)) return "Add a number.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Add a symbol (like ! or #).";
  return null;
}

export const STRENGTH: { label: string; bar: string; text: string }[] = [
  { label: "", bar: "bg-border", text: "" },
  { label: "Weak", bar: "bg-destructive", text: "text-destructive" },
  { label: "Fair", bar: "bg-brand-warn", text: "text-brand-warn" },
  { label: "Good", bar: "bg-brand-accent", text: "text-brand-accent" },
  { label: "Strong", bar: "bg-brand-success", text: "text-brand-success" },
];
