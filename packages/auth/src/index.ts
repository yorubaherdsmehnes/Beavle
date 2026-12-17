// Client-safe entry point. Server-only code lives in "@beavle/auth/server".
export { SESSION_COOKIE_NAME, cookieDomain, sessionCookieOptions, type CookieEnv, type SessionCookieOptions } from "./cookie";
export { createBrowserSupabase } from "./browser";
export { appOrigin, loginUrl, plansUrl } from "./origins";
export { safeReturnTo, type SafeReturnToOptions } from "./return-to";
export {
  BILLING_PERIOD_DAYS,
  computeAmount,
  computePeriod,
  isCheckoutEnabled,
  isPaidSuiteSlug,
  MS_PER_DAY,
  type ComputedAmount,
  type ComputedPeriod,
  type PaymentProvider,
  type SubscriptionPeriodInput,
} from "./billing";
