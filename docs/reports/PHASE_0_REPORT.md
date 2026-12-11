# Phase 0: Inventory
## Milestones
| ID | Milestone | Status | Evidence (command and result, or file) |
|---|---|---|---|
| M0.1 | Unzip inputs, list tree | DONE | `unzip` into `_source/`: beavle_site 108 files, app_beavle 422, app_eazybuild 714. docs/INVENTORY.md §1 |
| M0.2 | Locate each module | DONE | docs/INVENTORY.md §2. iDRAW FOUND, WaVES FOUND (two copies), EstimOS / LOC8d / SiteOS / OrbitOS MISSING |
| M0.3 | Tables, migrations, conflicts | DONE | docs/INVENTORY.md §3, docs/inventory/migrations.txt: 118 files, 48 tables, 4 same-name groups, bad names, 1 timestamp collision, 7 versions of the access-token hook |
| M0.4 | Routes, env vars, external services | DONE | docs/INVENTORY.md §4; api-routes.txt (54), env-vars.txt (83) |
| M0.5 | Hard-coded domains | DONE | `grep` gave 126 file:line hits in docs/inventory/hardcoded-domains.txt |
| M0.6 | Duplicated code | DONE | Byte compare: 46 identical pairs, 131 differing; line diff in docs/inventory/diverged-files.tsv: 35 pairs >=90%, 30 at 60-89%, 66 <60% |
| M0.7 | Report and plan recommendations | DONE | This file and docs/MILESTONES.md |

## What I verified by running it
- `unzip` of all three inputs, with file counts.
- `find`/`grep` counts for routes, env vars, domains, migrations, tables and duplicate functions.
- Byte comparison and `difflib` diff of same-path files across the zips.
- Login page has Google and X OAuth (`provider: "google"`, `"x"`); LinkedIn appears only in code comments.

## What I did NOT verify (and why)
- Whether any zip installs, typechecks or builds: Phase 0 forbids code changes and no monorepo exists yet.
- Whether the 118 migrations apply to an empty database (Phase 2).
- Whether every table the code reads is created by a migration (only CREATE TABLE statements were counted).
- Behavioural equivalence of diverged files; similarity is line-based.
- api.beavle.com / homes-waves-api: not in any zip.
- This phase was rebuilt after a sandbox reset. Counts were re-run; pair counts differ slightly from the first run because this run compares every pair across all three zips and includes non-text files.

## Files and folders created or changed (grouped, not exhaustive)
- `docs/INVENTORY.md`, `docs/MILESTONES.md`, `docs/reports/PHASE_0_REPORT.md`
- `docs/inventory/`: hardcoded-domains.txt, migrations.txt, api-routes.txt, env-vars.txt, payment-code.txt, diverged-files.tsv
- `.gitignore` (excludes `_source/`); `_source/` holds the unzipped inputs, unedited.

## Decisions I made that you may want to change
- `_source/` is git-ignored to keep the repo small.
- MILESTONES.md has 93 rows (Phase 6 counted as five sub-phases of five milestones).
- I treated app_beavle as the current WaVES source and the WaVES domains in app_eazybuild as older copies, inferred from the README and divergence, not from anything you said.

## Open questions for you (max 5, most important first)
1. EstimOS, LOC8d, SiteOS and OrbitOS have no code in the inputs. Is BEGiN (BoQ tool in app_eazybuild) the EstimOS source? Is NCID or Risk the LOC8d source? Can you upload the rest, or should Phases 6a to 6d scaffold labelled placeholders?
2. apps/api is one file importing packages and files that are not in the zip, and api.beavle.com is not included. Can you supply them? Without them Phase 7 is BLOCKED.
3. app_eazybuild also holds QuESTT, the marketer programme, student/NYSC verification, the ads system and admin pages. None are in your plan. Separate app, own app folder, or dropped? This affects M3.9 because ad purchases and marketer commissions use Paystack.
4. The existing model is tiers (starter/enthusiast) plus a JWT hook; your plan uses suites and an entitlements view. May I retire the tier model and map current Enthusiast subscribers to the EazyBuild Suite at the same N25,000?
5. app.beavle.com currently serves the WaVES app, but the plan makes it the launcher. Should WaVES move to waves.beavle.com with redirects from the old URLs?

## Things only you can do (exact values, URLs, settings)
- Provide the missing source, or confirm placeholders.
- Confirm hostnames: www, account, app, demo, idraw, estimos, loc8d, waves, siteos, orbitos under beavle.com.
- Tell me whether the live Supabase project has data to preserve (affects Phase 2).

## Risks / known gaps
- Four of six modules do not exist as code; launch is limited to iDRAW and WaVES unless source arrives.
- Dirty migration history (duplicates, bad names, 7 hook versions, undefined order for two files); consolidation must not change the final schema.
- Dev bypasses exist: `NEXT_PUBLIC_MOCK_MODE`, `NEXT_PUBLIC_SUPPRESS_GATING`, `/dev-login`. They must not survive into the new access model.
- Two env names for the Flutterwave webhook secret.
- Dependency version drift needs one chosen version each; behaviour may change.
- iDRAW is heavy (11 MB wasm, chromium render route with custom Vercel limits, prebuild step) and must move as a unit.
- Moving the cookie domain to `.beavle.com` signs everyone out once.
- eazybuild.ng is hard-coded in 100+ places, including the API origin allow-list.

## Next phase preview (milestone IDs and one line each)
- M1.1 Root package.json with workspaces, Turborepo, shared tsconfig and eslint.
- M1.2 All apps/ folders as building Next.js apps with port, .env.example, manifest placeholder, home page.
- M1.3 All packages/ folders with working exports.
- M1.4 packages/config with suites, modules, domains and plan table, plus the reference-resolution test.
- M1.5 Root scripts: dev, build, lint, typecheck, test.
- M1.6 `npm run build` passes for every app.
