import {
  BUILD_STANDARDS,
  MARKET_SEGMENTS,
  BUILDING_CATEGORIES,
  getEnclaveNearness,
  type BuildStandardKey,
  type MarketSegmentKey,
  type BuildingCategoryKey,
} from '@/data/benchmarks';

// DATA SOURCE: the HOMES+WaVES API (src/lib/domain-data fills LOCATIONS in place before render).

/**
 * Static reference data, Admin-managed, read-only for users.
 * Source: NPVI-2026.
 */

export type Absorption = 'Slow' | 'Moderate' | 'Fast';

export interface Location {
  name: string;
  saleSqmLo: number;
  saleSqmMid: number;
  saleSqmHi: number;
  rentYield: [number, number];
  /** Internal cost multiplier, never shown in UI. */
  buildMult: number;
  absorption: Absorption;
  priceGrowth: number;
  city: string;
}

export type LocationKey =
  // ── LAGOS ────────────────────────────────────────────────────────
  | 'ikoyi' | 'vi' | 'lekki1' | 'lekki2' | 'ajah' | 'surulere' 
  | 'yaba' | 'magodo' | 'ikeja_gra' | 'ikeja' | 'apapa' | 'gbagada' 
  | 'ilupeju' | 'anthony' | 'maryland' | 'ogba' | 'ojodu' | 'isolo' 
  | 'festac' | 'amuwo' | 'ikorodu' | 'epe' | 'badagry' | 'ketu' 
  | 'satellite_town_lagos' | 'banana_island'
  
  // ── ABUJA / FCT ──────────────────────────────────────────────────
  | 'maitama' | 'asokoro' | 'wuse2' | 'guzape' | 'gwarinpa' 
  | 'lifecamp' | 'kado' | 'wuse1' | 'garki' | 'garki2' | 'cbd' 
  | 'jabi' | 'utako' | 'wuye' | 'gudu' | 'apo' | 'games_village' 
  | 'katampe_ext' | 'dawaki' | 'dakwo' | 'jahi' | 'mabushi' 
  | 'gaduwa' | 'lokogoma' | 'kubwa' | 'lugbe_airport_road'
  
  // ── PORT HARCOURT ────────────────────────────────────────────────
  | 'gra_ph' | 'trans' | 'rumuola'
  
  // ── IBADAN ───────────────────────────────────────────────────────
  | 'ibadan_gra' | 'bodija' | 'oluyole'
  
  // ── KANO ─────────────────────────────────────────────────────────
  | 'kano_gra' | 'nassarawa' | 'sharada'
  
  // ── KADUNA ───────────────────────────────────────────────────────
  | 'kaduna_gra' | 'barnawa' | 'malali'
  
  // ── OTHER STATES ─────────────────────────────────────────────────
  | 'ogun' | 'oyo_state' | 'enugu' | 'anambra' | 'delta' | 'edo' 
  | 'plateau' | 'benue' | 'nasarawa' | 'niger' | 'kogi' | 'kwara' 
  | 'other';

export const LOCATIONS: Record<LocationKey, Location> =
  {} as Record<LocationKey, Location>; // filled in place from the HOMES+WaVES API (src/lib/domain-data)

export interface BuildRateResult {
  suggested: number;
  lo: number;
  hi: number;
}

/**
 * Build rate calculator: location multiplier × either
 *  - a non-residential building category's national baseline (when categoryKey
 *    is set to something other than 'residential'), or
 *  - the residential spec-tier benchmark (BUILD_STANDARDS), otherwise.
 * ₦/m².
 */
export function getBuildRate(
  locKey: LocationKey,
  stdKey: BuildStandardKey,
  categoryKey: BuildingCategoryKey = 'residential',
): BuildRateResult {
  const loc = LOCATIONS[locKey];
  if (!loc) return { suggested: 500000, lo: 400000, hi: 600000 };

  if (categoryKey && categoryKey !== 'residential') {
    const cat = BUILDING_CATEGORIES[categoryKey];
    if (cat && cat.mid !== undefined && cat.lo !== undefined && cat.hi !== undefined) {
      return {
        suggested: Math.round((cat.mid * loc.buildMult) / 1000) * 1000,
        lo: Math.round((cat.lo * loc.buildMult) / 1000) * 1000,
        hi: Math.round((cat.hi * loc.buildMult) / 1000) * 1000,
      };
    }
  }

  const std = BUILD_STANDARDS[stdKey];
  if (!std) return { suggested: 500000, lo: 400000, hi: 600000 };
  return {
    suggested: Math.round((std.mid * loc.buildMult) / 1000) * 1000,
    lo: Math.round((std.lo * loc.buildMult) / 1000) * 1000,
    hi: Math.round((std.hi * loc.buildMult) / 1000) * 1000,
  };
}

export interface NpviResult {
  lo: number;
  mid: number;
  hi: number;
}

/**
 * NPVI: expected sale price per m² for a location × market segment combination.
 * Blends the location range with the segment range (60/40 weight, location anchors more).
 */
export function getNPVI(locKey: LocationKey, segKey: MarketSegmentKey): NpviResult {
  const loc = LOCATIONS[locKey];
  const seg = MARKET_SEGMENTS[segKey];
  if (!loc || !seg) return { lo: 700000, mid: 950000, hi: 1200000 };
  return {
    lo: Math.round((loc.saleSqmLo * 0.6 + seg.saleLo * 0.4) / 1000) * 1000,
    mid: Math.round((loc.saleSqmMid * 0.6 + seg.saleMid * 0.4) / 1000) * 1000,
    hi: Math.round((loc.saleSqmHi * 0.6 + seg.saleHi * 0.4) / 1000) * 1000,
  };
}

/**
 * Ranks the 4 market segments by how close their sale-price band sits to
 * this location's own observed price band, and returns the 2 closest keys.
 * This is what a location can realistically support on average, e.g. a
 * location with a low price band ranks affordable/standard closest, not
 * luxury, even though luxury is a valid segment elsewhere.
 */
export function getRecommendedSegments(locKey: LocationKey): MarketSegmentKey[] {
  const loc = LOCATIONS[locKey];
  if (!loc) return ["affordable", "standard"];
  return (Object.entries(MARKET_SEGMENTS) as [MarketSegmentKey, (typeof MARKET_SEGMENTS)[MarketSegmentKey]][])
    .map(([key, seg]) => ({ key, dist: Math.abs(loc.saleSqmMid - seg.saleMid) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 2)
    .map((x) => x.key);
}

// A district-wide average can hide a real premium/luxury pocket within it (a
// location's own average may sit in Standard territory while one specific
// plot sits meaningfully higher). Rather than hand-tag locations, compute
// eligibility by nearness: if this location's own top-end price already
// reaches within touching distance of the next tier up's floor, an enclave
// there is plausible enough to offer as an opt-in, not a claim the whole
// location belongs in that tier.
export function isEnclaveEligible(
  locKey: LocationKey,
  targetSegKey: MarketSegmentKey,
): boolean {
  const loc = LOCATIONS[locKey];
  const target = MARKET_SEGMENTS[targetSegKey];
  if (!loc || !target) return false;
  return loc.saleSqmHi >= target.saleLo * getEnclaveNearness();
}

export function isLuxuryEnclaveEligible(locKey: LocationKey): boolean {
  return isEnclaveEligible(locKey, "luxury");
}

export function isPremiumEnclaveEligible(locKey: LocationKey): boolean {
  return isEnclaveEligible(locKey, "premium");
}