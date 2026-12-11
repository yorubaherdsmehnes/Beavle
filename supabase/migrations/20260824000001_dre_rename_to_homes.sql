-- District Recommendation Engine (DRE) renamed to HOMES (Housing
-- Opportunities and Market Evaluation Systems) across the app. Renames the
-- two DB objects that carried the old name, rather than editing the
-- already-applied migrations that created them
-- (20260821000000_dre_shares.sql, 20260821000001_engine_report_exports_add_dre_kind.sql)
-- -- those stay as accurate history of what actually ran.

alter table public.dre_shares rename to homes_shares;

alter table public.homes_shares
  rename constraint dre_shares_district_name_not_blank
  to homes_shares_district_name_not_blank;

alter index dre_shares_user_created_idx
  rename to homes_shares_user_created_idx;

drop policy if exists "Users can view their own DRE shares" on public.homes_shares;
drop policy if exists "Users can insert their own DRE shares" on public.homes_shares;

create policy "Users can view their own HOMES shares"
  on public.homes_shares
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own HOMES shares"
  on public.homes_shares
  for insert
  with check (auth.uid() = user_id);

-- engine_report_exports.kind: existing rows logged as 'dre' keep meaning
-- "the HOMES engine produced this export" -- relabel them so the column
-- reads consistently with the new name, then swap the check constraint
-- over to only accept 'homes' going forward.
update public.engine_report_exports set kind = 'homes' where kind = 'dre';

alter table public.engine_report_exports
  drop constraint if exists engine_report_exports_kind_check;

alter table public.engine_report_exports
  add constraint engine_report_exports_kind_check
  check (kind in ('viability', 'risk', 'compliance', 'funding', 'combined', 'homes'));
