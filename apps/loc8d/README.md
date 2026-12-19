# LOC8d (standalone)

Budget-to-district viability app: land cost, build cost, funding timeline, ranking, comparison, portfolio and PDF reports.
Next.js 16 (App Router), React 19. Runs at `/`.

**The maths is not in this app.** Ranking, scoring, funding schedules, portfolio mix and every tuning number live on the
Beavle engine API. This app sends a city, a budget and an optional plot size, and gets finished results back. It ships
no market tables, weights or formulas.

## Quick start
    npm install
    cp .env.example .env.local     # set BEAVLE_API_URL and BEAVLE_LITE_API_KEY
    npm run dev                    # http://localhost:3000
    npm test                       # the proxy route tests
    npm run build && npm start

## How it talks to the API
Browser -> `/api/engine/homes/loc8d/{meta,rank}` (this app's own server route, `src/app/api/engine/[...path]/route.ts`)
-> Beavle API. The route holds the key, allows exactly those two calls, checks the request came from this site,
limits each visitor to 60 calls a minute, caps the request size and hides upstream error details.
`BEAVLE_API_URL` and `BEAVLE_LITE_API_KEY` are server-side only. Never add `NEXT_PUBLIC_` to them.

## Things to know
- A run happens when the user presses the run button, not on every keystroke. Changing inputs afterwards marks the result as out of date.
- If the API is down the user sees a short message and can retry. Nothing is computed in the browser as a fallback.
- The API decides the budget ceiling (`LOC8D_MAX_CAPITAL_USD` on the API). `NEXT_PUBLIC_MAX_CAPITAL_USD` only shapes the gauge on the form.
- Plain-English text (summaries, share text, PDF wording) is still built in the browser from the numbers the API returns.
- UI: `src/domains/homes`. API client: `src/lib/loc8d/client.ts`.
