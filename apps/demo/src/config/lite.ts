// The limits and label of the LOC8d demo. The demo proxy (src/app/api/engine) enforces them on the server; the screens
// only read them to show the right message.
export const LITE = {
  MAX_CAPITAL_USD: 100_000,
  NGN_PER_USD: 1350, // fixed: the demo never fetches live exchange rates
  DISTRICTS: { Abuja: "gwarinpa", Lagos: "ajah" }, // ids from the API's district list
  MIN_PLOT: 300,
  MAX_PLOT: 1000,
  FULL_APP_URL: process.env.NEXT_PUBLIC_LOC8D_URL ?? "https://loc8d.beavle.com",
  LABEL: "DEMO",
} as const;
export type LiteCity = keyof typeof LITE.DISTRICTS;
