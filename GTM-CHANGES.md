# Google Tag Manager rollout (GTM-KTJBP95V)

Extract this zip into the repo root. It only adds/replaces these files:

- apps/site/src/app/GoogleTagManager.tsx (new)
- apps/site/src/app/layout.tsx
- apps/site/src/core/analytics/AnalyticsScripts.tsx (direct GA4 loading removed; GTM owns GA4)
- apps/{app,account,demo}/src/app/GoogleTagManager.tsx (new)
- apps/{app,account,demo}/src/app/layout.tsx

GTM loads in production only. Override with NEXT_PUBLIC_GTM_ID (empty string disables).
For new apps, copy GoogleTagManager.tsx and add the two components to layout.tsx.
