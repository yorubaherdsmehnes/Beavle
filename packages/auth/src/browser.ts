import { createBrowserClient } from "@supabase/ssr";
import { sessionCookieOptions } from "./cookie";

/** Browser Supabase client with the shared cross-subdomain cookie. Safe for client components. */
export function createBrowserSupabase(overrides?: {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  cookieDomain?: string;
}) {
  const url = overrides?.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey =
    overrides?.supabaseAnonKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  // Each process.env.NEXT_PUBLIC_* below must stay a literal reference so Next inlines it into the browser bundle.
  const cookieOptions = sessionCookieOptions(
    {
      COOKIE_DOMAIN: overrides?.cookieDomain,
      NEXT_PUBLIC_COOKIE_DOMAIN: process.env.NEXT_PUBLIC_COOKIE_DOMAIN,
      NEXT_PUBLIC_LOCAL_DOMAIN: process.env.NEXT_PUBLIC_LOCAL_DOMAIN,
      NODE_ENV: process.env.NODE_ENV,
      VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
    },
    typeof window !== "undefined" ? window.location.hostname : undefined,
  );
  return createBrowserClient(url, anonKey, { cookieOptions });
}
