"use client";

// src/core/auth/AuthProvider.tsx
//
// Shares one auth session across the whole app via context, so every
// consumer (useUser(), useEntitlement(), useUserRole(), etc.) reads from
// a single supabase.auth.getUser() + onAuthStateChange() pair instead of
// each firing its own.
//
// isPro/role claims: these come from the JWT's app_metadata.is_pro /
// app_metadata.role, written by the custom_access_token_hook Postgres
// function (see supabase/migrations/20260721000000_custom_access_token_hook.sql).
//
// IMPORTANT: these claims are read by decoding session.access_token
// directly, NOT from user.app_metadata. supabase.auth.getUser() and
// onAuthStateChange() return a `user` object that reflects the stored
// auth.users record (a separate round trip to GoTrue's user store), and
// that record's app_metadata is only ever the provider/providers info
// Supabase manages itself (e.g. { provider: "email", providers: [...] }).
// The custom access token hook only modifies the outgoing signed JWT at
// issuance time, it never writes back to auth.users, so is_pro/role
// only ever exist inside the encoded access_token string. Reading them
// off `user.app_metadata` will silently and permanently return nothing,
// even when the hook is enabled and running successfully.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import type { UserTier } from "@/lib/entitlements/entitlements.types";
import { readClaims, type DecodedClaims } from "./readClaims";

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** Set when the initial session check itself couldn't reach Supabase
   *  (network/DNS/CORS/paused project), distinct from "not logged in". */
  authError: string | null;
  /** Decoded from the current session's access_token JWT payload
   *  (app_metadata.is_pro), written by the custom_access_token_hook
   *  Postgres function. Falls back to false if the claim isn't present
   *  yet (hook not enabled, or a pre-hook token that hasn't refreshed).
   *  Kept alongside `tier` (not replaced by it) so every existing
   *  isPro-based check in the app keeps working unchanged, Item 24's
   *  acceptance criteria requires no regression here. New code should
   *  prefer rank checks via rankUnlocks() for new access logic. */
  isPro: boolean;
  /** Item 24, Entitlement Tier Model. Decoded from the same JWT payload
   *  (app_metadata.tier). Falls back to "free" if the claim isn't present
   *  yet (hook not enabled, or a pre-hook token that hasn't refreshed) —
   *  same fallback posture as isPro defaulting to false. */
  tier: UserTier;
  /** Decoded from the same JWT payload (app_metadata.role). Falls back
   *  to null if the claim isn't present yet. */
  role: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Only warn once per page load, not once per getUser()/onAuthStateChange
// firing, this is expected during rollout (hook not enabled yet in this
// project, or a user's token predates the hook and hasn't refreshed) and
// shouldn't spam the console every time auth state resolves.
let hasWarnedMissingClaims = false;

/** Client-side wrapper around the shared readClaims(): same decode, plus
 *  the dev-facing console warning, which only makes sense to log from the
 *  browser (AuthHydrator.tsx's server-side call doesn't need or want it). */
function readClaimsWithWarning(session: Session | null): DecodedClaims {
  const claims = readClaims(session);
  if (session && !hasWarnedMissingClaims) {
    // readClaims() already defaults missing claims to isPro:false/tier:
    // "free"/role:null, so there's no separate "hasIsPro" flag to check
    // here, if this ever fires spuriously for a real pro/enterprise
    // user, that means the hook itself isn't attaching claims, which is
    // the scenario this warning exists to surface.
    if (claims.tier === "free" && claims.role === null) {
      hasWarnedMissingClaims = true;
      console.warn(
        "AuthProvider: JWT may be missing is_pro/tier/role app_metadata " +
          "claims (or this user genuinely is free-tier with no role). " +
          "Falling back to isPro: false, tier: 'free', role: null. " +
          "Expected if the custom_access_token_hook isn't enabled yet in " +
          "Supabase Dashboard → Authentication → Hooks, or if this " +
          "session's token predates the hook and hasn't refreshed.",
      );
    }
  }
  return claims;
}

export function AuthProvider({
  children,
  initialUser = null,
  initialClaims,
}: {
  children: ReactNode;
  // Server-read from cookies (see AuthHydrator in layout.tsx) so the very
  // first client render already knows who's logged in instead of starting
  // blank and waiting on a client-side network round trip to Supabase.
  // This is optimistic: it's what the cookie said at request time, and
  // the getUser() call below still runs to silently confirm/correct it
  // (e.g. a session revoked server-side since the cookie was set).
  initialUser?: User | null;
  initialClaims?: { isPro: boolean; tier: UserTier; role: string | null };
}) {
  const [user, setUser] = useState<User | null>(initialUser);
  // Only block on the network round trip when we have no server-provided
  // starting point at all (e.g. mock mode, or a route that skipped the
  // server hydration step). If initialUser/initialClaims came in, we
  // already have something correct enough to render immediately, and
  // getUser() below reconciles it in the background instead of gating
  // first paint.
  const [loading, setLoading] = useState(initialUser === null && !initialClaims);
  const [authError, setAuthError] = useState<string | null>(null);
  const [claims, setClaims] = useState<{
    isPro: boolean;
    tier: UserTier;
    role: string | null;
  }>(initialClaims ?? { isPro: false, tier: "free", role: null });

  useEffect(() => {
    // Sign-in is optional: a missing/unreachable Supabase config just means anonymous.
    let supabase: ReturnType<typeof getBrowserSupabaseClient>;
    try {
      supabase = getBrowserSupabaseClient();
    } catch (err) {
      console.warn("AuthProvider: Supabase not configured, continuing signed out.", err);
      setUser(null);
      setClaims({ isPro: false, tier: "free", role: null });
      setLoading(false);
      return;
    }
    let isMounted = true;

    supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!isMounted) return;
        // "Auth session missing!" just means no one is logged in yet (no
        // access/refresh token in local storage), expected for anonymous
        // visitors, not a real failure. Only genuine errors (bad project
        // URL/key, revoked/orphaned session, etc.) should surface as
        // authError so the UI doesn't show a false "something went wrong".
        if (error && error.message !== "Auth session missing!") {
          console.error("AuthProvider: getUser() failed:", error.message);
          setAuthError(error.message);
        }
        setUser(data.user ?? null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        // A fetch-level failure (network/DNS/CORS/paused project) rejects
        // rather than resolving with {error}, without this it's an
        // unhandled rejection.
        if (!isMounted) return;
        const message =
          err instanceof Error ? err.message : "Failed to reach Supabase.";
        console.error("AuthProvider: getUser() threw:", err);
        setAuthError(message);
        setUser(null);
        setClaims({ isPro: false, tier: "free", role: null });
        setLoading(false);
      });

    // getSession() gives us the actual JWT (access_token) the claims live
    // in, getUser() above only gives us the stored user record, which
    // never carries is_pro/role (see the module comment at the top of
    // this file for why). Read it once up front so claims are correct on
    // first paint, not just after the first onAuthStateChange fires.
    supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return;
      setClaims(readClaimsWithWarning(data.session ?? null));
    });

    // Re-read claims on every auth state change too, not just the
    // initial load, a token refresh (e.g. after useUserRole()'s
    // refreshSession() call, or the JWT's natural hourly refresh) is
    // exactly when is_pro/role would change, so this is the point that
    // must pick up the new values, not just first mount. Note this
    // callback receives `session` directly, which is what we decode —
    // session.user is only used to keep `user` in sync.
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!isMounted) return;
        setUser(session?.user ?? null);
        setClaims(readClaimsWithWarning(session ?? null));
        setLoading(false);
      },
    );

    return () => {
      isMounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  // Memoized so consumers that only care about a subset of the value (or
  // that depend on the whole object) don't re-fire on every render of
  // every component that happens to read the context.
  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      isPro: claims.isPro,
      tier: claims.tier,
      role: claims.role,
    }),
    [user, loading, authError, claims],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuthContext must be used within an AuthProvider");
  }
  return ctx;
}