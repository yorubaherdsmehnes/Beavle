import { LOCAL_DOMAIN, ROOT_DOMAIN } from "@beavle/config";

/** Name of the one session cookie every Beavle app reads and writes. Supabase may split a large session into beavle-session.0, .1, ... */
export const SESSION_COOKIE_NAME = "beavle-session";

export interface CookieEnv {
  /** Explicit domain, read by server code. */
  COOKIE_DOMAIN?: string;
  /** Explicit domain, readable by browser code too. Setting only this one is enough: the server falls back to it. */
  NEXT_PUBLIC_COOKIE_DOMAIN?: string;
  /** Parent domain for local dev hosts (see packages/config LOCAL_DOMAIN). */
  NEXT_PUBLIC_LOCAL_DOMAIN?: string;
  NODE_ENV?: string;
  /** Set by Vercel: "production" | "preview" | "development". Browser code reads NEXT_PUBLIC_VERCEL_ENV (Vercel exposes it when system variables are exposed). */
  VERCEL_ENV?: string;
}

function hostInDomain(host: string, domain: string): boolean {
  const bare = domain.replace(/^\./, "").toLowerCase();
  const h = host.toLowerCase().replace(/:\d+$/, "");
  return h === bare || h.endsWith(`.${bare}`);
}

/**
 * The cookie Domain that makes one login visible on every Beavle subdomain.
 *
 * 1. An explicit COOKIE_DOMAIN / NEXT_PUBLIC_COOKIE_DOMAIN always wins.
 * 2. Production: ".beavle.com", so account., app., idraw. ... all see the same cookie. Vercel preview deployments
 *    (*.vercel.app) get no Domain, because a browser rejects a cookie for a domain the page is not on.
 * 3. Local: ".<NEXT_PUBLIC_LOCAL_DOMAIN>" when that is set to something other than "localhost"; otherwise no Domain.
 *    Browsers refuse Domain=.localhost, so *.localhost cannot share a login.
 * If `host` is given (browser: location.hostname) and is outside the derived domain, no Domain is used, so the cookie still works.
 */
export function cookieDomain(env: CookieEnv = {}, host?: string): string | undefined {
  const explicit = (env.COOKIE_DOMAIN?.trim() || env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim()) || undefined;
  if (explicit) return explicit;

  let derived: string;
  if (env.NODE_ENV === "production") {
    if (env.VERCEL_ENV === "preview") return undefined;
    derived = `.${ROOT_DOMAIN}`;
  } else {
    const local = env.NEXT_PUBLIC_LOCAL_DOMAIN?.trim() || (LOCAL_DOMAIN !== "localhost" ? LOCAL_DOMAIN : "");
    if (!local || local === "localhost") return undefined;
    derived = `.${local}`;
  }
  if (host && !hostInDomain(host, derived)) return undefined;
  return derived;
}

export interface SessionCookieOptions {
  name: string;
  domain: string | undefined;
  path: "/";
  sameSite: "lax";
  secure: boolean;
}

/**
 * The single definition of how the session cookie is stored. The browser client, the server client and the
 * proxy all call this so they can never disagree about name, Domain, Path, SameSite or Secure.
 * (httpOnly is deliberately off: the browser client must read the session to refresh it.)
 */
export function sessionCookieOptions(env: CookieEnv = {}, host?: string): SessionCookieOptions {
  return {
    name: SESSION_COOKIE_NAME,
    domain: cookieDomain(env, host),
    path: "/",
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
  };
}
