# Milestones

**Overall: 18 of 93 milestones DONE, 2 PARTIAL** (Phase 0: 7 DONE; Phase 1: 6 DONE; Phase 2: 5 DONE, 2 PARTIAL; later phases NOT STARTED).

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
| M3.1 | 3 | Supabase client + session helpers | NOT STARTED | 2026-12-09 |
| M3.2 | 3 | Sign-in methods | NOT STARTED | 2026-12-09 |
| M3.3 | 3 | X without email | NOT STARTED | 2026-12-09 |
| M3.4 | 3 | Link identities by verified email | NOT STARTED | 2026-12-09 |
| M3.5 | 3 | Safe return_to + tests | NOT STARTED | 2026-12-09 |
| M3.6 | 3 | Account pages | NOT STARTED | 2026-12-09 |
| M3.7 | 3 | Checkout (Paystack, Flutterwave) | NOT STARTED | 2026-12-09 |
| M3.8 | 3 | Webhooks + tests | NOT STARTED | 2026-12-09 |
| M3.9 | 3 | Remove payments elsewhere | NOT STARTED | 2026-12-09 |
| M3.10 | 3 | Redirect URLs/settings list | NOT STARTED | 2026-12-09 |
| M4.1 | 4 | getUser(request) | NOT STARTED | 2026-12-09 |
| M4.2 | 4 | getEntitlements(user) | NOT STARTED | 2026-12-09 |
| M4.3 | 4 | can(user, action) | NOT STARTED | 2026-12-09 |
| M4.4 | 4 | requireModule(slug) guard | NOT STARTED | 2026-12-09 |
| M4.5 | 4 | Fail closed | NOT STARTED | 2026-12-09 |
| M4.6 | 4 | Plan x module test matrix | NOT STARTED | 2026-12-09 |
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
| M9.1 | 9 | Move beavle_site into apps/site | NOT STARTED | 2026-12-09 |
| M9.2 | 9 | Suites/modules pages from packages/config | NOT STARTED | 2026-12-09 |
| M9.3 | 9 | Sign up/Log in/Install buttons | NOT STARTED | 2026-12-09 |
| M9.4 | 9 | Standalone /install + button audit | NOT STARTED | 2026-12-09 |
| M9.5 | 9 | Build passes | NOT STARTED | 2026-12-09 |
| M10.1 | 10 | Manifest, SW, icons | NOT STARTED | 2026-12-09 |
| M10.2 | 10 | Launcher shows paid modules | NOT STARTED | 2026-12-09 |
| M10.3 | 10 | Locked/signed-out handling | NOT STARTED | 2026-12-09 |
| M10.4 | 10 | Install page iOS/Android | NOT STARTED | 2026-12-09 |
| M10.5 | 10 | Report note on browser UI | NOT STARTED | 2026-12-09 |
| M11.1 | 11 | Playwright e2e | NOT STARTED | 2026-12-09 |
| M11.2 | 11 | Local dev cookie docs | NOT STARTED | 2026-12-09 |
| M11.3 | 11 | docs/DEPLOY.md | NOT STARTED | 2026-12-09 |
| M11.4 | 11 | docs/ARCHITECTURE.md | NOT STARTED | 2026-12-09 |
| M11.5 | 11 | Final checklist for owner | NOT STARTED | 2026-12-09 |
| M11.6 | 11 | Final report | NOT STARTED | 2026-12-09 |
