-- Virtual internship: the company console, on the server.
--
-- A host company runs a cohort of the virtual internship with Balesh. Its own staff (members)
-- add interns, add tasks, message interns, review work and write reports. Interns work in the
-- internship workspace, which uploads a summary of their work after each change and a full
-- snapshot at the end of each day. Plan: docs/plans/vi-company-console.md.
--
-- Access model. Every table has row level security on and no policies: nothing is read or
-- written directly through the API. All access goes through the security definer functions
-- below, and each one checks who is calling:
--   * members act by role: owner, admin, reviewer, viewer (see vi_require);
--   * an intern only syncs their own work and reads their own inbox;
--   * an invite links an account only when the signed in email matches the invited email;
--   * team notes and reviews are never returned to interns.
-- Cohorts are created by Balesh staff (is_staff), who invite the company's first owner.
--
-- NOT applied to production. Tested on the local stack only (tests/rls/vi-console.test.ts).

-- ── Tables

create table public.vi_cohorts (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (char_length(company_name) between 1 and 120),
  program text not null check (char_length(program) between 1 and 120),
  -- which internship workspace the interns use; the operations internship joins later.
  track text not null default 'engineering' check (track in ('engineering')),
  name text not null check (char_length(name) between 1 and 80),
  starts_on date not null,
  days int not null default 10 check (days between 1 and 30),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.vi_members (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  name text not null default '' check (char_length(name) <= 120),
  title text not null default '' check (char_length(title) <= 120),
  role text not null check (role in ('owner', 'admin', 'reviewer', 'viewer')),
  status text not null default 'invited' check (status in ('invited', 'active')),
  -- cleared once the invite is accepted.
  invite_token text unique check (invite_token is null or invite_token ~ '^[0-9a-f]{64}$'),
  added_at timestamptz not null default now(),
  joined_at timestamptz,
  check ((status = 'active') = (user_id is not null))
);
create unique index vi_members_one_email on public.vi_members (cohort_id, lower(email));
create unique index vi_members_one_user on public.vi_members (cohort_id, user_id) where user_id is not null;
create index vi_members_user on public.vi_members (user_id) where user_id is not null;

create table public.vi_interns (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  -- set null on account deletion so the cohort keeps the record of work.
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  name text not null check (char_length(name) between 1 and 120),
  university text not null default '' check (char_length(university) <= 160),
  major text not null default '' check (char_length(major) <= 120),
  status text not null default 'invited' check (status in ('invited', 'active', 'finished')),
  invite_token text unique check (invite_token is null or invite_token ~ '^[0-9a-f]{64}$'),
  added_at timestamptz not null default now(),
  joined_at timestamptz,
  last_active_at timestamptz,
  -- the intern's work as the console reads it, computed by the workspace (see
  -- components/workplace/console/program.ts). Small; replaced on every sync.
  summary jsonb check (summary is null or jsonb_typeof(summary) = 'object'),
  summary_at timestamptz,
  -- the full workspace (code, pull requests, documents), kept for review. Large; sent at the
  -- end of each day.
  state jsonb check (state is null or jsonb_typeof(state) = 'object'),
  state_at timestamptz
);
create unique index vi_interns_one_email on public.vi_interns (cohort_id, lower(email));
create unique index vi_interns_one_user on public.vi_interns (cohort_id, user_id) where user_id is not null;
create index vi_interns_user on public.vi_interns (user_id) where user_id is not null;

create table public.vi_tasks (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 160),
  kind text not null check (kind in ('bug', 'feature', 'review', 'incident', 'document', 'task')),
  day int not null check (day between 1 and 30),
  -- 'mentor' (the virtual mentor) or a vi_members id, as text.
  reviewer text not null default 'mentor' check (char_length(reviewer) <= 64),
  brief text not null default '' check (char_length(brief) <= 4000),
  acceptance text[] not null default '{}' check (cardinality(acceptance) <= 20),
  -- null: every intern in the cohort. Otherwise the vi_interns ids it is for.
  assigned uuid[] check (assigned is null or cardinality(assigned) between 1 and 500),
  created_by uuid references public.vi_members(id) on delete set null,
  created_at timestamptz not null default now(),
  -- the full task as the intern sees it, when written with the guided Add task
  -- (components/workplace/console/taskSpec.ts): problem, done when, hints, steps, starter files.
  spec jsonb check (spec is null or (jsonb_typeof(spec) = 'object' and pg_column_size(spec) <= 262144))
);
create index vi_tasks_cohort on public.vi_tasks (cohort_id, day);

create table public.vi_task_done (
  task_id uuid not null references public.vi_tasks(id) on delete cascade,
  intern_id uuid not null references public.vi_interns(id) on delete cascade,
  day int not null check (day between 1 and 30),
  marked_by uuid references public.vi_members(id) on delete set null,
  marked_at timestamptz not null default now(),
  primary key (task_id, intern_id)
);

create table public.vi_messages (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  -- null: an announcement to every intern in the cohort.
  intern_id uuid references public.vi_interns(id) on delete cascade,
  from_member uuid references public.vi_members(id) on delete set null,
  from_intern boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (not (from_intern and intern_id is null))
);
create index vi_messages_thread on public.vi_messages (cohort_id, intern_id, created_at);

-- Every guided Add task conversation (brief, answers, drafts, change requests, decision), kept to
-- tune the task generator. Staff and the cohort's owners and admins only.
create table public.vi_task_drafts (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  task_id uuid references public.vi_tasks(id) on delete set null,
  log jsonb not null check (jsonb_typeof(log) = 'object' and pg_column_size(log) <= 1048576),
  created_by uuid references public.vi_members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index vi_task_drafts_cohort on public.vi_task_drafts (cohort_id, created_at desc);

-- When each person last read a thread ('all' or an intern id).
create table public.vi_reads (
  cohort_id uuid not null references public.vi_cohorts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  thread text not null check (char_length(thread) <= 64),
  read_at timestamptz not null default now(),
  primary key (cohort_id, user_id, thread)
);

-- Private to the company team. Never returned to interns.
create table public.vi_notes (
  intern_id uuid primary key references public.vi_interns(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  updated_by uuid references public.vi_members(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.vi_reviews (
  intern_id uuid primary key references public.vi_interns(id) on delete cascade,
  ratings jsonb not null default '{}' check (jsonb_typeof(ratings) = 'object'),
  recommendation text not null default '' check (recommendation in ('', 'interview', 'keep', 'not_now')),
  comments text not null default '' check (char_length(comments) <= 4000),
  updated_by uuid references public.vi_members(id) on delete set null,
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['vi_cohorts', 'vi_members', 'vi_interns', 'vi_tasks', 'vi_task_drafts', 'vi_task_done', 'vi_messages', 'vi_reads', 'vi_notes', 'vi_reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ── Helpers (internal: not callable through the API)

create or replace function public.vi_new_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

create or replace function public.vi_ms(t timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select case when t is null then null else (extract(epoch from t) * 1000)::bigint end;
$$;

create or replace function public.vi_caller_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = auth.uid();
$$;

-- The calling member's row when their role is one of p_roles; raises otherwise.
create or replace function public.vi_require(p_cohort uuid, p_roles text[])
returns public.vi_members
language plpgsql stable security definer set search_path = '' as $$
declare m public.vi_members;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.vi_members
   where cohort_id = p_cohort and user_id = auth.uid() and status = 'active';
  if m.id is null or not (m.role = any (p_roles)) then
    raise exception 'You do not have access to do that.' using errcode = '42501';
  end if;
  return m;
end $$;

revoke all on function public.vi_new_token() from public, anon, authenticated;
revoke all on function public.vi_ms(timestamptz) from public, anon, authenticated;
revoke all on function public.vi_caller_email() from public, anon, authenticated;
revoke all on function public.vi_require(uuid, text[]) from public, anon, authenticated;

-- ── Balesh staff: start a cohort and invite its first owner

create or replace function public.vi_create_cohort(
  p_company text, p_program text, p_name text, p_starts_on date,
  p_owner_email text, p_owner_name text default ''
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.vi_cohorts; m public.vi_members;
begin
  if not coalesce(public.is_staff(), false) then raise exception 'Only Balesh staff can start a cohort.' using errcode = '42501'; end if;
  insert into public.vi_cohorts (company_name, program, name, starts_on, created_by)
  values (btrim(p_company), btrim(p_program), btrim(p_name), p_starts_on, auth.uid()) returning * into c;
  insert into public.vi_members (cohort_id, email, name, role, invite_token)
  values (c.id, lower(btrim(p_owner_email)), btrim(coalesce(p_owner_name, '')), 'owner', public.vi_new_token()) returning * into m;
  return jsonb_build_object('cohort_id', c.id, 'owner_id', m.id, 'token', m.invite_token);
end $$;

-- ── Reading

-- Cohorts the caller belongs to, as a member and as an intern.
create or replace function public.vi_my_cohorts() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'company', c.company_name, 'program', c.program, 'name', c.name, 'role', m.role) order by c.starts_on desc)
      from public.vi_members m join public.vi_cohorts c on c.id = m.cohort_id
      where m.user_id = auth.uid() and m.status = 'active'), '[]'::jsonb),
    'intern', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'cohort_id', c.id, 'company', c.company_name, 'program', c.program, 'track', c.track, 'status', i.status) order by c.starts_on desc)
      from public.vi_interns i join public.vi_cohorts c on c.id = i.cohort_id
      where i.user_id = auth.uid() and i.status <> 'invited'), '[]'::jsonb)
  );
$$;

-- Everything the console shows for one cohort, for any member. Invite tokens only for owners
-- and admins (they hand out the links). Full workspace snapshots are not included.
create or replace function public.vi_console_state(p_cohort uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.vi_members; c public.vi_cohorts; manage boolean;
begin
  me := public.vi_require(p_cohort, array['owner', 'admin', 'reviewer', 'viewer']);
  manage := me.role in ('owner', 'admin');
  select * into c from public.vi_cohorts where id = p_cohort;
  return jsonb_build_object(
    'cohort', jsonb_build_object('id', c.id, 'company', c.company_name, 'program', c.program, 'track', c.track, 'name', c.name, 'starts_on', c.starts_on, 'days', c.days),
    'viewer', me.id,
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name', m.name, 'email', m.email, 'title', m.title, 'role', m.role, 'status', m.status,
        'added_at', public.vi_ms(m.added_at), 'invite', case when manage then m.invite_token end) order by m.added_at)
      from public.vi_members m where m.cohort_id = p_cohort), '[]'::jsonb),
    'interns', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'name', i.name, 'email', i.email, 'university', i.university, 'major', i.major, 'status', i.status,
        'added_at', public.vi_ms(i.added_at), 'last_active_at', public.vi_ms(i.last_active_at), 'summary', i.summary,
        'has_snapshot', i.state is not null, 'invite', case when manage then i.invite_token end) order by i.added_at)
      from public.vi_interns i where i.cohort_id = p_cohort), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'kind', t.kind, 'day', t.day, 'reviewer', t.reviewer, 'brief', t.brief,
        'acceptance', to_jsonb(t.acceptance), 'assigned', to_jsonb(t.assigned), 'created_at', public.vi_ms(t.created_at), 'spec', t.spec) order by t.day, t.created_at)
      from public.vi_tasks t where t.cohort_id = p_cohort), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(jsonb_build_object('task', d.task_id, 'intern', d.intern_id, 'day', d.day))
      from public.vi_task_done d join public.vi_tasks t on t.id = d.task_id where t.cohort_id = p_cohort), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(x.j order by x.created_at) from (
        select jsonb_build_object('id', g.id, 'thread', coalesce(g.intern_id::text, 'all'), 'from', case when g.from_intern then 'intern' else coalesce(g.from_member::text, 'team') end,
          'text', g.body, 'at', public.vi_ms(g.created_at)) as j, g.created_at
        from public.vi_messages g where g.cohort_id = p_cohort order by g.created_at desc limit 2000) x), '[]'::jsonb),
    'reads', coalesce((select jsonb_object_agg(r.thread, public.vi_ms(r.read_at)) from public.vi_reads r where r.cohort_id = p_cohort and r.user_id = auth.uid()), '{}'::jsonb),
    'notes', coalesce((select jsonb_object_agg(n.intern_id, n.body) from public.vi_notes n join public.vi_interns i on i.id = n.intern_id where i.cohort_id = p_cohort), '{}'::jsonb),
    'reviews', coalesce((select jsonb_object_agg(v.intern_id, jsonb_build_object('ratings', v.ratings, 'recommendation', v.recommendation, 'comments', v.comments, 'by', v.updated_by, 'updatedAt', public.vi_ms(v.updated_at)))
      from public.vi_reviews v join public.vi_interns i on i.id = v.intern_id where i.cohort_id = p_cohort), '{}'::jsonb)
  );
end $$;

-- What an intern sees from their company inside the workspace: tasks meant for them, which of
-- them a reviewer marked done, their conversation and the announcements.
create or replace function public.vi_intern_inbox(p_intern uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.vi_interns; c public.vi_cohorts;
begin
  select * into i from public.vi_interns where id = p_intern and user_id = auth.uid() and auth.uid() is not null;
  if i.id is null then raise exception 'You do not have access to do that.' using errcode = '42501'; end if;
  select * into c from public.vi_cohorts where id = i.cohort_id;
  return jsonb_build_object(
    'cohort', jsonb_build_object('id', c.id, 'company', c.company_name, 'program', c.program, 'name', c.name, 'starts_on', c.starts_on, 'days', c.days),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'kind', t.kind, 'day', t.day, 'brief', t.brief,
        'acceptance', to_jsonb(t.acceptance), 'done_day', d.day, 'spec', t.spec,
        'from', case when t.reviewer = 'mentor' then 'Your virtual mentor' else coalesce((select nullif(m.name, '') from public.vi_members m where m.id::text = t.reviewer), c.company_name) end) order by t.day, t.created_at)
      from public.vi_tasks t left join public.vi_task_done d on d.task_id = t.id and d.intern_id = i.id
      where t.cohort_id = i.cohort_id and (t.assigned is null or i.id = any (t.assigned))), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'announcement', g.intern_id is null, 'from_intern', g.from_intern,
        'from', case when g.from_intern then 'You' else coalesce(nullif(m.name, ''), m.email, c.company_name) end,
        'text', g.body, 'at', public.vi_ms(g.created_at)) order by g.created_at)
      from public.vi_messages g left join public.vi_members m on m.id = g.from_member
      where g.cohort_id = i.cohort_id and (g.intern_id = i.id or g.intern_id is null)), '[]'::jsonb),
    'read_at', (select public.vi_ms(r.read_at) from public.vi_reads r where r.cohort_id = i.cohort_id and r.user_id = auth.uid() and r.thread = i.id::text),
    -- how far the server copy has got, so a browser with less work never overwrites it.
    'synced', jsonb_build_object(
      'day', coalesce((i.summary ->> 'day')::int, 0),
      'done', (select count(*) from jsonb_each(coalesce(i.summary -> 'items', '{}'::jsonb)) e where e.value ? 'doneDay'),
      'at', public.vi_ms(i.summary_at),
      'has_workspace', i.state is not null)
  );
end $$;

-- The intern's own saved workspace, to continue in another browser.
create or replace function public.vi_my_workspace(p_intern uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.vi_interns;
begin
  select * into i from public.vi_interns where id = p_intern and user_id = auth.uid() and auth.uid() is not null;
  if i.id is null then raise exception 'You do not have access to do that.' using errcode = '42501'; end if;
  return jsonb_build_object('state', i.state, 'at', public.vi_ms(i.state_at));
end $$;

-- ── Team

create or replace function public.vi_invite_member(p_cohort uuid, p_email text, p_name text, p_title text, p_role text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.vi_members; m public.vi_members;
begin
  me := public.vi_require(p_cohort, array['owner', 'admin']);
  if p_role not in ('owner', 'admin', 'reviewer', 'viewer') then raise exception 'Choose a role.' using errcode = 'P0001'; end if;
  if p_role in ('owner', 'admin') and me.role <> 'owner' then raise exception 'Only an owner can add an admin or an owner.' using errcode = '42501'; end if;
  if exists (select 1 from public.vi_members where cohort_id = p_cohort and lower(email) = lower(btrim(p_email))) then
    raise exception 'That email is already on the team.' using errcode = 'P0001';
  end if;
  insert into public.vi_members (cohort_id, email, name, title, role, invite_token)
  values (p_cohort, lower(btrim(p_email)), btrim(coalesce(p_name, '')), btrim(coalesce(p_title, '')), p_role, public.vi_new_token())
  returning * into m;
  return jsonb_build_object('id', m.id, 'token', m.invite_token);
end $$;

-- Owners change anyone but themselves; admins change reviewers and viewers only, and cannot
-- make anyone an admin or owner. A cohort always keeps one active owner.
create or replace function public.vi_set_member_role(p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.vi_members; me public.vi_members;
begin
  select * into t from public.vi_members where id = p_member;
  if t.id is null then raise exception 'That teammate is not on this team.' using errcode = 'P0001'; end if;
  me := public.vi_require(t.cohort_id, array['owner', 'admin']);
  if p_role not in ('owner', 'admin', 'reviewer', 'viewer') then raise exception 'Choose a role.' using errcode = 'P0001'; end if;
  if t.id = me.id then raise exception 'You cannot change your own role.' using errcode = 'P0001'; end if;
  if me.role <> 'owner' and (t.role in ('owner', 'admin') or p_role in ('owner', 'admin')) then
    raise exception 'Only an owner can change an admin or an owner.' using errcode = '42501';
  end if;
  if t.role = 'owner' and p_role <> 'owner'
     and (select count(*) from public.vi_members where cohort_id = t.cohort_id and role = 'owner' and status = 'active') <= 1
     and t.status = 'active' then
    raise exception 'A cohort always keeps one owner.' using errcode = 'P0001';
  end if;
  update public.vi_members set role = p_role where id = t.id;
end $$;

create or replace function public.vi_remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.vi_members; me public.vi_members;
begin
  select * into t from public.vi_members where id = p_member;
  if t.id is null then return; end if;
  me := public.vi_require(t.cohort_id, array['owner', 'admin']);
  if t.id = me.id then raise exception 'You cannot remove yourself.' using errcode = 'P0001'; end if;
  if t.role = 'owner' then raise exception 'Make someone else the owner first.' using errcode = 'P0001'; end if;
  if t.role = 'admin' and me.role <> 'owner' then raise exception 'Only an owner can remove an admin.' using errcode = '42501'; end if;
  delete from public.vi_members where id = t.id;
end $$;

create or replace function public.vi_accept_member_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t public.vi_members;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into t from public.vi_members where invite_token = p_token and status = 'invited';
  if t.id is null then raise exception 'This invite link is not valid any more. Ask your team for a new one.' using errcode = 'P0001'; end if;
  if lower(t.email) <> public.vi_caller_email() then
    raise exception 'This invite is for %. Sign in with that email.', t.email using errcode = 'P0001';
  end if;
  if exists (select 1 from public.vi_members where cohort_id = t.cohort_id and user_id = auth.uid()) then
    raise exception 'You are already on this team.' using errcode = 'P0001';
  end if;
  update public.vi_members set user_id = auth.uid(), status = 'active', joined_at = now(), invite_token = null where id = t.id;
  return t.cohort_id;
end $$;

-- ── Interns

create or replace function public.vi_add_intern(p_cohort uuid, p_email text, p_name text, p_university text, p_major text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns;
begin
  perform public.vi_require(p_cohort, array['owner', 'admin']);
  if exists (select 1 from public.vi_interns where cohort_id = p_cohort and lower(email) = lower(btrim(p_email))) then
    raise exception 'That email is already in this cohort.' using errcode = 'P0001';
  end if;
  insert into public.vi_interns (cohort_id, email, name, university, major, invite_token)
  values (p_cohort, lower(btrim(p_email)), btrim(p_name), btrim(coalesce(p_university, '')), btrim(coalesce(p_major, '')), public.vi_new_token())
  returning * into i;
  return jsonb_build_object('id', i.id, 'token', i.invite_token);
end $$;

-- Only an intern who has not started can be removed; started interns keep their record.
create or replace function public.vi_remove_intern(p_intern uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns;
begin
  select * into i from public.vi_interns where id = p_intern;
  if i.id is null then return; end if;
  perform public.vi_require(i.cohort_id, array['owner', 'admin']);
  if i.status <> 'invited' then raise exception 'This intern has started. Their record stays with the cohort.' using errcode = 'P0001'; end if;
  delete from public.vi_interns where id = i.id;
end $$;

create or replace function public.vi_accept_intern_invite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns; c public.vi_cohorts;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into i from public.vi_interns where invite_token = p_token and status = 'invited';
  if i.id is null then raise exception 'This invite link is not valid any more. Ask the company for a new one.' using errcode = 'P0001'; end if;
  if lower(i.email) <> public.vi_caller_email() then
    raise exception 'This invite is for %. Sign in with that email.', i.email using errcode = 'P0001';
  end if;
  if exists (select 1 from public.vi_interns where cohort_id = i.cohort_id and user_id = auth.uid()) then
    raise exception 'You are already in this cohort.' using errcode = 'P0001';
  end if;
  update public.vi_interns set user_id = auth.uid(), status = 'active', joined_at = now(), last_active_at = now(), invite_token = null where id = i.id;
  select * into c from public.vi_cohorts where id = i.cohort_id;
  return jsonb_build_object('intern_id', i.id, 'cohort_id', c.id, 'track', c.track, 'company', c.company_name);
end $$;

-- The workspace sends the intern's work. Only the intern themself, only while started. The
-- summary is computed in the browser; like everything in the workspace today, it is the
-- intern's own report of their work (a server check of the code is a later step).
create or replace function public.vi_sync_progress(p_intern uuid, p_summary jsonb, p_state jsonb default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns;
begin
  select * into i from public.vi_interns where id = p_intern and user_id = auth.uid() and auth.uid() is not null;
  if i.id is null then raise exception 'You do not have access to do that.' using errcode = '42501'; end if;
  if i.status = 'invited' then raise exception 'Accept the invite first.' using errcode = 'P0001'; end if;
  if p_summary is null or jsonb_typeof(p_summary) <> 'object' then raise exception 'Nothing to save.' using errcode = 'P0001'; end if;
  if pg_column_size(p_summary) > 262144 then raise exception 'The summary is too large.' using errcode = 'P0001'; end if;
  if p_state is not null and (jsonb_typeof(p_state) <> 'object' or pg_column_size(p_state) > 4194304) then
    raise exception 'The workspace snapshot is too large.' using errcode = 'P0001';
  end if;
  update public.vi_interns set
    summary = p_summary, summary_at = now(), last_active_at = now(),
    state = coalesce(p_state, state), state_at = case when p_state is null then state_at else now() end,
    status = case when p_summary ->> 'status' = 'finished' then 'finished' else status end
  where id = i.id;
end $$;

-- ── Tasks

create or replace function public.vi_add_task(
  p_cohort uuid, p_title text, p_kind text, p_day int, p_reviewer text, p_brief text, p_acceptance text[], p_assigned uuid[], p_spec jsonb default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.vi_members; t_id uuid; c public.vi_cohorts;
begin
  me := public.vi_require(p_cohort, array['owner', 'admin']);
  select * into c from public.vi_cohorts where id = p_cohort;
  -- a task may be due one day after the last day: that adds the day to the cohort.
  if p_day < 1 or p_day > least(c.days + 1, 30) then raise exception 'Pick a day inside the internship, or the next one.' using errcode = 'P0001'; end if;
  if p_day > c.days then update public.vi_cohorts set days = p_day where id = p_cohort; end if;
  if p_reviewer <> 'mentor' and not exists (select 1 from public.vi_members where cohort_id = p_cohort and id::text = p_reviewer) then
    raise exception 'Pick a reviewer from your team.' using errcode = 'P0001';
  end if;
  if p_assigned is not null and exists (select 1 from unnest(p_assigned) a where not exists (select 1 from public.vi_interns where id = a and cohort_id = p_cohort)) then
    raise exception 'Assign the task to interns in this cohort.' using errcode = 'P0001';
  end if;
  insert into public.vi_tasks (cohort_id, title, kind, day, reviewer, brief, acceptance, assigned, created_by, spec)
  values (p_cohort, btrim(p_title), p_kind, p_day, p_reviewer, coalesce(p_brief, ''), coalesce(p_acceptance, '{}'),
          case when p_assigned is null or cardinality(p_assigned) = 0 then null else p_assigned end, me.id, p_spec)
  returning id into t_id;
  return t_id;
end $$;

create or replace function public.vi_log_task_draft(p_cohort uuid, p_task uuid, p_log jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.vi_members;
begin
  me := public.vi_require(p_cohort, array['owner', 'admin']);
  if p_task is not null and not exists (select 1 from public.vi_tasks where id = p_task and cohort_id = p_cohort) then
    raise exception 'That task is not in this cohort.' using errcode = 'P0001';
  end if;
  insert into public.vi_task_drafts (cohort_id, task_id, log, created_by) values (p_cohort, p_task, p_log, me.id);
end $$;

create or replace function public.vi_remove_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.vi_tasks;
begin
  select * into t from public.vi_tasks where id = p_task;
  if t.id is null then return; end if;
  perform public.vi_require(t.cohort_id, array['owner', 'admin']);
  delete from public.vi_tasks where id = t.id;
end $$;

-- p_day null takes the mark back.
create or replace function public.vi_mark_task_done(p_task uuid, p_intern uuid, p_day int) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.vi_tasks; me public.vi_members; c public.vi_cohorts;
begin
  select * into t from public.vi_tasks where id = p_task;
  if t.id is null then raise exception 'That task is gone.' using errcode = 'P0001'; end if;
  me := public.vi_require(t.cohort_id, array['owner', 'admin', 'reviewer']);
  if not exists (select 1 from public.vi_interns where id = p_intern and cohort_id = t.cohort_id and (t.assigned is null or id = any (t.assigned))) then
    raise exception 'That intern does not have this task.' using errcode = 'P0001';
  end if;
  if p_day is null then delete from public.vi_task_done where task_id = t.id and intern_id = p_intern; return; end if;
  select * into c from public.vi_cohorts where id = t.cohort_id;
  if p_day < 1 or p_day > c.days then raise exception 'Pick a day inside the internship.' using errcode = 'P0001'; end if;
  insert into public.vi_task_done (task_id, intern_id, day, marked_by) values (t.id, p_intern, p_day, me.id)
  on conflict (task_id, intern_id) do update set day = excluded.day, marked_by = excluded.marked_by, marked_at = now();
end $$;

-- ── Messages

-- A member (not a viewer) writes to one intern (p_intern) or to everyone (null). An intern
-- writes only in their own conversation.
create or replace function public.vi_send_message(p_cohort uuid, p_intern uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.vi_members; i public.vi_interns; g public.vi_messages;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then raise exception 'Write a message first.' using errcode = 'P0001'; end if;
  select * into i from public.vi_interns where id = p_intern and cohort_id = p_cohort;
  if i.id is not null and i.user_id = auth.uid() then
    if i.status = 'invited' then raise exception 'Accept the invite first.' using errcode = 'P0001'; end if;
    -- a little brake on an intern's messages: 30 in 10 minutes.
    if (select count(*) from public.vi_messages where intern_id = i.id and from_intern and created_at > now() - interval '10 minutes') >= 30 then
      raise exception 'You are sending a lot of messages. Wait a few minutes.' using errcode = 'P0001';
    end if;
    insert into public.vi_messages (cohort_id, intern_id, from_intern, body) values (p_cohort, i.id, true, btrim(p_body)) returning * into g;
  else
    me := public.vi_require(p_cohort, array['owner', 'admin', 'reviewer']);
    if p_intern is not null and i.id is null then raise exception 'That intern is not in this cohort.' using errcode = 'P0001'; end if;
    insert into public.vi_messages (cohort_id, intern_id, from_member, body) values (p_cohort, p_intern, me.id, btrim(p_body)) returning * into g;
  end if;
  insert into public.vi_reads (cohort_id, user_id, thread, read_at) values (p_cohort, auth.uid(), coalesce(p_intern::text, 'all'), now())
  on conflict (cohort_id, user_id, thread) do update set read_at = now();
  return jsonb_build_object('id', g.id, 'at', public.vi_ms(g.created_at));
end $$;

create or replace function public.vi_mark_read(p_cohort uuid, p_thread text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not exists (select 1 from public.vi_members where cohort_id = p_cohort and user_id = auth.uid() and status = 'active')
     and not exists (select 1 from public.vi_interns where cohort_id = p_cohort and user_id = auth.uid() and id::text = p_thread) then
    raise exception 'You do not have access to do that.' using errcode = '42501';
  end if;
  insert into public.vi_reads (cohort_id, user_id, thread, read_at) values (p_cohort, auth.uid(), p_thread, now())
  on conflict (cohort_id, user_id, thread) do update set read_at = now();
end $$;

-- ── Notes and reviews (team only)

create or replace function public.vi_save_note(p_intern uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns; me public.vi_members;
begin
  select * into i from public.vi_interns where id = p_intern;
  if i.id is null then raise exception 'That intern is not in this cohort.' using errcode = 'P0001'; end if;
  me := public.vi_require(i.cohort_id, array['owner', 'admin', 'reviewer']);
  insert into public.vi_notes (intern_id, body, updated_by) values (i.id, coalesce(p_body, ''), me.id)
  on conflict (intern_id) do update set body = excluded.body, updated_by = excluded.updated_by, updated_at = now();
end $$;

create or replace function public.vi_save_review(p_intern uuid, p_ratings jsonb, p_recommendation text, p_comments text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.vi_interns; me public.vi_members;
begin
  select * into i from public.vi_interns where id = p_intern;
  if i.id is null then raise exception 'That intern is not in this cohort.' using errcode = 'P0001'; end if;
  me := public.vi_require(i.cohort_id, array['owner', 'admin', 'reviewer']);
  if jsonb_typeof(coalesce(p_ratings, '{}'::jsonb)) <> 'object' or exists (
       select 1 from jsonb_each_text(coalesce(p_ratings, '{}'::jsonb)) r
       where r.key not in ('framing', 'evidence', 'ai', 'quality', 'communication', 'feedback', 'ownership')
          or r.value not in ('', 'not_seen', 'developing', 'solid', 'strong')) then
    raise exception 'Those ratings are not valid.' using errcode = 'P0001';
  end if;
  insert into public.vi_reviews (intern_id, ratings, recommendation, comments, updated_by)
  values (i.id, coalesce(p_ratings, '{}'::jsonb), coalesce(p_recommendation, ''), coalesce(p_comments, ''), me.id)
  on conflict (intern_id) do update set ratings = excluded.ratings, recommendation = excluded.recommendation,
    comments = excluded.comments, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- ── API access: signed in users may call these; each one checks the caller itself.

do $$
declare f text;
begin
  foreach f in array array[
    'vi_create_cohort(text, text, text, date, text, text)',
    'vi_my_cohorts()',
    'vi_console_state(uuid)',
    'vi_intern_inbox(uuid)',
    'vi_my_workspace(uuid)',
    'vi_invite_member(uuid, text, text, text, text)',
    'vi_set_member_role(uuid, text)',
    'vi_remove_member(uuid)',
    'vi_accept_member_invite(text)',
    'vi_add_intern(uuid, text, text, text, text)',
    'vi_remove_intern(uuid)',
    'vi_accept_intern_invite(text)',
    'vi_sync_progress(uuid, jsonb, jsonb)',
    'vi_add_task(uuid, text, text, int, text, text, text[], uuid[], jsonb)',
    'vi_log_task_draft(uuid, uuid, jsonb)',
    'vi_remove_task(uuid)',
    'vi_mark_task_done(uuid, uuid, int)',
    'vi_send_message(uuid, uuid, text)',
    'vi_mark_read(uuid, text)',
    'vi_save_note(uuid, text)',
    'vi_save_review(uuid, jsonb, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
