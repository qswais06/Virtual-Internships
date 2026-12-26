-- The one thing the console migration (0120) expects to exist already: who is platform staff.
-- Staff can start a cohort; everyone else is checked per cohort inside 0120.

create table public.app_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('verifier', 'admin'))
);
alter table public.app_staff enable row level security;
create policy "app_staff self read" on public.app_staff for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.app_staff from anon, authenticated;
grant select on public.app_staff to authenticated;
grant all on public.app_staff to service_role;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_staff where user_id = auth.uid());
$$;
