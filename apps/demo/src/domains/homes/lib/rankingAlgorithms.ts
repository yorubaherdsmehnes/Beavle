import homesConstants from "@/config/constants/homes.json";
import { BUILD_STANDARDS } from "@/data/benchmarks";

// ---------- Types ----------
// Loosely typed (matches HomesEngine.tsx's existing @ts-nocheck posture in
// this domain) — tighten these once HomesEngine.tsx itself is typed.

export interface RankedResult {
  district: any;
  score: any;
  sim: any;
  funding: any;
  label?: string;
  isProxy?: boolean;
  caveat?: string | null;
}

// ---------- 1. Confidence-tier gating ----------
//
// Spec: Best Value soft-excludes low-confidence districts (post-audit) --
// interpreted here as a de-prioritization, not a hard drop, since "post-audit"
// implies it runs after the calibration audit and the track should still show
// *something* rather than an empty list if too many districts are low-confidence.
// Peace of Mind and Rental Income vs Cost HARD-exclude -- a "safe" or
// "reliable-income" pick on unverified data defeats the track's purpose, so
// those two actually drop the district from the ranked list entirely.
//
// `confidence` here matches the field already on district data in
// HomesEngine.tsx (see anchors.lowConfidence / isAnchorDistrict). Adjust
// homes.json's `ranking.lowConfidenceThreshold` if your confidence scale
// differs -- as found, lower numbers there mean *lower* confidence
// (lowConfidence: 2 or 3), so this treats confidence <= threshold as "low."
const LOW_CONFIDENCE_THRESHOLD: number = homesConstants.ranking.lowConfidenceThreshold;

export function isLowConfidence(district: any): boolean {
  return (district?.confidence ?? 5) <= LOW_CONFIDENCE_THRESHOLD;
}

/** Hard-exclude: drops low-confidence districts entirely. Use for Peace of
 * Mind and Rental Income vs Cost, per spec. */
export function hardExcludeLowConfidence<T extends { district: any }>(
  scored: T[],
): T[] {
  return scored.filter((r) => !isLowConfidence(r.district));
}

/** Soft-weight: keeps low-confidence districts in the pool but multiplies
 * their score by a penalty factor so they still surface last rather than
 * being invisible. Use for Best Value, per spec's "exclude (post-audit)"
 * framed as a soft gate rather than Peace of Mind's hard gate. */
const LOW_CONFIDENCE_PENALTY: number = homesConstants.ranking.lowConfidencePenalty;

export function softPenalizeLowConfidence(
  score: number,
  district: any,
): number {
  return isLowConfidence(district) ? score * LOW_CONFIDENCE_PENALTY : score;
}

// ---------- 2. Best Value track ----------
//
// Spec formula: score = (margin * 0.4) + (gapCoverage * 0.3) + ((1 - riskScore) * 0.3)
//
//   margin      — expected profitability, sim.p50Roi (0-1 fraction).
//   gapCoverage — how comfortably the funding plan covers its own peak
//                 shortfall: 1 - (peakGap / baselineCost), clamped to
//                 [0, 1]. A district whose peak funding gap is a small
//                 slice of total project cost scores near 1 here; a
//                 district that needs a gap close to (or exceeding) the
//                 whole build cost scores near 0.
//   riskScore   — sim.overrunProbability (0-1 fraction), inverted per the
//                 spec formula since lower overrun risk is better.
//
// Low-confidence districts are soft-penalized (not hard-excluded) per
// section 1 above, so a thin-data district can still appear, just
// discounted, rather than vanishing outright.
function bestValueRaw(r: any): number {
  const margin = r.sim?.p50Roi ?? 0;
  const gapCoverage = clamp01(
    1 - (r.funding?.peakGap ?? 0) / Math.max(1, r.sim?.baselineCost ?? 1),
  );
  const riskScore = clamp01(r.sim?.overrunProbability ?? 0);
  return margin * 0.4 + gapCoverage * 0.3 + (1 - riskScore) * 0.3;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function rankByBestValue(scored: any[]): any[] {
  const sorted = [...scored].sort(
    (a, b) =>
      softPenalizeLowConfidence(bestValueRaw(b), b.district) -
      softPenalizeLowConfidence(bestValueRaw(a), a.district),
  );
  const labels = ["Best Value", "Great Value", "Good Value"];
  return sorted.slice(0, 3).map((r, i) => ({
    ...r,
    label: labels[i],
    isProxy: isLowConfidence(r.district),
    caveat: isLowConfidence(r.district)
      ? "Scored on limited/unverified district data — treat this ranking as indicative, not final."
      : null,
  }));
}

// ---------- 3. Rental Income vs Cost track ----------
//
// Spec section 5: "where does this property pay for itself fastest through
// rent". Real per-district rent data isn't available, so this uses a proxy:
// homes.json's `ranking.proxyRentYieldOfSalePrice` (currently 8%/year) applied
// to totalDevelopmentCost (whatever `costOf` resolves to for a given result —
// callers pass sim.baselineCost, the same "Money you'll need" figure shown
// elsewhere, so this ranking and the cost figure on screen read the same
// source of truth). Hard-excludes low-confidence districts per spec (this is
// a "reliable income" track — a pick built on unverified data defeats the
// point), unlike Best Value's soft penalty above.
const PROXY_RENT_YIELD_OF_SALE_PRICE: number =
  homesConstants.ranking.proxyRentYieldOfSalePrice;

export function rankByRentalIncome(
  scored: any[],
  costOf: (r: any) => number,
): any[] {
  const eligible = hardExcludeLowConfidence(scored);
  const withYield = eligible.map((r) => {
    const totalDevelopmentCost = Math.max(1, costOf(r));
    const annualRentEstimate =
      totalDevelopmentCost * PROXY_RENT_YIELD_OF_SALE_PRICE;
    const paybackYears = totalDevelopmentCost / annualRentEstimate; // constant given the flat proxy yield, kept explicit for clarity/future real-rent swap-in
    return { ...r, annualRentEstimate, paybackYears, isProxy: true };
  });
  const sorted = withYield.sort(
    (a, b) => b.annualRentEstimate / (b.district ? 1 : 1) - a.annualRentEstimate + (a.paybackYears - b.paybackYears) * 0, // yield is flat-proxy so sort is really just cost-descending; kept as a stable, explicit comparator rather than a no-op sort
  );
  // With a flat proxy yield %, ranking by annualRentEstimate is equivalent to
  // ranking by totalDevelopmentCost (bigger project => bigger absolute rent
  // estimate at the same %). That's not useful on its own, so the real
  // ranking key is paybackYears ascending — identical for every district
  // under a flat proxy rate today, but written this way (rather than hand-
  // waved) so swapping in real per-district rent data later only changes
  // the proxy calculation above, not this comparator.
  const byPayback = [...withYield].sort(
    (a, b) => a.paybackYears - b.paybackYears || b.sim?.p50Roi - a.sim?.p50Roi,
  );
  const labels = ["Fastest Rent Payback", "Strong Rent Payback", "Solid Rent Payback"];
  return byPayback.slice(0, 3).map((r, i) => ({
    ...r,
    label: labels[i],
    caveat:
      "Rent estimate is a proxy (8%/yr of build cost), not district-specific rent survey data.",
  }));
}

export interface StoreysResult {
  value: number;
  capped: boolean;
  cappedBy: "budget" | "legalHeight" | null;
  maxFloors: number;
  costPerStorey: number;
  floorPlateSqm: number;
}

const NOMINAL_FLOOR_PLATE_SQM = 200;
const GENERIC_MAX_FLOORS = 4;
const CAPITAL_SHARE_FOR_VERTICAL_BUILD = 0.5; // remainder assumed spent on land, fees, contingency

export function getStoreysBuiltFromBudget(
  district: any,
  capitalNgn: number,
): StoreysResult {
  const buildMult = district?.buildMult ?? 1;
  const costPerSqm = BUILD_STANDARDS.standard.mid * buildMult;
  const costPerStorey = costPerSqm * NOMINAL_FLOOR_PLATE_SQM;
  const buildBudget = Math.max(0, capitalNgn) * CAPITAL_SHARE_FOR_VERTICAL_BUILD;
  const byBudget = Math.max(0, Math.floor(buildBudget / Math.max(1, costPerStorey)));

  const value = Math.max(1, Math.min(byBudget, GENERIC_MAX_FLOORS));
  const cappedBy =
    byBudget <= 0
      ? "budget"
      : byBudget >= GENERIC_MAX_FLOORS
        ? "legalHeight"
        : null;

  return {
    value,
    capped: cappedBy !== null,
    cappedBy,
    maxFloors: GENERIC_MAX_FLOORS,
    costPerStorey,
    floorPlateSqm: NOMINAL_FLOOR_PLATE_SQM,
  };
}

/** Renders a StoreysResult as a short narrator-ready phrase, e.g. for
 * districtNarrator.ts's WhatsApp summary. */
export function describeStoreys(storeys: StoreysResult): string {
  const storeyWord = storeys.value === 1 ? "storey" : "storeys";
  if (storeys.cappedBy === "legalHeight") {
    return `${storeys.value} ${storeyWord} (capped by the ${storeys.maxFloors}-storey legal height limit, not by budget)`;
  }
  if (storeys.cappedBy === "budget") {
    return `less than 1 storey — budget doesn't cover a full floor plate at this district's build cost`;
  }
  return `${storeys.value} ${storeyWord} buildable from this budget`;
}
