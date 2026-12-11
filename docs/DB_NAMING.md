# Beavle Database Naming & Table Ownership

## Naming Rule
* **Module-prefixed tables:** New module-owned tables must use one of the six module prefixes:
  * `idraw_*`
  * `estimos_*`
  * `loc8d_*`
  * `waves_*`
  * `siteos_*`
  * `orbitos_*`
* **Shared tables (unprefixed):** Only shared platform tables are unprefixed:
  * `profiles`, `suites`, `modules`, `suite_modules`, `subscriptions`
* **Existing unprefixed tables:** Existing tables from the pre-consolidation EazyBuild schema remain unprefixed in Phase 2 (no table renames in Phase 2) and are allowlisted in `scripts/db/check-table-ownership.mjs`.

## Existing Public Table Ownership Map (`CONFIRMED` vs `NEEDS-DECISION`)
| Public Table | Owner | Status | Code / Migration Evidence |
| --- | --- | --- | --- |
| `profiles` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260715000000_profiles.sql`, `20260719000000_profiles_add_role.sql`, `.from("profiles")`); `SEED_homes-waves-app.md` (`.from("profiles")`). |
| `suites` | `shared` | `CONFIRMED` | Phase 2 catalog table (`20261101000000_beavle_catalog_and_subscriptions.sql`). |
| `modules` | `shared` | `CONFIRMED` | Phase 2 catalog table (`20261101000000_beavle_catalog_and_subscriptions.sql`). |
| `suite_modules` | `shared` | `CONFIRMED` | Phase 2 catalog join table (`20261101000000_beavle_catalog_and_subscriptions.sql`). |
| `subscriptions` | `shared` | `CONFIRMED` | Phase 2 subscription table (`20261101000000_beavle_catalog_and_subscriptions.sql`). |
| `contact_requests` | `shared` | `CONFIRMED` | `SEED_homes-waves-app.md` (`src/app/api/contact/route.ts`, `src/shared/ContactModal.tsx`, `src/shared/PaymentUnavailableModal.tsx`); `SEED_eazybuild.md` (`20260930000000_contact_requests_email.sql`). |
| `onboarding_intake` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` and `SEED_homes-waves-app.md` (`src/hooks/useUserHooks.ts` `.from("onboarding_intake").upsert(...)`). |
| `usage_events` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` and `SEED_homes-waves-app.md` (`src/lib/rate-limit.ts`, `src/app/api/payment-attempt/route.ts`, `src/lib/paymentAttempt.ts`). |
| `entitlements` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260713000000_entitlements.sql`, `.from("entitlements")`); `SEED_homes-waves-app.md` (`.from("entitlements")`). |
| `rate_limit_hits` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260718000000_rate_limit_hits.sql`, `.from("rate_limit_hits")`); `SEED_homes-waves-app.md` (`.from("rate_limit_hits")`). |
| `feedback` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260723000001_feedback.sql`, `.from("feedback")`); `SEED_homes-waves-app.md` (`.from("feedback")`). |
| `app_ratings` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260903000002_app_ratings.sql`, `.from("app_ratings")`); `SEED_homes-waves-app.md` (`.from("app_ratings")`). |
| `user_devices` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20261011000002_user_devices.sql`, `src/lib/devices/*`). |
| `fx_rates` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260827000000_fx_rates.sql`, `.from("fx_rates")`); `SEED_homes-waves-app.md` (`.from("fx_rates")`). |
| `tier_pricing` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260901000003_pricing_mirror_tables.sql`, `.from("tier_pricing")`). |
| `ad_placement_pricing` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260901000003_pricing_mirror_tables.sql`, `.from("ad_placement_pricing")`). |
| `advertisers`, `ad_creatives`, `ad_purchases`, `ad_impressions`, `advertiser_inquiries`, `admin_action_log` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (`20260831000000_ads_system.sql`, `.from("ad_creatives")`, `.from("ad_impressions")`, `.from("advertiser_inquiries")`); `SEED_homes-waves-app.md` (`.from("ad_creatives")`, `.from("ad_impressions")`). |
| `marketers`, `referrals`, `commissions`, `marketer_invite_requests`, `marketer_invites`, `referral_clicks`, `marketer_tiers`, `marketer_student_credits`, `marketer_referred_plays`, `student_verifications` | `shared` | `CONFIRMED` | `SEED_eazybuild.md` (marketer & student migrations and `.from()` / `.rpc()` calls). |
| `plan_layouts`, `plan_reach` | `idraw` | `NEEDS-DECISION` | `SEED_eazybuild.md` (`20261005000000_plan_layouts.sql`, `20261011000003_plan_reach.sql`, `src/domains/plan/*`, `record_plan_reach`). Confirm whether `plan_*` maps strictly to `idraw` or shared plan/layout state. |
| `dre_shares`, `homes_shares` | `loc8d` | `NEEDS-DECISION` | `SEED_eazybuild.md` (`20260821000000_dre_shares.sql`, `20260824000001_dre_rename_to_homes.sql`, `.from("homes_shares")`); `SEED_homes-waves-app.md` (`.from("homes_shares")`, `src/domains/homes/*`). Confirm whether Homes/district sharing belongs to `loc8d` or another/shared owner. |
| `engine_current_state`, `engine_saved_sessions`, `engine_run_history`, `engine_data_exports`, `export_feedback_ratings`, `export_usage` | `shared` | `NEEDS-DECISION` | `SEED_eazybuild.md` and `SEED_homes-waves-app.md` (used across multiple engines/exports). Confirm whether multi-engine state/export tables stay `shared` or split per module (`estimos`, `siteos`, `orbitos`, `waves`, `loc8d`, `idraw`). |
| `game_careers`, `game_economy`, `cp_ledger`, `daily_tasks`, `career_snapshots`, `career_cycle_log`, `career_logs`, `career_best`, `challenges`, `challenge_attempts`, `challenge_moves`, `challenge_credits`, `dev_stat_bumps` | `waves` | `NEEDS-DECISION` | `SEED_eazybuild.md` (`20260726000006_game_careers_table.sql` through `20261011000004_dev_stat_bumps.sql`). Confirm whether legacy QuESTT/career/challenge/stat-bump tables map to `waves` or are kept legacy/separate. |

## Proposal Only: Future Table Rename Plan (Not Executed in Phase 2)
Renaming existing live tables is **out of scope for Phase 2** and proposed only for a later phase once `NEEDS-DECISION` owners are confirmed:
1. Confirm ownership of `plan_layouts` / `plan_reach`, `homes_shares` / `dre_shares`, multi-engine `engine_*` / `export_usage`, and `game_*` / `career_*` / `challenge_*` / `dev_stat_bumps`.
2. Coordinate schema rename migrations with application `.from(...)` and RPC callers in a later phase rather than in Phase 2.
