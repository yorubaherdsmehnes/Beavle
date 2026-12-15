/**
 * NCID (National Construction & Investment Data) baseline indicator set.
 * DATA SOURCE: the HOMES+WaVES API (`ncid/indicators`). EMPTY holder filled in place by
 * src/lib/domain-data before any component renders; this app keeps no copy of the dataset.
 */

export type NcidCategory = 'Construction Costs' | 'Demographics' | 'Environment & Climate' | 'Finance & Credit' | 'Infrastructure' | 'Macroeconomics' | 'Political & Stakeholder' | 'Project Benchmarks' | 'Property Market' | 'Regulatory & Governance' | 'Security';

export interface NcidIndicator {
  id: string;
  category: NcidCategory;
  indicator: string;
  unit: string;
  nigeria: number;
  state: string;
  lga: string;
  year: number;
  weight: number;
  source: string;
  lastUpdated: string;
  confidence: number;
}

export const NCID_INDICATORS: NcidIndicator[] = [];
/** Bumped each time the API data is (re)hydrated, so memoised derivatives can invalidate. */
export const ncidVersion = { n: 0 };
