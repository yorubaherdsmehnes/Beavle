// src/lib/supabase/client.ts
//
// Browser-side Supabase client, used from client components that need an
// auth-aware session (login page, AuthProvider, and anything reading
// through useUser()/useEntitlement()).
//
// Memoized as a module-level singleton. createBrowserClient() spins up its
// own GoTrueClient, auth state machine, storage listeners, refresh-token
// lock handling, and constructing a fresh one on every call (the previous
// behavior) was both wasteful and unsupported: Supabase's own client logs
// a "Multiple GoTrueClient instances detected" warning once more than one
// exists in the same browser context, which is exactly what was happening
// here with 4-6 call sites each invoking this function independently.
//
// Distinct from getSupabaseClient() in ./server.ts, which is a plain anon
// client used for insert-only writes (feedback, contact_requests) and
// carries no session/cookie handling.
//
// OFFLINE DEMO MODE, added:
// When NEXT_PUBLIC_MOCK_MODE=true, this returns a fake, localStorage-backed
// client (see ./mockSupabaseClient.ts) instead of a real Supabase
// connection, so the whole app can be clicked through with no network, no
// Supabase project, and no accounts. Every existing call site
// (getBrowserSupabaseClient().auth.getUser(), .from("table").select()...)
// keeps working unchanged, because the mock implements the same shape.
// Never set NEXT_PUBLIC_MOCK_MODE=true in a real deployment.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "./mockSupabaseClient";

const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

let cachedClient: SupabaseClient | null = null;
let cachedMockClient: ReturnType<typeof createMockSupabaseClient> | null = null;

export function getBrowserSupabaseClient(): SupabaseClient {
  if (MOCK_MODE) {
    if (!cachedMockClient) {
      cachedMockClient = createMockSupabaseClient();
      console.info(
        "%c[demo mode] Using the offline mock Supabase client, no network calls, no real accounts.",
        "color: #b87333; font-weight: bold;",
      );
    }
    // Shape-compatible with SupabaseClient for every call site in this app;
    // cast because it isn't the *real* class the real client is.
    return cachedMockClient as unknown as SupabaseClient;
  }

  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  cachedClient = createBrowserClient(url, anonKey);
  return cachedClient;
}

export const isSupabaseConfigured =
  process.env.NEXT_PUBLIC_MOCK_MODE === "true" ||
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
