"use client";
// Standalone LOC8d: there is no sign-in and no paywall. Every visitor is treated as the highest tier, so nothing in the
// engine, the exports or the PDFs is gated, and no promotional strips or sponsor credits are shown.
import type { UserTier } from "@/lib/entitlements/entitlements.types";

export interface AppUser { id: string; email?: string | null }
export interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  authError: string | null;
  isPro: boolean;
  tier: UserTier;
  role: null;
}

export function useUser(): AuthContextValue {
  return { user: null, loading: false, authError: null, isPro: true, tier: "waves_enterprise", role: null };
}

export async function refreshUserSession(): Promise<{ error: string | null }> {
  return { error: null };
}
