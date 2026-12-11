# Phase 2: Database
Updated 2026-12-11. Supersedes the earlier version of this report, which recorded every milestone as NOT RUN because the legacy migrations and a Postgres server were not available. Both are available now and the checks were run.

## Milestones
| ID | Milestone | Status | Evidence |
|---|---|---|---|
| M2.1 | Consolidate legacy migrations | DONE | 118 legacy files cleaned to 114 (3 renamed, 1 duplicate backfill dropped, 1 duplicate `dev_stat_bumps` dropped, 2 manual `comp_grant` scripts moved to `supabase/scripts/`). 4 empty-database patches applied, each tagged `-- CONSOLIDATION FIX`. `node scripts/db/verify-phase2.mjs --mode local`: all 119 files (114 legacy + 5 new) applied to an empty PostgreSQL 16 with 0 failures. Supabase's `auth`/`storage` are stubbed (`supabase/local/00_supabase_stub.sql`). |
| M2.2 | profiles, suites, modules, suite_modules, subscriptions | DONE | `20261101000000_beavle_catalog_and_subscriptions.sql`, `20261101000001_missing_tables.sql` applied; re-applied a second time with 0 failures |
| M2.3 | Entitlements function and view | DONE | `supabase/tests/access_matrix.sql`: 11 PASS, 0 FAIL (no plan, each suite, two suites unioned, expired, canceled, future-dated, past_due fails closed, cross-user read blocked) |
| M2.4 | Row-level security | DONE | `supabase/tests/rls_proof.sql`: 16 PASS, 0 FAIL |
| M2.5 | Seed from packages/config | DONE | `npm run db:seed:check` up to date; `seed.test.ts` 3 tests pass |
| M2.6 | Module-prefixed tables | PARTIAL | `npm run db:lint:ownership` passes. Several legacy table groups are still `NEEDS-DECISION` in `docs/DB_NAMING.md` |
| M2.7 | Apply and rollback docs | PARTIAL | Rollback up -> down -> up ran for all 5 new migrations with 0 failures. The `supabase db push` commands in `docs/DB_OPERATIONS.md` were not run against a real Supabase project |

## What I verified by running it
- `verify-phase2.mjs --mode local` against PostgreSQL 16: exit 0. It covers apply from empty, re-apply of the new files, rollback up/down/up, both SQL test files, the seed drift check, the seed unit test and the ownership lint.
- `npm run typecheck` (17 of 17), `npm run lint`, `npm test`, `npm run build` (10 of 10) and `npm audit` (0 vulnerabilities) on the merged project.

## Problems found by running it (not visible in the earlier NOT RUN report)
1. **Four legacy migrations failed on an empty database**, exactly as `CONSOLIDATION_MANIFEST.md` predicted: `marketer_timeseries`, `dre_rename_to_homes` (the rename exists twice, in `20260824000001` and `20260825000000`), `fx_rates`, `export_usage_gate_server_limit`. Patched.
2. **`export_usage_gate_server_limit` dropped the function it had just created** (the `drop function` came after the `create`). Moved before the create.
3. **One RLS test assertion was wrong.** It expected an error when user A updates user B's `onboarding_intake`, but under RLS that update affects 0 rows and raises nothing. The policy itself was correct. The test now asserts 0 rows affected and checks user B's row is unchanged.
4. **Two config catalogs existed** (Phase 1 `index.ts` and Phase 2 `catalog.ts`). Merging the Phase 2 zip would have silently deleted `PLANS`, `APPS`, host helpers and VAT helpers. `catalog.ts` is now derived from `definitions.ts`, so there is one source of truth, and the generated seed SQL is byte-identical to the committed one.
5. **The idempotency check failed 37 times on legacy files.** They are run-once migrations (unguarded `create policy`), and migration tools never re-run them. The check now applies to the new Beavle files (>= 20261101) only.
6. **Security advisories.** Next.js 16.2.10 and Vitest 3.2.7 had known advisories. Bumped to Next 16.5.1 and Vitest 5.1.2 (with esbuild ^0.28); the audit is clean and everything above was re-run after the bump.

## What I did NOT verify (and why)
- Anything against a real Supabase project. The stub imitates only the parts of `auth`/`storage` these migrations touch. Differences (extensions, `auth.jwt()` claims, Supabase-managed roles) can still surface on the first real `db push`.
- `--mode docker` of the verify script (no Docker here).
- Seeding or migrating real data: `docs/DB_BRIDGE.md` describes mapping old `entitlements` rows to `subscriptions`, but no backfill was written or run.

## Decisions you may want to change
- `profiles.email` is not stored; `auth.users.email` stays the only source.
- `usage_events` is writable only by `service_role`.
- Columns on `contact_requests`, `onboarding_intake` and `usage_events` were inferred from code in the source apps, not from an existing schema.
- A `past_due` subscription gets no access (as do expired, canceled and future-dated ones). If you want a grace period for `past_due`, change `user_active_access`.

## Open questions (most important first)
1. `docs/DB_NAMING.md`: confirm owners for `plan_layouts`/`plan_reach` (idraw), `homes_shares`/`dre_shares` (loc8d), multi-engine `engine_*`/`export_usage` (shared) and `game_*`/`career_*` (waves).
2. `docs/DB_BRIDGE.md`: how legacy `entitlements` plans (`begin`, `homes_pro`, `pro`, `waves_basic`, `waves_team`, `waves_enterprise`, `enterprise`) map to `eazybuild`, `diaspora`, `developers`.
3. Grace period for `past_due`?

## Things only you can do
- Create the Supabase projects (dev, staging, production), then run `supabase link`, `supabase db push` and re-run `supabase/tests/*.sql` against each. Back up first.
- Run `node scripts/db/verify-phase2.mjs --mode docker` if you have Docker.

## Risks / known gaps
- First contact with real Supabase is untested (see above).
- The legacy migration history is long (114 files). A squashed baseline would be faster to apply, but would lose history; not done.
