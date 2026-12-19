"use client";
// LOC8d has no accounts, so there is nothing to look up. Every visitor is on the top tier (see useUser.ts).
import { useUser } from "./useUser";
import type { AccessUser, UserTier } from "@/lib/entitlements/entitlements.types";

export function useEntitlement(): { isPro: boolean; tier: UserTier; loading: boolean } {
  const { isPro, tier, loading } = useUser();
  return { isPro, tier, loading };
}

export function useAccessUser(): AccessUser & { loading: boolean } {
  const { user, isPro, tier, loading } = useUser();
  return { signedIn: !!user, isPro, tier, role: null, appRole: null, loading };
}
