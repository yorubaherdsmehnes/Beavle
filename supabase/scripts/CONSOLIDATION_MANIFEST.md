# Legacy Migration Consolidation Plan & Status (M2.1)

* **Workspace Input Status:** `FOUND` — the legacy migrations came from `app_eazybuild.zip` (`supabase/migrations/`, 118 files) and were merged into `supabase/migrations/` (119 files with the 5 new Beavle ones, hence 114 legacy + 5).
* **Execution Status:** `DONE` on PostgreSQL 16 with `supabase/local/00_supabase_stub.sql` standing in for Supabase's `auth`/`storage` schemas: `node scripts/db/verify-phase2.mjs --mode local` applied all 119 files to an empty database with 0 failures. NOT yet run against a real Supabase project.

## Required Consolidation Rules (To Apply Against Real `_source/app_eazybuild/supabase/migrations/`)
1. **Filename cleanup (keep 14-digit timestamp prefix):**
   * Fix `20260722000001_custom_access_token_hook_add_tier.sql.sql` -> single `.sql` extension.
   * Strip `" (1)"` / trailing spaces: `20260901000011_ad_inquiries (1).sql`, `20260727000004_game_careers_ncid_overrides .sql`.
   * Drop duplicate `20260804000001_career_best backfill.sql` (identical to `20260804000000_career_best_backfill.sql`).
2. **Duplicate `20261011000004_dev_stat_bumps`:**
   * Keep the `(1)` variant (does not redefine `public_stats()`); drop the plain one so `20261012000000_public_stats_single_definition.sql` remains the single definition.
3. **Manual scripts outside `supabase/migrations/`:**
   * Move `comp_grant_by_email.sql` and `comp_grant_by_email (1).sql` to `supabase/scripts/`, not `supabase/migrations/`.
4. **Four empty-DB failure patches (tag each with `-- CONSOLIDATION FIX`):**
   * `20260724000007_marketer_timeseries.sql`: prepend `drop function if exists get_my_marketer_timeseries();` before `create or replace function`.
   * `20260825000000_dre_rename_to_homes.sql`: guard table/constraint/index renames with `to_regclass` / `pg_constraint` checks and add `drop policy if exists` before creating HOMES policies.
   * `20260827000002_fx_rates.sql`: add `drop policy if exists "fx_rates_select_all" on fx_rates;` before creating the policy.
   * `20260915000001_export_usage_gate_server_limit.sql`: move `drop function if exists get_export_usage(text);` BEFORE `create or replace function get_export_usage(text)` and remove the trailing drop.
