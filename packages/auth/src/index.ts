// PLACEHOLDER (Phase 3 fills this in). Only the cookie contract is fixed now.
import { ROOT_DOMAIN } from "@beavle/config";

export const SESSION_COOKIE_NAME = "beavle-session";

/** Production: ".beavle.com" so every subdomain sees the cookie. Localhost: undefined (host-only). Override with COOKIE_DOMAIN. */
export function cookieDomain(env: { NODE_ENV?: string; COOKIE_DOMAIN?: string } = {}): string | undefined {
  if (env.COOKIE_DOMAIN) return env.COOKIE_DOMAIN;
  return env.NODE_ENV === "production" ? `.${ROOT_DOMAIN}` : undefined;
}
