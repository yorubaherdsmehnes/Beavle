"use client";

// src/shared/HideIfAdFree.tsx
//
// Manifest §4 Step 5 — Ad threshold rename + rank checks.
//
// Replaces HideIfPro.tsx. Hides promotional/ad content for users at or
// above the websiteAds threshold (rank >= 1, any paid tier). Name
// reflects what the threshold actually means — "ad-free" — not the old
// tier label "Pro" which is now one of 6 tiers.
//
// AD_FREE_THRESHOLDS.websiteAds = 1: any paid subscription removes
// on-site promo banners/strips and the AdUnit.
//
// Call sites: replace <HideIfPro> with <HideIfAdFree> everywhere.
// HideIfPro.tsx is kept as a re-export shim (see that file) so any
// call site not yet updated still compiles.

import type { ReactNode } from "react";
import { useEntitlement } from "@/hooks/useEntitlement";
import { RANKED_TIERS, rankUnlocks } from "@/lib/entitlements/rankedTiers";
import type { UserTier } from "@/lib/entitlements/entitlements.types";

export const AD_FREE_THRESHOLDS = {
  /** rank >= 1: no on-site promo banners/strips (PromoBanner, PromoStripBanner, AdUnit) */
  websiteAds: 1,
  /** rank >= 4: no PDF sponsor credit/banner strip (drawSponsorCredit, drawAdBannerStrip) */
  pdfAds: 4,
} as const;

function tierRank(tier: UserTier): number {
  if (tier === "free") return 0;
  return RANKED_TIERS.find((t) => t.id === tier)?.rank ?? 0;
}

/** True if this tier is above the website ads threshold (rank >= 1). */
export function isWebsiteAdFree(tier: UserTier): boolean {
  return rankUnlocks(tierRank(tier), AD_FREE_THRESHOLDS.websiteAds);
}

/** True if this tier is above the PDF ads threshold (rank >= 4). */
export function isPdfAdFree(tier: UserTier): boolean {
  return rankUnlocks(tierRank(tier), AD_FREE_THRESHOLDS.pdfAds);
}

/** Hides children for users at rank >= 1 (any paid subscription).
 *  Use for: PromoBanner, PromoStripBanner, AdUnit. */
const HideIfAdFree = ({ children }: { children: ReactNode }) => {
  const { tier } = useEntitlement();
  if (isWebsiteAdFree(tier)) return null;
  return <>{children}</>;
};

export default HideIfAdFree;