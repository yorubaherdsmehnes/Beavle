import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sessionCookieOptions, type SessionCookieOptions } from "./cookie";

export interface CookieStoreLike {
  getAll(): Array<{ name: string; value: string }>;
  set?(name: string, value: string, options?: CookieOptions): void;
}

export interface AuthEnvConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  serviceRoleKey?: string;
  cookieDomain?: string;
  nodeEnv?: string;
}

function readPublicEnv(overrides?: AuthEnvConfig): {
  url: string;
  anonKey: string;
  cookieOptions: SessionCookieOptions;
} {
  const url =
    overrides?.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey =
    overrides?.supabaseAnonKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

  return {
    url,
    anonKey,
    cookieOptions: sessionCookieOptions({
      COOKIE_DOMAIN: overrides?.cookieDomain ?? process.env.COOKIE_DOMAIN,
      NEXT_PUBLIC_COOKIE_DOMAIN: process.env.NEXT_PUBLIC_COOKIE_DOMAIN,
      NEXT_PUBLIC_LOCAL_DOMAIN: process.env.NEXT_PUBLIC_LOCAL_DOMAIN,
      NODE_ENV: overrides?.nodeEnv ?? process.env.NODE_ENV,
      VERCEL_ENV: process.env.VERCEL_ENV,
    }),
  };
}

export function createServerSupabase(
  cookieStore: CookieStoreLike,
  overrides?: AuthEnvConfig,
) {
  const { url, anonKey, cookieOptions } = readPublicEnv(overrides);
  const { name: _cookieName, ...setOptions } = cookieOptions;
  void _cookieName;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Fill in .env.beavle at the repo root, run `npm run setup:env`, then restart.",
    );
  }

  return createServerClient(url, anonKey, {
    cookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        if (!cookieStore.set) {
          return;
        }
        for (const { name, value, options } of cookiesToSet) {
          try {
            cookieStore.set(name, value, {
              ...setOptions,
              ...options,
            });
          } catch {
            // Server Components may throw when mutating cookies; proxy/route handlers persist them.
          }
        }
      },
    },
  });
}

export function createAdminSupabase(
  overrides?: AuthEnvConfig,
): SupabaseClient {
  const url =
    overrides?.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceRoleKey =
    overrides?.serviceRoleKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  if (!url || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function getUser(cookieStore: CookieStoreLike, overrides?: AuthEnvConfig) {
  const supabase = createServerSupabase(cookieStore, overrides);
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    return { user: null, error };
  }
  return { user: data.user ?? null, error: null };
}
