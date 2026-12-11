# Database Bridge: Legacy `entitlements` vs. New `subscriptions`

## Current Coexistence
* **`public.entitlements`** (`SEED_eazybuild.md`: `20260713000000_entitlements.sql` and subsequent widening/tier migrations) is the legacy EazyBuild entitlement table (`source` in `flutterwave|comp`, `plan` in `monthly|yearly|comp`, ranked `tier` values, `tx_ref`).
* **`public.custom_access_token_hook`** (`20260830000002_custom_access_token_hook_begin_rename.sql`) reads `public.entitlements` and `public.profiles` to stamp JWT `app_metadata` claims (`is_pro`, `tier`, `role`). It is left untouched in Phase 2.
* **`public.subscriptions`** (`20261101000000_beavle_catalog_and_subscriptions.sql`) models suite subscriptions (`suite_id` referencing `public.suites`, `status` in `active|past_due|canceled|expired`, `provider` in `paystack|flutterwave|comp`, `current_period_start`, `current_period_end`, `(provider, provider_tx_ref)` unique index).
* **`public.user_active_access(uuid)`** and **`public.my_active_access`** evaluate active suites and the union of active modules from `public.subscriptions` + `public.suite_modules` + `public.modules` (failing closed; `past_due` is not active).

## Do Not Silently Auto-Migrate in Phase 2
* Phase 2 does **not** silently auto-migrate or copy rows from `public.entitlements` into `public.subscriptions`.
* Legacy values requiring an explicit product/billing mapping decision before any Phase 3/4 backfill: `tier` values (`begin`, `began`, `homes_pro`, `pro`, `waves_basic`, `waves_team`, `waves_enterprise`, `enterprise`, and any student/enthusiast/pro tiers) and `plan` values (`monthly`, `yearly`, `comp`) with `source` (`flutterwave`, `comp`).

## Retirement Plan for Later Phases
1. **Billing & Checkout Cutover (Phase 3/4):** Update checkout initialization, webhook handlers (Paystack/Flutterwave), and admin grant flows to write `public.subscriptions` rather than `public.entitlements`.
2. **Server-Side Access Cutover (Phase 4):** Read suite/module access via `public.user_active_access(auth.uid())` / `public.my_active_access` on the server instead of trusting client JWT tier claims.
3. **Controlled Backfill & Deprecation:** Run an explicit, audited backfill script for still-valid legacy grants if required by product policy, stop `custom_access_token_hook` tier stamping, and archive/drop `public.entitlements` only after zero active callers remain.
