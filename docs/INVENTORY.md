# Beavle platform inventory (Phase 0)

Source: three zips unpacked read-only into `_source/` (git-ignored). Raw lists are in `docs/inventory/`.
Method: `find`, `grep`, byte comparison and `difflib` line diff of same-path files. Nothing was installed, built or run from the zips.
Note: Phase 0 was rebuilt on 2026-12-09 after the sandbox reset; counts were re-run, not copied.

## 1. Folder tree (M0.1)
| Zip | Files | What it is |
|---|---|---|
| beavle_site | 108 | Marketing site (Next 16, Tailwind 4). Content in src/config/landing.ts (suites, modules, engines, adverts, legal text). Pages: /install, /suites, /modules, /homes, /waves, /plots, legal. |
| app_beavle | 422 | "HOMES + WaVES" app (package homes-waves-app, port 3001). Engine chain Compliance, Operator, Risk, PPS, Viability, PVS, Financial, Funding Gap; NCID console. Supabase auth, own /api/engine proxy. No supabase/ folder. |
| app_eazybuild | 714 | EazyBuild app: iDRAW editor (public/idraw, src/domains/plan), BEGiN BoQ tool (src/domains/begin), auth, billing, ads, marketer/student programmes, QuESTT game pieces, older copies of WaVES engines, 118 Supabase migrations, apps/api (one file). |

## 2. Module map (M0.2)
| Module | Status | Where | Notes |
|---|---|---|---|
| iDRAW | FOUND | app_eazybuild: public/idraw (built by scripts/build-idraw.mjs), src/domains/plan, src/app/(app)/idraw (+cost), src/app/m, src/app/api/render/{png,pdf}, api/exports/authorize | Entangled with src/shared/layout, billing, begin bridge, ads (idraw_* placements). 2.3 MB static + 11 MB wasm. PNG/PDF render uses puppeteer-core + @sparticuz/chromium (vercel.json memory/duration). |
| WaVES | FOUND (two copies) | app_beavle/src/domains/{compliance,operator,risk,pps,viability,pvs,financial,funding,ncid,narrator} is the fuller one. app_eazybuild has older diverged copies of compliance, operator, risk, viability. | Heavy logic sits behind api.beavle.com (/api/engine proxy allow-list), which is in no zip. |
| EstimOS | MISSING | Marketing copy only | Probable precursor: BEGiN BoQ in app_eazybuild/src/domains/begin (BoQNigeria.tsx 3,251 lines, boqEngine.ts, estimateCost.ts, generateBoQReportPdf.ts). Needs your confirmation. |
| LOC8d | MISSING | Marketing copy only | Possible overlap with NCID console / Risk engine. Unconfirmed. |
| SiteOS | MISSING | Marketing copy only | No code found. |
| OrbitOS | MISSING | Marketing copy only | No code found. |
| apps/api | PARTIAL, will not build | app_eazybuild/apps/api/src/index.ts (147 lines, Hono + pg) | Imports @eazybuild/contracts, @eazybuild/core, ./cors, ./jwtVerifier, ./rateLimit; none are in the zip; no package.json. |
| api.beavle.com | MISSING | Referenced by BEAVLE_API_URL/KEY, HOMES_WAVES_API_URL/KEY and both proxy routes | Backend is not in the inputs. |

Also in app_eazybuild but outside the six modules: QuESTT game tables/pieces, marketer programme (invites, commissions, tiers), student/NYSC verification, ads system and admin pages, feedback, dev-login, adminx.

## 3. Supabase (M0.3)
- 118 migration files, all in app_eazybuild/supabase/migrations. app_beavle and beavle_site have none, so no cross-zip conflict, but app_beavle uses the same Supabase project (same NEXT_PUBLIC_SUPABASE_* vars and entitlement types).
- 48 distinct tables created (docs/inventory/migrations.txt lists files). Groups: entitlements, profiles, rate_limit_hits, engine_* (current_state, saved_sessions, run_history, data/report exports), plan_layouts, plan_reach, user_devices, ads (advertisers, creatives, impressions, purchases, placement pricing), tier_pricing, fx_rates, export_usage, feedback, app_ratings, marketers/referrals/commissions, student_verifications, game/career/challenge tables, cp_ledger, daily_tasks, dev_stat_bumps.
- Problems:
  - Same name in several files: custom_access_token_hook_ranked_tiers (4), dre_rename_to_homes (2), fx_rates (2), marketer_timeseries (2).
  - Bad names: `20260722000001_custom_access_token_hook_add_tier.sql.sql`; spaces in `..._game_careers_ncid_overrides .sql` and `..._career_best backfill.sql`; " (1)" copies `ad_inquiries (1).sql`, `dev_stat_bumps (1).sql`, `comp_grant_by_email (1).sql`.
  - Timestamp collision at 20261011000004 (two files). `comp_grant_by_email.sql` and its "(1)" copy have no timestamp, so their order is undefined.
  - public.custom_access_token_hook defined 7 times; dev_stat_bumps table created 3 times, fx_rates twice; 8 more functions defined twice (effective_export_rank, export_limit_for, get_export_usage, get_my_marketer_timeseries, dev_bump_stat, dev_bump_totals, public_stats, try_record_export).
  - Existing entitlement model (source: flutterwave/paystack/comp/student/nysc; plan: monthly/yearly/comp; tier: starter/enthusiast, put in the JWT by the access-token hook) does not match the planned suites model.
  - Not checked: whether the files apply cleanly in order (Phase 2).

## 4. API routes, env vars, external services (M0.4)
- app_eazybuild: 44 route handlers. Groups: auth (email-signin, magic-link, otp, callback), checkout (init, init-paystack, verify), webhooks (paystack, flutterwave), exports/authorize, render (pdf, png), engine and eb proxies, ads (+admin), marketer, student verify, referral, feedback, fx-rates (cron), account/delete, admin grant-entitlement and constants.
- app_beavle: 10 route handlers: ads, contact, engine proxy, feedback, payment-attempt, risk-neither-notify, version, auth/callback, sw.js.
- beavle_site: none.
- Lists: docs/inventory/api-routes.txt (54 lines), env-vars.txt (83 lines).
- Notable env vars: NEXT_PUBLIC_SUPABASE_URL/ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, PAYSTACK_SECRET_KEY, PAYSTACK_WEBHOOK_SECRET, FLUTTERWAVE_SECRET_KEY, NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY, RESEND_API_KEY and several *_FROM/*_NOTIFY_TO, BEAVLE_API_URL/KEY/SERVICE_BEARER_TOKEN, HOMES_WAVES_API_URL/KEY, EAZYBUILD_API_URL/SERVER_API_KEYS/SUPABASE_JWT_*, ADMIN_DASHBOARD_SECRET, ADMIN_GRANT_SECRET, CRON_SECRET, FX_REFRESH_SECRET, DEVICE_SLOT_SECRET, MARKETER_INVITE_SECRET, APP_BASE_URL, NEXT_PUBLIC_APP_URL/SITE_URL, NEXT_PUBLIC_MOCK_MODE, NEXT_PUBLIC_SUPPRESS_GATING, analytics ids (PostHog, GA, Clarity, Bing UET), CHROME_EXECUTABLE_PATH.
- Two names for the Flutterwave webhook secret: FLUTTERWAVE_WEBHOOK_SECRET_HASH and FLUTTERWAVE_WEBHOOK_HASH.
- Payment code (17 files, docs/inventory/payment-code.txt) is in both apps.
- External services: Supabase (auth, db, storage), Paystack, Flutterwave, Resend, PostHog, Google Analytics/Tag Manager, Microsoft Clarity, Bing UET, Google Fonts (next/font/google, plus hard-coded @import in BoQNigeria.tsx and HomesEngineHeader.tsx), open.er-api.com (FX), wa.me links, api.beavle.com, cms.eazybuild.ng.
- Sign-in code in app_eazybuild (src/app/login/page.tsx, GoogleOneTap.tsx, SignInMethods.tsx): Google OAuth + One Tap, X (provider "x"), magic link, OTP, email sign-in. No LinkedIn sign-in code (the word appears only in comments). No code asks an X user for a missing email (M3.3 is new work). Identity linking is only a manual "link X" button, nothing automatic by verified email.

## 5. Hard-coded domains (M0.5)
126 lines in docs/inventory/hardcoded-domains.txt (file:line). Hosts seen: beavle.com, eazybuild.ng, app.eazybuild.ng, www.eazybuild.ng, app.beavle.com, api.beavle.com, api.eazybuild.ng, cms.eazybuild.ng, www.beavle.com, .beavle.com cookie-style strings.
Key places: src/lib/allowed-origins.ts (origin allow-list for app/www/cms.eazybuild.ng), seo.ts, sitemap/robots, layouts, legal pages, READMEs, config/site.ts, the beavle_site install page.

## 6. Duplicated code (M0.6)
Pairwise comparison of same-path files across the three zips, excluding public/ and lockfiles: 46 pairs byte-identical, 131 pairs differ (a path present in all three zips yields up to three pairs). Line-level diff in docs/inventory/diverged-files.tsv:
- 35 pairs >= 90% similar: merge into one shared copy after a quick review.
- 30 pairs 60-89%: merge with care (entitlements types, rankedTiers, SubscribeCard, AvatarMenu, ads types, exportAccess, PostHogProvider, dci-engine).
- 66 pairs < 60%: treat as separate per app (layouts, page.tsx, login page, auth callback, engine proxy route, AppShell/AppHeader/NavigationRoot, canAccessEngine, analytics, next.config).
- Identical files that can move to packages/ as-is include: ads context helpers, paymentAttempt, seo, supabase anonClient/server, engine-session types, formatters, motion tokens, QueryProvider, NavigationProvider, AuthHydrator, InstallPromptGate, useAppRole, useEntitlement, export dataset/formatting, shared UI (InputField, SLabel, EngineResetButton, PaymentUnavailableModal, payment icons, swipe hooks, ExportDataModal, LinkManagerPanel), domain *.types.ts, Faq/Legal/Section/TrackedLink.
- Dependency drift: @supabase/ssr 0.7 vs 0.12, supabase-js 2.58 vs 2.110, framer-motion 12 vs 11, lucide-react 0.545 / 1.23 / 0.468, next ^16.0.0 vs 16.2.10, typescript 5.9.3 vs ^5.
- Similarity is line-based, not behavioural; it ranks merge effort and does not prove equivalence.
