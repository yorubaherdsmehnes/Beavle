// src/lib/entitlements/entitlements.types.ts
//
// Domain types for the `entitlements` table plus the small set of helpers
// (isEntitlementLive, getHighestLiveTier) that every access-check call
// site shares. isStudentAccessSource() was removed in the manifest §6
// final cleanup pass — its only two callers (getUserRole.ts's student
// branch, useStudentAccess.ts) were both removed/rewritten.
//
// Manifest §2/§7 Step 1 — Rank model core.
//
// UserTier is now the 7-value union of all ranked tier ids plus "free"
// (the derived "no live row" value, never stored in the DB). This replaces
// the old "free" | "pro" | "enterprise" shape everywhere. All consumers
// that used to branch on "pro" / "enterprise" must migrate to rank checks
// via RANKED_TIERS — see canAccessEngine.tsx for the access-check
// migration, readClaims.ts for the JWT decode migration.
//
// getHighestLiveTier() now returns the actual RankedTierId (or "free"),
// not the collapsed 3-value UserTier. The transitional shim is gone.

import { RANKED_TIERS, type RankedTierId } from "./rankedTiers";

/** entitlements.source — latest is 20260726000004_entitlements_add_nysc_source.sql */
export type EntitlementSource =
  | "flutterwave"
  | "paystack"
  | "comp"
  | "student"
  | "nysc";

export type EntitlementPlan = "monthly" | "yearly" | "comp";
export type EntitlementStatus = "active" | "canceled" | "expired";

export type LegacyEntitlementTier = "begin" | "homes_pro" | "enterprise";
export type EntitlementTier = LegacyEntitlementTier | RankedTierId;

/** A user's effective tier. "free" = no live row; all others map 1:1 to
 *  RankedTierId. This is what readClaims, AuthProvider, canAccessEngine,
 *  and getUserRole all work with after this migration. */
export type UserTier = "free" | RankedTierId;

/** Two-way access group, returned by getUserRole.ts / useAppRole().
 *
 *  Manifest §6 — Marketer & student/NYSC removal, final step. Marketer
 *  and student were removed from this union now that every consumer
 *  (routes, components, the marketers-table lookup in getUserRole.ts,
 *  the appRole cap in canAccessEngine.tsx) has been deleted or rewritten
 *  to stop branching on them. Every user is now just one of the linear
 *  ranked tiers — "enterprise" here means "rank >= waves_basic (3)", not
 *  the old marketer/student role concept. */
export type AccessGroup = "standard" | "enterprise";

/** A row from the `entitlements` table. */
export interface EntitlementRow {
  id: string;
  user_id: string;
  source: EntitlementSource;
  plan: EntitlementPlan;
  tier: EntitlementTier;
  status: EntitlementStatus;
  expires_at: string | null;
  granted_by: string | null;
  tx_ref?: string | null;
  created_at?: string;
}

/** True if this row is currently in force. */
export function isEntitlementLive(row: EntitlementRow): boolean {
  if (row.status !== "active") return false;
  if (!row.expires_at) return true;
  return new Date(row.expires_at).getTime() > Date.now();
}

/** Maps a legacy DB tier value to the ranked id it now stands for, or
 *  returns the value unchanged when it is already a ranked id. */
export function canonicalTierId(tier: EntitlementTier): RankedTierId {
  switch (tier) {
    case "enterprise":
      return "waves_enterprise";
    case "begin":
      return "enthusiast";
    case "homes_pro":
      return "pro";
    default:
      return tier;
  }
}

/** Resolves a raw DB tier value (legacy or ranked) to the rank number
 *  RANKED_TIERS assigns it. Returns 0 for "free"/unknown. */
function resolveRank(tier: EntitlementTier): number {
  const id = canonicalTierId(tier);
  return RANKED_TIERS.find((t) => t.id === id)?.rank ?? 0;
}

export function getHighestLiveTier(rows: EntitlementRow[]): UserTier {
  const liveRows = rows.filter(isEntitlementLive);
  if (liveRows.length === 0) return "free";

  let highestRank = 0;
  let highestId: RankedTierId = "starter";

  for (const row of liveRows) {
    const rank = resolveRank(row.tier);
    if (rank > highestRank) {
      highestRank = rank;
      // Legacy values map to the canonical RankedTierId so callers
      // always get a real id, never an old string.
      highestId = canonicalTierId(row.tier);
    }
  }

  return highestRank === 0 ? "free" : highestId;
}