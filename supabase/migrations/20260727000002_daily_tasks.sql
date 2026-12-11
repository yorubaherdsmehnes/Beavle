-- Item 19: Daily tasks persistence.
--
-- One row per user per server-day. `task_date` IS the "last generated
-- date" the manifest asks for, generation logic just checks whether a
-- row already exists for today's server date rather than tracking a
-- separate field, and the unique constraint below is what makes
-- lazy-generate-on-first-request-of-the-day safe under a race (two
-- concurrent requests both trying to generate for the same user+day).
--
-- Deliberately no catch-up rows are ever written for missed days —
-- generation only ever targets "today", so a user who skips several
-- days simply gets one fresh row next time they open the app, never a
-- backlog of rows for days they weren't present.

create table if not exists daily_tasks (
  id                   bigint generated always as identity primary key,
  user_id              uuid not null references auth.users (id) on delete cascade,
  task_date            date not null,              -- server-anchored day boundary
  task_ids             text[] not null,             -- 2-3 task ids assigned this day
  completed_task_ids   text[] not null default '{}',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint daily_tasks_one_row_per_user_per_day unique (user_id, task_date),
  constraint daily_tasks_task_ids_count check (
    array_length(task_ids, 1) between 2 and 3
  )
);

-- Primary read pattern: "does today's row exist for this user", and a
-- secondary rotation-lookback pattern: "what did this user get on their
-- last few active days" (see pickTasksForDay in dailyTasks.ts).
create index if not exists daily_tasks_user_id_task_date_idx
  on daily_tasks (user_id, task_date desc);

create or replace function daily_tasks_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists daily_tasks_updated_at on daily_tasks;
create trigger daily_tasks_updated_at
  before update on daily_tasks
  for each row execute function daily_tasks_set_updated_at();

alter table daily_tasks enable row level security;

create policy "Users can read own daily tasks"
  on daily_tasks for select
  using (auth.uid() = user_id);

create policy "Users can insert own daily tasks"
  on daily_tasks for insert
  with check (auth.uid() = user_id);

create policy "Users can update own daily tasks"
  on daily_tasks for update
  using (auth.uid() = user_id);

-- Server-anchored "today", used by dailyTasks.ts instead of the client's
-- local Date so a player can't game generation/reset by changing their
-- device clock or timezone. Returns the DB server's current date in UTC.
create or replace function daily_tasks_server_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'utc')::date;
$$;

grant execute on function daily_tasks_server_today() to authenticated;

comment on table daily_tasks is
  'Item 19: 2-3 generated tasks per user per server-day, plus their
   completion state. task_date doubles as the "last generated date" —
   generation is lazy, on first request of a new server day, and never
   backfills missed days.';