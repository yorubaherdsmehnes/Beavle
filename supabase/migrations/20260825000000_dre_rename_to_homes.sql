-- District Recommendation Engine (DRE) renamed to HOMES (Housing
-- Opportunities and Market Evaluation Systems) across the app. Renames the
-- two DB objects that carried the old name, rather than editing the
-- already-applied migrations that created them
-- (20260821000000_dre_shares.sql, 20260821000001_engine_report_exports_add_dre_kind.sql)
-- -- those stay as accurate history of what actually ran.

-- CONSOLIDATION FIX: 20260824000001_dre_rename_to_homes.sql already performs this rename, so on an
-- empty database this file runs second. Guard each rename so it is a no-op when already done.
do $$
begin
  if to_regclass('public.dre_shares') is not null then
    alter table public.dre_shares rename to homes_shares;
  end if;
  if exists (select 1 from pg_constraint where conname = 'dre_shares_district_name_not_blank'
             and conrelid = 'public.homes_shares'::regclass) then
    alter table public.homes_shares
      rename constraint dre_shares_district_name_not_blank to homes_shares_district_name_not_blank;
  end if;
  if to_regclass('public.dre_shares_user_created_idx') is not null then
    alter index public.dre_shares_user_created_idx rename to homes_shares_user_created_idx;
  end if;
end $$;

drop policy if exists "Users can view their own DRE shares" on public.homes_shares;
drop policy if exists "Users can insert their own DRE shares" on public.homes_shares;

drop policy if exists "Users can view their own HOMES shares" on public.homes_shares;
create policy "Users can view their own HOMES shares"
  on public.homes_shares
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own HOMES shares" on public.homes_shares;
create policy "Users can insert their own HOMES shares"
  on public.homes_shares
  for insert
  with check (auth.uid() = user_id);

-- engine_report_exports.kind: this needs a three-step swap, not a
-- one-shot constraint replacement, because the table still has existing
-- rows with kind = 'dre' at this point in the script:
--
--   1. Widen the constraint to accept BOTH 'dre' and 'homes' -- doing
--      this first means neither the old rows (still 'dre') nor the
--      about-to-be-updated rows (becoming 'homes') can violate it.
--   2. Relabel every 'dre' row to 'homes'.
--   3. Tighten the constraint to drop 'dre', leaving only the final,
--      intended value list.
--
-- Reordering steps 1 and 3 around step 2 either way (see the previous two
-- failed attempts) always leaves one of the two kind values briefly
-- illegal while rows using it still exist in the table -- this widen ->
-- migrate -> tighten shape is the only ordering where every intermediate
-- state is valid.

-- Step 1: widen (both values legal).
alter table public.engine_report_exports
  drop constraint if exists engine_report_exports_kind_check;

alter table public.engine_report_exports
  add constraint engine_report_exports_kind_check
  check (kind in ('viability', 'risk', 'compliance', 'funding', 'combined', 'dre', 'homes'));

-- Step 2: migrate the data now that both values are legal.
update public.engine_report_exports set kind = 'homes' where kind = 'dre';

-- Step 3: tighten to the final, intended value list ('dre' dropped).
alter table public.engine_report_exports
  drop constraint if exists engine_report_exports_kind_check;

alter table public.engine_report_exports
  add constraint engine_report_exports_kind_check
  check (kind in ('viability', 'risk', 'compliance', 'funding', 'combined', 'homes'));