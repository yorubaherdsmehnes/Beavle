// Tier ranks only. LOC8d has no sign-in and no checkout, so no prices or billing rules live here.
export type RankedTierId = "starter" | "enthusiast" | "pro" | "waves_basic" | "waves_team" | "waves_enterprise";

export interface RankedTier {
  id: RankedTierId;
  rank: number;
}

export const RANKED_TIERS: RankedTier[] = [
  { id: "starter", rank: 0 },
  { id: "enthusiast", rank: 1 },
  { id: "pro", rank: 2 },
  { id: "waves_basic", rank: 3 },
  { id: "waves_team", rank: 4 },
  { id: "waves_enterprise", rank: 5 },
];

export function getRankedTier(id: RankedTierId): RankedTier {
  const tier = RANKED_TIERS.find((t) => t.id === id);
  if (!tier) throw new Error(`rankedTiers: unknown tier id "${id}"`);
  return tier;
}

/** True when a user's rank is at or above the rank being asked about. */
export function rankUnlocks(userRank: number, requiredRank: number): boolean {
  return userRank >= requiredRank;
}
