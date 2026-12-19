"use client";
// Standalone LOC8d: there is no sign-in and no paywall. Every visitor is treated as the highest tier, so nothing in the
// engine, the exports or the PDFs is gated, and no promotional strips or sponsor credits are shown.
import type { AuthContextValue } from "@/core/auth/AuthProvider";

export function useUser(): AuthContextValue {
  return { user: null, loading: false, authError: null, isPro: true, tier: "waves_enterprise", role: null };
}

export async function refreshUserSession(): Promise<{ error: string | null }> {
  return { error: null };
}
