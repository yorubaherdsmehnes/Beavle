create table if not exists public.plan_layouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  state jsonb not null,
  layout_json text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plan_layouts_user_idx on public.plan_layouts (user_id, updated_at desc);
alter table public.plan_layouts enable row level security;
create policy "own layouts: select" on public.plan_layouts for select using (auth.uid() = user_id);
create policy "own layouts: insert" on public.plan_layouts for insert with check (auth.uid() = user_id);
create policy "own layouts: update" on public.plan_layouts for update using (auth.uid() = user_id);
create policy "own layouts: delete" on public.plan_layouts for delete using (auth.uid() = user_id);
