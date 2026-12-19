"use client";

// src/core/access/useAppRole.ts
//
// Manifest 03, client-hook wrapper around getUserRole.ts's plain
// function. Split into its own file after the original combined version
// broke every server call site (getUserRole.ts's "use client" directive
// marked the WHOLE module client-only, including the plain function
// server code needed to call directly) -- see getUserRole.ts's header
// comment for the full explanation. This is the one file that actually
// needs "use client" (it uses React Query + useUser()); getUserRole.ts
// itself no longer does.
//
// One shared React Query cache entry per user, rather than every
// consumer (EngineSidebarNav, MobileEngineTabBar, EnginePageGate,
// NavigationRoot, AvatarMenu) running its own marketers/entitlements
// queries independently, same rationale as before this split.

import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/useUser";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { getUserRole, type UserRoleResult } from "./getUserRole";

export function useAppRole(): UserRoleResult & { loading: boolean } {
  const { user, loading: userLoading } = useUser();

  const query = useQuery({
    queryKey: ["app-role", user?.id],
    queryFn: () => getUserRole(getBrowserSupabaseClient(), user!.id),
    enabled: !userLoading && !!user,
  });

  return {
    role: query.data?.role ?? "standard",
    tier: query.data?.tier ?? "free",
    loading: userLoading || (!!user && query.isLoading),
  };
}