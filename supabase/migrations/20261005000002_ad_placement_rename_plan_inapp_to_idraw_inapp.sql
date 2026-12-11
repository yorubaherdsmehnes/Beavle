-- Renames the plan_inapp ad placement to idraw_inapp (the in-app banner on the iDRAW editor:
-- desktop editor and phone flow, see IDrawRoute.tsx).
--
-- Why: the app code now uses 'idraw_inapp', but the ad_placement enum only had 'plan_inapp'.
-- Any query filtering on a value missing from the enum fails with Postgres 22P02
-- "invalid input value for enum ad_placement", which surfaced in the admin ads page as
-- "Could not verify slot capacity" and would stop the banner from ever rendering.
--
-- Safe to run on any database state:
--   * plan_inapp exists, idraw_inapp does not -> rename (existing rows keep their placement)
--   * neither exists                          -> add idraw_inapp
--   * idraw_inapp already exists              -> nothing to do
--
-- Nothing in this file uses the new value (ALTER TYPE ... ADD VALUE cannot be used in the same
-- transaction as a statement that references it), so do not append anything below.

do $$
begin
  if exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'ad_placement' and e.enumlabel = 'idraw_inapp'
  ) then
    null;
  elsif exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'ad_placement' and e.enumlabel = 'plan_inapp'
  ) then
    alter type ad_placement rename value 'plan_inapp' to 'idraw_inapp';
  else
    alter type ad_placement add value 'idraw_inapp';
  end if;
end
$$;
