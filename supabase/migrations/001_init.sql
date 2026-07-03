-- Form habit tracker — initial schema.
-- Paste into the Supabase SQL editor (or run via supabase db push).

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users default auth.uid(),
  name text not null,
  category text not null,
  priority text not null check (priority in ('high', 'medium', 'low')),
  freq_per text not null check (freq_per in ('day', 'week')),
  freq_target int not null check (freq_target between 1 and 7),
  -- local calendar date at creation (computed on-device, not UTC)
  created_local_date date not null,
  -- soft delete
  archived_at timestamptz,
  sort_order int,
  created_at timestamptz default now()
);

create table public.completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  habit_id uuid not null references public.habits on delete cascade,
  -- THE day key, computed on-device from local time
  local_date date not null,
  -- IANA tz at time of logging, e.g. 'America/New_York' (audit only;
  -- all streak/heatmap math operates on local_date)
  tz text not null,
  count int not null default 0,
  note text,
  updated_at timestamptz default now(),
  -- conflict policy: last-write-wins per (habit_id, local_date) via upsert
  unique (habit_id, local_date)
);

create table public.pause_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  -- NULL = global pause (trip mode)
  habit_id uuid references public.habits on delete cascade,
  start_local_date date not null,
  -- NULL = still paused
  end_local_date date
);

create index habits_user_idx on public.habits (user_id);
create index completions_user_date_idx on public.completions (user_id, local_date);
create index completions_habit_idx on public.completions (habit_id);
create index pause_periods_user_idx on public.pause_periods (user_id);

alter table public.habits enable row level security;
alter table public.completions enable row level security;
alter table public.pause_periods enable row level security;

create policy "own habits" on public.habits
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own completions" on public.completions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own pause periods" on public.pause_periods
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
