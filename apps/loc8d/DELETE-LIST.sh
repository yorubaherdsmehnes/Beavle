#!/bin/bash
# Only needed if you copy the new files OVER an existing checkout. Run inside loc8d-app/. Missing paths are fine.
git rm -f --ignore-unmatch scripts/export-domain-data.mjs
git rm -f --ignore-unmatch src/config/constants/homes.json
git rm -f --ignore-unmatch src/data/benchmarks.ts
git rm -f --ignore-unmatch src/data/ncidIndicators.ts
git rm -f --ignore-unmatch src/domains/homes/lib/data.ts
git rm -f --ignore-unmatch src/domains/homes/lib/densityRules.ts
git rm -f --ignore-unmatch src/domains/homes/lib/fundingSimulation.ts
git rm -f --ignore-unmatch src/domains/homes/lib/ncidDistrictData.ts
git rm -f --ignore-unmatch src/domains/homes/lib/portfolioScoring.ts
git rm -f --ignore-unmatch src/domains/homes/lib/rankingAlgorithms.ts
git rm -f --ignore-unmatch src/domains/ncid/context/NCIDProvider.tsx
git rm -f --ignore-unmatch src/domains/ncid/ncid.types.ts
git rm -f --ignore-unmatch src/instrumentation.ts
git rm -f --ignore-unmatch src/lib/domain-data/DomainDataBoundary.tsx
git rm -f --ignore-unmatch src/lib/domain-data/DomainDataProvider.tsx
git rm -f --ignore-unmatch src/lib/domain-data/DomainDataUnavailable.tsx
git rm -f --ignore-unmatch src/lib/domain-data/api.ts
git rm -f --ignore-unmatch src/lib/domain-data/hydrate.ts
git rm -f --ignore-unmatch src/lib/domain-data/server.ts
git rm -f --ignore-unmatch src/lib/domain-data/types.ts
