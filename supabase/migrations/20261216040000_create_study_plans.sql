-- Explicit-consent Nepsis study programme storage.
-- University credentials are never accepted by this table or client payload.
create table if not exists public.study_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_plans_data_size check (pg_column_size(data) <= 262144)
);
alter table public.study_plans enable row level security;
revoke all on public.study_plans from anon;
grant select, insert, update, delete on public.study_plans to authenticated;
drop policy if exists "Users can read their own study plan" on public.study_plans;
create policy "Users can read their own study plan" on public.study_plans
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can create their own study plan" on public.study_plans;
create policy "Users can create their own study plan" on public.study_plans
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own study plan" on public.study_plans;
create policy "Users can update their own study plan" on public.study_plans
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete their own study plan" on public.study_plans;
create policy "Users can delete their own study plan" on public.study_plans
  for delete to authenticated using ((select auth.uid()) = user_id);
