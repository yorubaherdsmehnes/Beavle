# LOC8d demo: full HOMES engine restored

The /loc8d route now runs the full HOMES engine and its full output
(rankings, detail, comparison, portfolio, PDF reports), with only three limits:

1. One fixed district per city: Abuja = Gwarinpa, Lagos = Ajah (src/config/lite.ts).
   Land prices still use the full city list, so the district's price is unchanged.
2. Capital capped at $100,000 at a fixed ₦1,350/$ rate (SOFT_CAPITAL_CEILING_USD in
   src/domains/homes/lib/sharedUi.tsx; live FX fetch disabled in src/lib/currency.ts).
   Above the cap the over-budget message links to the full LOC8d.
3. Plot size: auto-chosen plots within 300 to 600 m² (src/domains/homes/lib/portfolioScoring.ts,
   findBestLandSize); manual override accepted within 300 to 1,000 m² (HomesEngine.tsx).

Other changes:
- Sign-in removed: src/hooks/useUser.ts returns an anonymous free-tier user.
- src/app/loc8d/Providers.tsx adds the React Query provider the engine needs.
- All reference tables (build standards, market segments, building categories, locations, efficiency ratios, DCI rules, density rules, NCID) are filled from the API by the full HOMES hydrateDomainData (src/lib/domain-data/hydrate.ts), same as HOMES.
- The full engine's import closure was copied from the HOMES+WaVES app (62 files).
- Lite-only files removed: src/domains/homes/lib/engine.ts and summaryPdf.ts. The lite static-holder file src/domains/homes/lib/data.ts is also removed.

## Runtime fixes after pre-deploy testing
- src/app/loc8d/page.tsx: HomesEngine calls useNCID(), but nothing mounted NCIDProvider, so /loc8d
  crashed with "useNCID must be used within an NCIDProvider". Now wrapped in <NCIDProvider>
  (inside DomainDataBoundary, so it reads the hydrated data).
- src/domains/homes/lib/exportOrchestration.ts: "Share summary" threw "shareText is not defined"
  (file is @ts-nocheck and never imported it). Now imported from ./shareTextBuilders.
  The same bug exists in the HOMES+WaVES source.
