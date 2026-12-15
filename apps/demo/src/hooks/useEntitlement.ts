"use client";

// src/hooks/useEntitlement.ts
//
// isPro now comes straight off the JWT's app_metadata.is_pro claim
// (written by the custom_access_token_hook Postgres function, see
// supabase/migrations/20260721000000_custom_access_token_hook.sql), via
// AuthProvider/useUser(). This hook no longer runs its own
// `supabase.from("entitlements").select(...)` query just to answer "is
// this user PRO right now", that's a single getUser() call away.
//
// `entitlement` (the full row, plan, source, expires_at) is still
// fetched here, but only for the one place that actually displays it
// (PlanSummary.tsx, via `grep -rn "useEntitlement()" src`), and only
// once the JWT already says the user is PRO (no point querying details
// for a free user). It's a React Query call now instead of its own
// useState/useEffect, so navigating away from Account and back within
// the cache's staleTime window doesn't re-fire it, and multiple
// components calling useEntitlement() in the same tree share one
// in-flight request instead of each firing their own.
//
// Manifest 08: added refreshEntitlement(). Previously the only way
// isPro/tier picked up a DB-side change (e.g. an admin approving a
// manual student verification) was the JWT's own natural refresh, up
// to an hour later, or a full sign-out/sign-in. refreshEntitlement()
// does both halves of "make this hook reflect the new DB state right
// now": refreshUserSession() gets a fresh access_token (so isPro/tier
// update), and invalidating the "entitlement-detail" query gets the
// full row (plan/expiry) re-fetched too, instead of quietly serving a
// stale cached copy for the rest of its staleTime window. Called by
// useStudentVerification.ts the moment it learns (via polling or the
// mount-time resume check) that a pending verification has been
// decided.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { useUser, refreshUserSession } from "./useUser";
import { useUserRole } from "./useUserHooks";
import { useAppRole } from "@/core/access/useAppRole";
import type { AccessUser } from "@/core/access/canAccessEngine";
import {
  isEntitlementLive,
  type EntitlementRow,
  type UserTier,
} from "@/lib/entitlements/entitlements.types";

interface UseEntitlementResult {
  /** True if the JWT's app_metadata.is_pro claim is true. */
  isPro: boolean;
  /** Item 24, Entitlement Tier Model. The JWT's app_metadata.tier claim
   *  ("free" | "pro" | "enterprise"). Prefer this over isPro for any new
   *  code that needs to distinguish pro from enterprise; isPro stays
   *  around unchanged for existing call sites. */
  tier: UserTier;
  /** True while the auth user is still loading, or (only when isPro)
   *  while the full entitlement row is still being fetched for display. */
  loading: boolean;
  /** The live entitlement row, if any, used for showing plan/expiry
   *  details in PlanSummary.tsx. Only fetched when isPro is true. */
  entitlement: EntitlementRow | null;
  /** Manifest 08: forces isPro/tier (and, if applicable, `entitlement`)
   *  to reflect the current DB state right now, instead of waiting on
   *  the JWT's natural refresh. Safe to call speculatively, e.g. right
   *  after learning a verification was decided, whether it was approved
   *  or rejected, it just re-syncs to whatever is actually true. */
  refreshEntitlement: () => Promise<void>;
}

export function useEntitlement(): UseEntitlementResult {
  const { user, loading: userLoading, isPro, tier } = useUser();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ["entitlement-detail", user?.id],
    queryFn: async () => {
      const supabase = getBrowserSupabaseClient();
      const { data, error } = await supabase
        .from("entitlements")
        .select("*")
        .eq("user_id", user!.id)
        .eq("status", "active");

      if (error) {
        console.error("Failed to load entitlement detail:", {
          message: error.message,
          code: error.code,
          details: error.details,
        });
        return null;
      }

      const rows = (data ?? []) as EntitlementRow[];
      return rows.find(isEntitlementLive) ?? null;
    },
    // Only fetch the detail row once we know (from the JWT) that the
    // user is actually PRO, a free user has nothing to show here.
    enabled: !userLoading && !!user && isPro,
  });

  const refreshEntitlement = async () => {
    const { error } = await refreshUserSession();
    if (error) {
      // Claim refresh failed (network blip, expired refresh token,
      // etc.), still worth trying the detail-row refetch below in
      // case the JWT was already current and only the row was stale.
      console.error("useEntitlement: refreshEntitlement() session refresh failed:", error);
    }
    if (user?.id) {
      await queryClient.invalidateQueries({ queryKey: ["entitlement-detail", user.id] });
    }
  };

  return {
    isPro,
    tier,
    loading: userLoading || (isPro && detailQuery.isLoading),
    entitlement: detailQuery.data ?? null,
    refreshEntitlement,
  };
}

/**
 * Composes useUser + useEntitlement + useUserRole into the single
 * AccessUser shape canAccessEngine.ts's functions expect, so call sites
 * (Home.tsx, ViabilityEngine.tsx, RiskEngine.tsx, CompletionButton.tsx)
 * don't each have to assemble it themselves.
 *
 * isPro and role now both come off the same JWT claims (via useUser()),
 * so, unlike before the JWT-claims migration, neither has its own
 * independent loading state anymore. useUserRole() still has its own
 * `loading` because it's a client-only concept for signed-out users
 * (sessionStorage) that doesn't come from the JWT in that case; for a
 * signed-in user its role is already sitting in context alongside
 * isPro, so this composition is just userLoading || roleLoading now,
 * not three separate queries racing each other.
 */
export function useAccessUser(): AccessUser & { loading: boolean } {
  const { user, loading: userLoading, isPro, tier } = useUser();
  const { role, loading: roleLoading } = useUserRole();
  // Manifest 03: appRole (marketer/student/standard/enterprise) is a
  // separate DB-backed lookup from `role` above (realtor/developer/
  // neither, off the JWT) -- two genuinely different concepts that just
  // happen to both be called "role" in their own files. Composed here
  // rather than requiring every canAccessEngine() call site to also call
  // useAppRole() itself.
  const { role: appRole, loading: appRoleLoading } = useAppRole();

  return {
    signedIn: !!user,
    isPro,
    tier,
    role,
    appRole,
    loading: userLoading || roleLoading || appRoleLoading,
  };
}