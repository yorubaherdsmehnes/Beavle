# Milestones

**Overall: 27 of 93 milestones DONE, 15 PARTIAL** (updated 2026-12-16: Phase 3 account app and Phase 4 access package wired in; see docs/WIRING.md).

| ID | Phase | Milestone | Status | Last updated |
|---|---|---|---|---|
| M0.1 | 0 | Unzip inputs, list tree | DONE | 2026-12-09 |
| M0.2 | 0 | Locate each module | DONE | 2026-12-09 |
| M0.3 | 0 | List tables, migrations, conflicts | DONE | 2026-12-09 |
| M0.4 | 0 | List routes, env vars, external services | DONE | 2026-12-09 |
| M0.5 | 0 | List hard-coded domains | DONE | 2026-12-09 |
| M0.6 | 0 | List duplicated code, what moves to packages/ | DONE | 2026-12-09 |
| M0.7 | 0 | End-of-phase report and plan recommendations | DONE | 2026-12-09 |
| M1.1 | 1 | Root workspace, turbo, shared tsconfig/eslint | DONE | 2026-12-09 |
| M1.2 | 1 | Create apps/ folders (building Next.js apps) | DONE | 2026-12-09 |
| M1.3 | 1 | Create packages/ folders with exports | DONE | 2026-12-09 |
| M1.4 | 1 | packages/config data + resolve test | DONE | 2026-12-09 |
| M1.5 | 1 | Root scripts | DONE | 2026-12-09 |
| M1.6 | 1 | npm run build passes for every app | DONE | 2026-12-09 |
| M2.1 | 2 | Consolidate migrations | DONE | 2026-12-11 — Legacy migrations merged (114 files) + 4 empty-DB patches; 119 files apply to empty Postgres 16 with 0 failures (Supabase stubbed) |
| M2.2 | 2 | profiles/suites/modules/suite_modules/subscriptions | DONE | 2026-12-11 — Tables created; applied cleanly; RLS/access tests pass |
| M2.3 | 2 | Entitlements view/function | DONE | 2026-12-11 — user_active_access + my_active_access; access_matrix.sql 11 PASS |
| M2.4 | 2 | Row-level security | DONE | 2026-12-11 — rls_proof.sql 16 PASS, 0 FAIL (after fixing a wrong assertion in the test) |
| M2.5 | 2 | Seed from packages/config + test | DONE | 2026-12-11 — Seed derived from packages/config; db:seed:check + seed.test.ts pass |
| M2.6 | 2 | Module-prefixed tables | PARTIAL | 2026-12-11 — Ownership lint passes; some tables still NEEDS-DECISION in docs/DB_NAMING.md |
| M2.7 | 2 | Apply/rollback docs | PARTIAL | 2026-12-11 — Rollback up->down->up verified locally; apply commands not yet run against a real Supabase project |
| M3.1 | 3 | Supabase client + session helpers | DONE | 2026-12-16: packages/auth: browser/server/proxy clients on the shared beavle-session cookie |
| M3.2 | 3 | Sign-in methods | PARTIAL | 2026-12-16: Email link+code, Google (+One Tap), X, LinkedIn are coded; real provider behaviour needs your keys |
| M3.3 | 3 | X without email | PARTIAL | 2026-12-16: X users without an email handled in code; needs real X app to confirm |
| M3.4 | 3 | Link identities by verified email | PARTIAL | 2026-12-16: Identity linking coded in /account; needs real Supabase to confirm |
| M3.5 | 3 | Safe return_to + tests | DONE | 2026-12-16: safeReturnTo + attack tests (packages/auth) |
| M3.6 | 3 | Account pages | PARTIAL | 2026-12-16: Account pages build; manual test list not yet run |
| M3.7 | 3 | Checkout (Paystack, Flutterwave) | PARTIAL | 2026-12-16: Checkout coded and builds; needs test keys. CHECKOUT_ENABLED stays off |
| M3.8 | 3 | Webhooks + tests | PARTIAL | 2026-12-16: Webhook signature/credit logic unit-tested; real webhook delivery not tested |
| M3.9 | 3 | Remove payments elsewhere | NOT STARTED | 2026-12-09 |
| M3.10 | 3 | Redirect URLs/settings list | DONE | 2026-12-16: docs/AUTH_SETTINGS.md and docs/WIRING.md |
| M4.1 | 4 | getUser(request) | DONE | 2026-12-16: requireUser / getUser in @beavle/auth/server; logged-out redirect checked on a production build |
| M4.2 | 4 | getEntitlements(user) | DONE | 2026-12-16: getActiveModules reads my_active_access (tested with a fake client; not yet against a real project) |
| M4.3 | 4 | can(user, action) | DONE | 2026-12-16: can(user, permission) in @beavle/access |
| M4.4 | 4 | requireModule(slug) guard | PARTIAL |  2026-12-16: requireModule in all six modules and the launcher. Tested: signed out, no plan, entitled, lookup failure (unit), and a real-browser e2e across account/app/idraw/waves against a mock Supabase. Not yet run against a real Supabase project |
| M4.5 | 4 | Fail closed | DONE | 2026-12-16: Unknown, empty or errored access denies; lookup failure throws AccessCheckError |
| M4.6 | 4 | Plan x module test matrix | DONE | 2026-12-16: Plan x module matrix test in packages/access (24 plan/module pairs from packages/config) |
| M5.1 | 5 | Copy iDRAW imports into apps/idraw | NOT STARTED | 2026-12-09 |
| M5.2 | 5 | Remove own auth/billing routes | NOT STARTED | 2026-12-09 |
| M5.3 | 5 | Keep editor, /m, cost, export + gating | NOT STARTED | 2026-12-09 |
| M5.4 | 5 | Rebrand for idraw.beavle.com | NOT STARTED | 2026-12-09 |
| M5.5 | 5 | Restore dropped tests | NOT STARTED | 2026-12-09 |
| M5.6 | 5 | Real next build | NOT STARTED | 2026-12-09 |
| M5.7 | 5 | Access test matrix | NOT STARTED | 2026-12-09 |
| M6a.1 | 6a | Locate source (or scaffold, MISSING) | NOT STARTED | 2026-12-09 |
| M6a.2 | 6a | Move in; strip auth/billing; guard | NOT STARTED | 2026-12-09 |
| M6a.3 | 6a | Rebrand, manifest/robots/sitemap | NOT STARTED | 2026-12-09 |
| M6a.4 | 6a | Hand-offs via packages/types | NOT STARTED | 2026-12-09 |
| M6a.5 | 6a | Build + access-matrix tests | NOT STARTED | 2026-12-09 |
| M6b.1 | 6b | Locate source (or scaffold, MISSING) | NOT STARTED | 2026-12-09 |
| M6b.2 | 6b | Move in; strip auth/billing; guard | NOT STARTED | 2026-12-09 |
| M6b.3 | 6b | Rebrand, manifest/robots/sitemap | NOT STARTED | 2026-12-09 |
| M6b.4 | 6b | Hand-offs via packages/types | NOT STARTED | 2026-12-09 |
| M6b.5 | 6b | Build + access-matrix tests | NOT STARTED | 2026-12-09 |
| M6c.1 | 6c | Locate source (or scaffold, MISSING) | NOT STARTED | 2026-12-09 |
| M6c.2 | 6c | Move in; strip auth/billing; guard | NOT STARTED | 2026-12-09 |
| M6c.3 | 6c | Rebrand, manifest/robots/sitemap | NOT STARTED | 2026-12-09 |
| M6c.4 | 6c | Hand-offs via packages/types | NOT STARTED | 2026-12-09 |
| M6c.5 | 6c | Build + access-matrix tests | NOT STARTED | 2026-12-09 |
| M6d.1 | 6d | Locate source (or scaffold, MISSING) | NOT STARTED | 2026-12-09 |
| M6d.2 | 6d | Move in; strip auth/billing; guard | NOT STARTED | 2026-12-09 |
| M6d.3 | 6d | Rebrand, manifest/robots/sitemap | NOT STARTED | 2026-12-09 |
| M6d.4 | 6d | Hand-offs via packages/types | NOT STARTED | 2026-12-09 |
| M6d.5 | 6d | Build + access-matrix tests | NOT STARTED | 2026-12-09 |
| M6e.1 | 6e | Locate source (or scaffold, MISSING) | NOT STARTED | 2026-12-09 |
| M6e.2 | 6e | Move in; strip auth/billing; guard | NOT STARTED | 2026-12-09 |
| M6e.3 | 6e | Rebrand, manifest/robots/sitemap | NOT STARTED | 2026-12-09 |
| M6e.4 | 6e | Hand-offs via packages/types | NOT STARTED | 2026-12-09 |
| M6e.5 | 6e | Build + access-matrix tests | NOT STARTED | 2026-12-09 |
| M7.1 | 7 | Decide apps/api vs packages/engines | NOT STARTED | 2026-12-09 |
| M7.2 | 7 | Wire API base URL | NOT STARTED | 2026-12-09 |
| M7.3 | 7 | Service-to-service auth | NOT STARTED | 2026-12-09 |
| M7.4 | 7 | Document deploy and calls | NOT STARTED | 2026-12-09 |
| M8.1 | 8 | Demo app, six modules scaled down | NOT STARTED | 2026-12-09 |
| M8.2 | 8 | No exports/saves/paid engines | NOT STARTED | 2026-12-09 |
| M8.3 | 8 | Ad slots | NOT STARTED | 2026-12-09 |
| M8.4 | 8 | Upgrade prompts | NOT STARTED | 2026-12-09 |
| M8.5 | 8 | Build + no-paid-feature test | NOT STARTED | 2026-12-09 |
| M9.1 | 9 | Move beavle_site into apps/site | DONE | 2026-12-11 — 68 used files moved in; leftovers from other projects left out; typecheck, lint and tests pass (see docs/reports/PHASE_9_SITE_REPORT.md) |
| M9.2 | 9 | Suites/modules pages from packages/config | PARTIAL | 2026-12-11 — Pages still read apps/site/src/config/landing.ts; catalog-drift.test.ts fails if it differs from packages/config. Not yet switched to import packages/config |
| M9.3 | 9 | Sign up/Log in/Install buttons | PARTIAL | 2026-12-16: Log in and Sign up added to the site header and drawer; Install button unchanged |
| M9.4 | 9 | Standalone /install + button audit | PARTIAL | 2026-12-11 — /install is a standalone screen (site header/footer hidden); install buttons are disabled until the rollout date. Button audit not done |
| M9.5 | 9 | Build passes | PARTIAL | 2026-12-11 — Site builds and 15 URLs and 2 redirects answer when served. The two Google fonts were stubbed because the build machine had no internet; not yet built on Vercel |
| M10.1 | 10 | Manifest, SW, icons | NOT STARTED | 2026-12-09 |
| M10.2 | 10 | Launcher shows paid modules | PARTIAL | 2026-12-16: Launcher lists modules from my_active_access; not run against real data |
| M10.3 | 10 | Locked/signed-out handling | PARTIAL | 2026-12-16: Signed-out users go to login; users without a module go to plans |
| M10.4 | 10 | Install page iOS/Android | NOT STARTED | 2026-12-09 |
| M10.5 | 10 | Report note on browser UI | NOT STARTED | 2026-12-09 |
| M11.1 | 11 | Playwright e2e | NOT STARTED | 2026-12-09 |
| M11.2 | 11 | Local dev cookie docs | NOT STARTED | 2026-12-09 |
| M11.3 | 11 | docs/DEPLOY.md | NOT STARTED | 2026-12-09 |
| M11.4 | 11 | docs/ARCHITECTURE.md | NOT STARTED | 2026-12-09 |
| M11.5 | 11 | Final checklist for owner | NOT STARTED | 2026-12-09 |
| M11.6 | 11 | Final report | NOT STARTED | 2026-12-09 |
