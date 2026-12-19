// src/core/access/getUserRole.ts
//
// Manifest §2/§7 Step 1 — Rank model core.
//
// getUserRole() now returns the real UserTier from getHighestLiveTier()
// (a RankedTierId or "free"), not the old collapsed 3-value shape.
// The AccessGroup derivation at the bottom maps the new tier ids:
// any rank >= 3 (waves_basic and above) maps to "enterprise" group,
// everything else with a live row maps to "standard".
//
// Manifest §6 final cleanup: the marketer/student branches are gone.
// AccessGroup is just "standard" | "enterprise" now (entitlements.types.ts),
// so the `marketers` table lookup and isStudentAccessSource() check that
// used to short-circuit into those roles are removed too — they're
// unreachable now that the type they fed into no longer exists. Marketer
// and Student are reached directly via /marketer/profile and
// /student/profile now, not via this role/routing gate.

import { reportError } from "@/lib/errors/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getHighestLiveTier,
  type AccessGroup,
  type EntitlementRow,
  type UserTier,
} from "@/lib/entitlements/entitlements.types";
import { RANKED_TIERS } from "@/lib/entitlements/rankedTiers";

export type { AccessGroup };

export interface UserRoleResult {
  role: AccessGroup;
  tier: UserTier;
}

export async function getUserRole(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserRoleResult> {
  const { data, error } = await supabase.from("entitlements").select("*").eq("user_id", userId);

  if (error) {
    reportError(error, "core/access/getUserRole");
  }

  const rows = (data as EntitlementRow[] | null) ?? [];
  const tier = getHighestLiveTier(rows);

  // AccessGroup for standard/enterprise users: WaVES tiers (rank >= 3)
  // map to "enterprise" group; everything below (including free) is "standard".
  const rank =
    tier === "free"
      ? 0
      : (RANKED_TIERS.find((t) => t.id === tier)?.rank ?? 0);

  return { role: rank >= 3 ? "enterprise" : "standard", tier };
}