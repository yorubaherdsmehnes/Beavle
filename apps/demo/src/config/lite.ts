export const LITE = {
  MAX_CAPITAL_USD: 100_000,
  NGN_PER_USD: 1350, // Homes' fallback rate
  DISTRICTS: { Abuja: "gwarinpa", Lagos: "ajah" }, // ids from the API's LOCATIONS
  MIN_PLOT: 300,
  AUTO_MAX_PLOT: 600,
  MAX_PLOT: 1000,
  FULL_APP_URL: "https://loc8d.beavle.com",
} as const;
export type LiteCity = keyof typeof LITE.DISTRICTS;
