
import pricingConstants from "@/config/constants/pricing.json";

export type RankedTierId =
  | "starter"
  | "enthusiast"
  | "pro"
  | "waves_basic"
  | "waves_team"
  | "waves_enterprise";

export interface RankedTier {
  id: RankedTierId;
  rank: number;
  priceNaira: number | null; // null = contact sales, not a checkout price
  displayName: string; // user-facing name, correct casing — don't derive from id
}

// Ordered strictly by rank, smallest to largest, on purpose — every
// tier's rank AND price (where priceNaira is non-null) must be strictly
// greater than the one before it, checked below at module load, same as
// bundlePricing.ts's assertBundlesAreMonotonicallyCheaper().
export const RANKED_TIERS: RankedTier[] =
  pricingConstants.rankedTiers as RankedTier[];

export function getRankedTier(id: RankedTierId): RankedTier {
  const tier = RANKED_TIERS.find((t) => t.id === id);
  if (!tier) throw new Error(`rankedTiers: unknown tier id "${id}"`);
  return tier;
}

export function getRankedTierByRank(rank: number): RankedTier {
  const tier = RANKED_TIERS.find((t) => t.rank === rank);
  if (!tier) throw new Error(`rankedTiers: no tier at rank ${rank}`);
  return tier;
}

/**
 * Manifest §2's unlock rule: WaVES tiers (rank >= 3) unlock everything
 * below them, including Enthusiast (rank 1) and Pro (rank 2). Pro
 * unlocks Enthusiast too, but NOT WaVES. In this strictly-linear model both
 * statements reduce to the same check — a user's rank must be >= the
 * rank being asked about — but this helper exists so call sites express
 * intent ("does this rank unlock that rank") rather than comparing raw
 * numbers inline everywhere.
 */
export function rankUnlocks(userRank: number, requiredRank: number): boolean {
  return userRank >= requiredRank;
}

/**
 * Entry page = ranks 0–2 (Starter, Enthusiast, Pro).
 * WaVES page = ranks 3–5 (Basic, Team, Enterprise).
 * Manifest §3: both pages read from RANKED_TIERS filtered by rank range,
 * no separate config per page.
 */
export const ENTRY_PAGE_TIERS: RankedTier[] = RANKED_TIERS.filter(
  (t) => t.rank >= 0 && t.rank <= 2,
);
export const WAVES_PAGE_TIERS: RankedTier[] = RANKED_TIERS.filter(
  (t) => t.rank >= 3 && t.rank <= 5,
);

// Invariant check, run once at module load (dev/test safety net, not a
// runtime guard on the hot path): ranks must be strictly increasing by
// array position, and price must be strictly increasing for every tier
// that has a real checkout price (null/contact-sales is exempt, it's
// intentionally not comparable to a naira amount).
(function assertRanksAreStrictlyIncreasing() {
  for (let i = 0; i < RANKED_TIERS.length; i++) {
    if (RANKED_TIERS[i].rank !== i) {
      throw new Error(
        `rankedTiers: "${RANKED_TIERS[i].id}" has rank ${RANKED_TIERS[i].rank}, ` +
          `expected ${i} — RANKED_TIERS must be ordered with no gaps`,
      );
    }
  }
  for (let i = 1; i < RANKED_TIERS.length; i++) {
    const prev = RANKED_TIERS[i - 1];
    const curr = RANKED_TIERS[i];
    if (prev.priceNaira !== null && curr.priceNaira !== null && curr.priceNaira <= prev.priceNaira) {
      throw new Error(
        `rankedTiers: "${curr.id}" (₦${curr.priceNaira}) is not strictly more ` +
          `expensive than "${prev.id}" (₦${prev.priceNaira}), pricing invariant violated`,
      );
    }
  }
})();
