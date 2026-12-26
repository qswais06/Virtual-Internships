import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { RLS_ENABLED, SERVICE, adminCreateUser, adminDeleteUser, signIn, restGet, restWrite, rid } from "./helpers";

// The virtual internship company console (migration 0120): proves, as real users, that only
// the right people reach a cohort's data and that each role can do only its own actions.
// Skips unless RLS_SUPABASE_* env points at a NON-prod project (see README).

// A throwaway password, new on every run.
const PW = `Aa1!${crypto.randomUUID()}`;
type Res = { status: number; body: unknown };
const rpc = (fn: string, token: string, args: Record<string, unknown>): Promise<Res> => restWrite(`rpc/${fn}`, token, "POST", args);
const ok = (r: Res) => r.status >= 200 && r.status < 300;
const errText = (r: Res) => JSON.stringify(r.body);

describe.skipIf(!RLS_ENABLED)("virtual internship console isolation", () => {
  const users: string[] = [];
  const tok: Record<string, string> = {};
  const email: Record<string, string> = {};
  let cohort = "", internA = "", internB = "", reviewerId = "", viewerId = "";

  async function user(key: string, type: "student" | "employer") {
    email[key] = rid(`vi-${key}`);
    users.push(await adminCreateUser(email[key], PW, { account_type: type, full_name: `VI ${key}`, country: "jordan" }));
    tok[key] = await signIn(email[key], PW);
    return users.at(-1)!;
  }

  beforeAll(async () => {
    const staffId = await user("staff", "employer");
    for (const k of ["owner", "admin", "reviewer", "viewer", "outsider"]) await user(k, "employer");
    for (const k of ["a", "b"]) await user(k, "student");
    // Make the staff user Balesh staff with the service role.
    const s = await restWrite("app_staff", SERVICE, "POST", { user_id: staffId, role: "admin" });
    expect(ok(s), errText(s)).toBe(true);

    const made = await rpc("vi_create_cohort", tok.staff, { p_company: "Test Co", p_program: "Engineering virtual internship", p_name: "RLS cohort", p_starts_on: "2026-11-29", p_owner_email: email.owner, p_owner_name: "Owner" });
    expect(ok(made), errText(made)).toBe(true);
    const c = made.body as { cohort_id: string; token: string };
    cohort = c.cohort_id;
    expect(ok(await rpc("vi_accept_member_invite", tok.owner, { p_token: c.token }))).toBe(true);

    for (const [k, role] of [["admin", "admin"], ["reviewer", "reviewer"], ["viewer", "viewer"]] as const) {
      const inv = await rpc("vi_invite_member", tok.owner, { p_cohort: cohort, p_email: email[k], p_name: k, p_title: "", p_role: role });
      expect(ok(inv), errText(inv)).toBe(true);
      const { id, token } = inv.body as { id: string; token: string };
      if (k === "reviewer") reviewerId = id;
      if (k === "viewer") viewerId = id;
      expect(ok(await rpc("vi_accept_member_invite", tok[k], { p_token: token }))).toBe(true);
    }
    for (const k of ["a", "b"]) {
      const add = await rpc("vi_add_intern", tok.owner, { p_cohort: cohort, p_email: email[k], p_name: `Intern ${k}`, p_university: "", p_major: "" });
      expect(ok(add), errText(add)).toBe(true);
      const { id, token } = add.body as { id: string; token: string };
      if (k === "a") internA = id; else internB = id;
      if (k === "a") {
        // B cannot take A's invite: the email has to match.
        expect(ok(await rpc("vi_accept_intern_invite", tok.b, { p_token: token }))).toBe(false);
        expect(ok(await rpc("vi_accept_intern_invite", tok.a, { p_token: token }))).toBe(true);
      } else {
        expect(ok(await rpc("vi_accept_intern_invite", tok.b, { p_token: token }))).toBe(true);
      }
    }
  });

  afterAll(async () => {
    if (cohort) await fetch(`${process.env.RLS_SUPABASE_URL}/rest/v1/vi_cohorts?id=eq.${cohort}`, { method: "DELETE", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
    for (const id of users) await adminDeleteUser(id);
  });

  it("only Balesh staff can start a cohort", async () => {
    const r = await rpc("vi_create_cohort", tok.owner, { p_company: "X", p_program: "Y", p_name: "Z", p_starts_on: "2026-12-01", p_owner_email: email.owner });
    expect(ok(r)).toBe(false);
  });

  it("no one reads the tables directly, not even an owner", async () => {
    for (const t of ["vi_cohorts", "vi_members", "vi_interns", "vi_messages", "vi_notes", "vi_reviews"]) {
      const { rows } = await restGet(`${t}?select=*`, tok.owner);
      expect(rows, t).toHaveLength(0);
    }
  });

  it("an outsider and an intern cannot open the console", async () => {
    expect(ok(await rpc("vi_console_state", tok.outsider, { p_cohort: cohort }))).toBe(false);
    expect(ok(await rpc("vi_console_state", tok.a, { p_cohort: cohort }))).toBe(false);
  });

  it("a viewer reads the console but sees no invite links and cannot change anything", async () => {
    const r = await rpc("vi_console_state", tok.viewer, { p_cohort: cohort });
    expect(ok(r), errText(r)).toBe(true);
    const s = r.body as { members: { invite: string | null }[]; interns: unknown[] };
    expect(s.interns).toHaveLength(2);
    expect(s.members.every(m => m.invite === null)).toBe(true);
    expect(ok(await rpc("vi_send_message", tok.viewer, { p_cohort: cohort, p_intern: internA, p_body: "hi" }))).toBe(false);
    expect(ok(await rpc("vi_save_note", tok.viewer, { p_intern: internA, p_body: "x" }))).toBe(false);
  });

  it("a reviewer messages and reviews but cannot add interns, tasks or teammates", async () => {
    expect(ok(await rpc("vi_send_message", tok.reviewer, { p_cohort: cohort, p_intern: internA, p_body: "How is BAL-141 going?" }))).toBe(true);
    expect(ok(await rpc("vi_save_note", tok.reviewer, { p_intern: internA, p_body: "Private note" }))).toBe(true);
    expect(ok(await rpc("vi_save_review", tok.reviewer, { p_intern: internA, p_ratings: { quality: "solid" }, p_recommendation: "keep", p_comments: "" }))).toBe(true);
    expect(ok(await rpc("vi_save_review", tok.reviewer, { p_intern: internA, p_ratings: { iq: "strong" }, p_recommendation: "", p_comments: "" }))).toBe(false);
    expect(ok(await rpc("vi_add_intern", tok.reviewer, { p_cohort: cohort, p_email: rid("x"), p_name: "X", p_university: "", p_major: "" }))).toBe(false);
    expect(ok(await rpc("vi_add_task", tok.reviewer, { p_cohort: cohort, p_title: "Test plan", p_kind: "task", p_day: 8, p_reviewer: "mentor", p_brief: "", p_acceptance: [], p_assigned: null }))).toBe(false);
    expect(ok(await rpc("vi_invite_member", tok.reviewer, { p_cohort: cohort, p_email: rid("y"), p_name: "", p_title: "", p_role: "viewer" }))).toBe(false);
  });

  it("an admin cannot promote anyone to admin; nobody changes their own role", async () => {
    expect(ok(await rpc("vi_set_member_role", tok.admin, { p_member: viewerId, p_role: "admin" }))).toBe(false);
    expect(ok(await rpc("vi_set_member_role", tok.admin, { p_member: viewerId, p_role: "reviewer" }))).toBe(true);
    expect(ok(await rpc("vi_set_member_role", tok.admin, { p_member: viewerId, p_role: "viewer" }))).toBe(true);
    const me = (await rpc("vi_console_state", tok.owner, { p_cohort: cohort })).body as { viewer: string };
    expect(ok(await rpc("vi_set_member_role", tok.owner, { p_member: me.viewer, p_role: "viewer" }))).toBe(false);
    expect(ok(await rpc("vi_remove_member", tok.admin, { p_member: me.viewer }))).toBe(false);
  });

  it("an intern syncs only their own work", async () => {
    const summary = { day: 2, items: { "BAL-141": { doneDay: 1, reviewRounds: 1 } }, help: [], standups: [], requests: 0, notes: 0, threads: { received: 0, answered: 0 } };
    expect(ok(await rpc("vi_sync_progress", tok.a, { p_intern: internA, p_summary: summary, p_state: null }))).toBe(true);
    expect(ok(await rpc("vi_sync_progress", tok.b, { p_intern: internA, p_summary: summary, p_state: null }))).toBe(false);
    const s = (await rpc("vi_console_state", tok.owner, { p_cohort: cohort })).body as { interns: { id: string; summary: { day: number } | null }[] };
    expect(s.interns.find(i => i.id === internA)!.summary!.day).toBe(2);
  });

  it("only the intern reads back their own saved workspace", async () => {
    const summary = { day: 3, items: {}, help: [], standups: [], requests: 0, notes: 0, threads: { received: 0, answered: 0 } };
    expect(ok(await rpc("vi_sync_progress", tok.a, { p_intern: internA, p_summary: summary, p_state: { v: 1, day: 3 } }))).toBe(true);
    const mine = await rpc("vi_my_workspace", tok.a, { p_intern: internA });
    expect(ok(mine), errText(mine)).toBe(true);
    expect((mine.body as { state: { day: number } }).state.day).toBe(3);
    expect(ok(await rpc("vi_my_workspace", tok.b, { p_intern: internA }))).toBe(false);
    expect(ok(await rpc("vi_my_workspace", tok.owner, { p_intern: internA }))).toBe(false);
    const inbox = (await rpc("vi_intern_inbox", tok.a, { p_intern: internA })).body as { synced: { day: number; has_workspace: boolean } };
    expect(inbox.synced.day).toBe(3);
    expect(inbox.synced.has_workspace).toBe(true);
  });

  it("an intern's inbox has their thread and announcements, never another intern's or the team's notes", async () => {
    expect(ok(await rpc("vi_send_message", tok.owner, { p_cohort: cohort, p_intern: null, p_body: "Demo day is Thursday." }))).toBe(true);
    expect(ok(await rpc("vi_send_message", tok.owner, { p_cohort: cohort, p_intern: internB, p_body: "Only for B" }))).toBe(true);
    expect(ok(await rpc("vi_send_message", tok.a, { p_cohort: cohort, p_intern: internA, p_body: "Going well, PR is open." }))).toBe(true);
    // An intern cannot write in someone else's thread or to everyone.
    expect(ok(await rpc("vi_send_message", tok.a, { p_cohort: cohort, p_intern: internB, p_body: "hi" }))).toBe(false);
    expect(ok(await rpc("vi_send_message", tok.a, { p_cohort: cohort, p_intern: null, p_body: "hi all" }))).toBe(false);

    const inbox = await rpc("vi_intern_inbox", tok.a, { p_intern: internA });
    expect(ok(inbox), errText(inbox)).toBe(true);
    const text = JSON.stringify(inbox.body);
    expect(text).toContain("Demo day is Thursday.");
    expect(text).toContain("How is BAL-141 going?");
    expect(text).not.toContain("Only for B");
    expect(text).not.toContain("Private note");
    expect(ok(await rpc("vi_intern_inbox", tok.b, { p_intern: internA }))).toBe(false);
  });

  it("tasks reach only the interns they are assigned to, and reviewers mark them done", async () => {
    const t = await rpc("vi_add_task", tok.admin, { p_cohort: cohort, p_title: "Write a test plan", p_kind: "task", p_day: 8, p_reviewer: reviewerId, p_brief: "Slow networks", p_acceptance: ["Covers 3G"], p_assigned: [internB] });
    expect(ok(t), errText(t)).toBe(true);
    const task = t.body as string;
    expect(JSON.stringify((await rpc("vi_intern_inbox", tok.a, { p_intern: internA })).body)).not.toContain("Write a test plan");
    expect(JSON.stringify((await rpc("vi_intern_inbox", tok.b, { p_intern: internB })).body)).toContain("Write a test plan");
    expect(ok(await rpc("vi_mark_task_done", tok.reviewer, { p_task: task, p_intern: internA, p_day: 8 }))).toBe(false);
    expect(ok(await rpc("vi_mark_task_done", tok.reviewer, { p_task: task, p_intern: internB, p_day: 8 }))).toBe(true);
    expect(ok(await rpc("vi_mark_task_done", tok.viewer, { p_task: task, p_intern: internB, p_day: null }))).toBe(false);
  });

  it("a task due the day after the last day adds that day, but not two days after", async () => {
    expect(ok(await rpc("vi_add_task", tok.owner, { p_cohort: cohort, p_title: "Day eleven task", p_kind: "task", p_day: 12, p_reviewer: "mentor", p_brief: "", p_acceptance: [], p_assigned: null }))).toBe(false);
    expect(ok(await rpc("vi_add_task", tok.owner, { p_cohort: cohort, p_title: "Day eleven task", p_kind: "task", p_day: 11, p_reviewer: "mentor", p_brief: "", p_acceptance: [], p_assigned: null }))).toBe(true);
    const s = (await rpc("vi_console_state", tok.owner, { p_cohort: cohort })).body as { cohort: { days: number } };
    expect(s.cohort.days).toBe(11);
  });

  it("a started intern cannot be removed", async () => {
    expect(ok(await rpc("vi_remove_intern", tok.owner, { p_intern: internA }))).toBe(false);
  });
});
