import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AppSlug } from "@beavle/config";
import { appOrigin, loginUrl } from "./origins";
import { safeReturnTo } from "./return-to";
import { getUser, type AuthEnvConfig, type CookieStoreLike } from "./client";

// Server-only entry point (route handlers, server components, proxy). Never import from a client component.
export {
  createAdminSupabase,
  createServerSupabase,
  getUser,
  type AuthEnvConfig,
  type CookieStoreLike,
} from "./client";
export { updateSessionProxy, type UpdateSessionProxyResult } from "./proxy";
export {
  creditSubscription,
  verifyFlutterwaveHash,
  verifyPaystackSignature,
  type BillingStore,
  type CheckoutAttemptRecord,
  type CreditSubscriptionInput,
  type CreditSubscriptionResult,
  type ExistingSubscriptionRecord,
  type SubscriptionInsertRecord,
} from "./payments";
export { createSupabaseBillingStore } from "./supabase-billing-store";

export interface RequireUserOptions {
  /** The app calling requireUser. After login the user returns to this app's home unless currentUrl says otherwise. Defaults to the launcher. */
  app?: AppSlug;
  currentUrl?: string;
  cookieStore?: CookieStoreLike;
  overrides?: AuthEnvConfig;
}

/**
 * Resolves the signed-in user on the server or redirects to account login
 * with a validated `return_to` URL allowlisted to Beavle origins.
 */
export async function requireUser(options: RequireUserOptions = {}) {
  const cookieStore = options.cookieStore ?? (await cookies());
  const { user, error } = await getUser(cookieStore, options.overrides);

  if (error || !user) {
    const isProd = (options.overrides?.nodeEnv ?? process.env.NODE_ENV) === "production";
    const validatedReturnTo = safeReturnTo(options.currentUrl, {
      production: isProd,
      defaultPath: appOrigin(options.app ?? "app", isProd),
    });
    redirect(loginUrl(validatedReturnTo, isProd));
  }

  return user;
}
