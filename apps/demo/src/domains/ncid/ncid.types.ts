import { z } from "zod";

/**
 * NCID_INDICATORS is static reference data (src/data/ncidIndicators.ts).
 * This schema validates both that baseline dataset and anything a user
 * has previously persisted to localStorage, per CODING_STANDARDS §4
 * ("All data originating from src/data/*.ts or Supabase must be
 * validated with zod schemas before use").
 */
export const ncidIndicatorSchema = z.object({
  id: z.string(),
  category: z.string(),
  indicator: z.string(),
  unit: z.string(),
  nigeria: z.union([z.number(), z.string()]),
  state: z.string(),
  lga: z.string(),
  year: z.number(),
  weight: z.number(),
  source: z.string(),
  lastUpdated: z.string(),
  confidence: z.number().min(1).max(5),
});

export const ncidIndicatorsSchema = z.array(ncidIndicatorSchema);

export type NCIDIndicator = z.infer<typeof ncidIndicatorSchema>;

export interface NCIDCategoryPVIInput {
  score: number | null;
  confidence: number;
  indicatorCount: number;
}

export type NCIDPVIInputs = Record<string, NCIDCategoryPVIInput>;

export interface NCIDDataFreshness {
  total: number;
  sources: string[];
  avgConfidence: number;
}

/** Snapshot pushed into the global store (SET_NCID_SNAPSHOT) when the user
 * links NCID benchmarks into the Viability / Financial engines. */
export interface NCIDSnapshot {
  buildCostBenchmark: number | string | null;
  mortgageRate: number | string | null;
  headlineInflation: number | string | null;
  avgConfidence: number;
  pushedAt: number;
}

export interface NCIDContextValue {
  indicators: NCIDIndicator[];
  categories: string[];
  loaded: boolean;
  getIndicator: (id: string) => NCIDIndicator | null;
  getByCategory: (category: string) => NCIDIndicator[];
  getCategoryScore: (
    category: string,
    options?: { normalizeFn?: (row: NCIDIndicator) => number | null }
  ) => number | null;
  getPVIInputs: () => NCIDPVIInputs;
  updateIndicator: (id: string, patch: Partial<NCIDIndicator>) => void;
  resetIndicators: () => Promise<void>;
  dataFreshness: NCIDDataFreshness;
}
