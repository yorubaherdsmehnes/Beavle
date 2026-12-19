import type { RankedTierId } from "./rankedTiers";

/** "free" is the value for a visitor with no plan. */
export type UserTier = "free" | RankedTierId;

export interface AccessUser {
  signedIn: boolean;
  isPro: boolean;
  tier: UserTier;
  role: null;
  appRole: null;
}
