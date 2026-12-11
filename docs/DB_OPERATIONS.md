# Beavle Database Operations Runbook

## Environments
* **Local (`supabase/local` + Postgres 16):** Ephemeral verification using `supabase/local/00_supabase_stub.sql` and `supabase/migrations/*.sql` (via Docker or local Postgres `psql`).
* **Dev / Staging / Production (Supabase):** Managed Postgres instances linked via Supabase CLI.

## Supabase CLI Workflow (Dev, Staging, Production)
1. **Link project:**
   `npx supabase link --project-ref <PROJECT_REF>`
2. **Inspect migration state:**
   `npx supabase migration list`
3. **Inspect schema drift before pushing:**
   `npx supabase db diff`
4. **Take a pre-production backup first:**
   * Create a manual database backup/snapshot in the Supabase Dashboard (Database -> Backups) and/or capture a `pg_dump` backup using your database connection string before running production pushes.
5. **Apply forward-only migrations:**
   `npx supabase db push`
6. **Verify afterwards:**
   * Run `npx supabase migration list` to confirm all migrations are applied.
   * Run `npm run db:seed:check` and `npm run test` to confirm catalog seed alignment and tests.
   * Query `public.suites`, `public.modules`, `public.suite_modules`, `public.subscriptions`, and `public.user_active_access(...)` in SQL.

## Rollback Policy
* Migrations in `supabase/migrations/` are **forward-only** and must never be edited after being applied.
* Legacy pre-Phase-2 EazyBuild migrations do **not** have automated down scripts; rolling back legacy schema changes requires restoring from a backup/snapshot.
* For **new Phase 2 migrations**, non-auto-applied rollback scripts live in `supabase/rollback/*.down.sql` and must be executed deliberately (never auto-applied).
