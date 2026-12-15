"use client";
// LOC8d demo: no sign-in. Every visitor is an anonymous, free-tier user.
import type { AuthContextValue } from "@/core/auth/AuthProvider";

export function useUser(): AuthContextValue {
  return { user: null, loading: false, authError: null, isPro: false, tier: "free", role: null };
}

export async function refreshUserSession(): Promise<{ error: string | null }> {
  return { error: null };
}
