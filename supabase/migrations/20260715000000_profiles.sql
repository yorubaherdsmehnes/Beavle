-- Profiles: personal info for the account page (full name, company,
-- phone, avatar). auth.users only carries email + provider metadata, so
-- this table holds everything else. One row per user, keyed 1:1 to
-- auth.users.id.

create table if not exists profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  company     text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table profiles enable row level security;

-- Users can only ever see/change their own row.
create policy "Users can read own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- No delete policy for the authenticated role, on purpose, account
-- deletion goes through /api/account/delete, which uses the service-role
-- key (bypasses RLS) only after verifying the request server-side.
