/**
 * Reference tables for build cost / market segments / categories / efficiency ratios.
 *
 * DATA SOURCE: the HOMES+WaVES API (see src/lib/domain-data). The tables below are EMPTY holders that the
 * server layout fills IN PLACE (same object identity) before any component renders. This app keeps no copy of the numbers.
 */

export interface BuildStandard {
  label: string;
  lo: number;
  mid: number;
  hi: number;
  note: string;
}

export type BuildStandardKey = 'basic' | 'standard' | 'premium' | 'luxury';

/**
 * Build cost standards, ₦/m².
 * Covers building works only. Excludes: land, approvals, professional fees,
 * external works, fencing, borehole, generator/solar, furniture.
 */
export const BUILD_STANDARDS: Record<BuildStandardKey, BuildStandard> =
  {} as Record<BuildStandardKey, BuildStandard>;

export interface MarketSegment {
  label: string;
  saleLo: number;
  saleMid: number;
  saleHi: number;
  rentSqmYr: number;
  note: string;
}

export type MarketSegmentKey = 'affordable' | 'standard' | 'premium' | 'luxury';

/** Market segment sale price benchmarks, ₦/m², NPVI-2026. */
export const MARKET_SEGMENTS: Record<MarketSegmentKey, MarketSegment> =
  {} as Record<MarketSegmentKey, MarketSegment>;

export interface BuildingCategory {
  label: string;
  note: string;
  /**
   * Residential has no fixed national benchmark, it uses the
   * BUILD_STANDARDS spec-tier picker instead, so these are absent.
   * All other categories carry a national baseline range, ₦/m².
   */
  lo?: number;
  mid?: number;
  hi?: number;
}

export type BuildingCategoryKey =
  | 'residential'
  | 'commercial'
  | 'retail'
  | 'hotels'
  | 'hospitals'
  | 'schools'
  | 'warehouses'
  | 'industrial';

/**
 * Non-residential building categories, national baseline ₦/m², June 2026.
 * Residential projects use BUILD_STANDARDS (spec tiers) instead of this table.
 */
export const BUILDING_CATEGORIES: Record<BuildingCategoryKey, BuildingCategory> =
  {} as Record<BuildingCategoryKey, BuildingCategory>;

/**
 * Efficiency ratios (GFA → sellable/lettable/usable area), macro asset types.
 * Source: HOMES+WaVES API.
 */
export interface EfficiencyRatioMacro {
  terminology: string;
  conservative: number;
  base: number;
  optimistic: number;
}

export type EfficiencyMacroKey =
  | 'warehouses'
  | 'factories'
  | 'offices'
  | 'retail_malls'
  | 'hotels'
  | 'hospitals'
  | 'schools'
  | 'residential_macro';

export const EFFICIENCY_RATIOS_MACRO: Record<EfficiencyMacroKey, EfficiencyRatioMacro> =
  {} as Record<EfficiencyMacroKey, EfficiencyRatioMacro>;

/**
 * Efficiency ratios, per residential unit type. No single "base" by design
 * (source data gives a range only) — consumers use the range midpoint.
 * Source: HOMES+WaVES API.
 */
export interface EfficiencyRatioUnit {
  terminology: string;
  rangeMin: number;
  rangeMax: number;
}

export type EfficiencyUnitKey =
  | 'studio_apartment'
  | '1_bedroom_apartment'
  | '2_bedroom_apartment'
  | '3_bedroom_apartment'
  | '3_bedroom_duplex'
  | '4_bedroom_duplex'
  | '5_bedroom_duplex';

export const EFFICIENCY_RATIOS_UNIT: Record<EfficiencyUnitKey, EfficiencyRatioUnit> =
  {} as Record<EfficiencyUnitKey, EfficiencyRatioUnit>;

/**
 * A district-wide average can hide a real premium/luxury pocket within it.
 * If a location's own top-end price already reaches within this fraction of
 * the next tier up's floor, an enclave there is plausible enough to offer as
 * an opt-in. Source: HOMES+WaVES API.
 */
let _enclaveNearness: number | null = null;
export function setEnclaveNearness(v: number): void { _enclaveNearness = v; }
export function getEnclaveNearness(): number {
  if (_enclaveNearness === null) throw new Error('Domain data used before it was loaded from the HOMES+WaVES API');
  return _enclaveNearness;
}