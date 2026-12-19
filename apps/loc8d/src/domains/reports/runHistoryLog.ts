// src/domains/reports/runHistoryLog.ts
//
// The core store's viability / fundingGap / riskEngine slices each hold
// exactly ONE snapshot, the latest save overwrites the last. That's
// correct for the in-app screens (Funding Gap should read the CURRENT
// Viability, not some old one) but means there is currently no history
// anywhere to build a portfolio view from. This file adds an append-only
// log alongside those slices, without changing how any of them work.
//
// Each of the three engines' existing save handlers gets one extra line:
// dispatch(logEngineRun(...)) right next to their existing SET_VIABILITY /
// SET_FUNDING_GAP / SET_RISK_ENGINE dispatch. Nothing about those existing
// dispatches changes.
//
// userId is logged per-entry (who clicked save, a fact about the event).
// companyId is deliberately NOT logged per-entry, it lives on Dim_Project
// only (see SCHEMA.md: "how multi-tenancy is enforced"), one company per
// project, joined through project_id rather than duplicated onto every
// fact row where it could drift out of sync with the project's real owner.

export const RUN_HISTORY_LOG = {
  LOG_ENGINE_RUN: "LOG_ENGINE_RUN",
} as const;

// ── projectId, the one real gap, see SCHEMA.md ────────────────────────────
// Nothing in the app (per what's been shared) currently identifies which
// project a save belongs to. Every call site below takes projectId as a
// required argument rather than silently defaulting it, so this compiles
// but visibly demands an answer at every call site, a TODO that shows up
// as a type error, not a silent wrong-data bug, until it's wired to
// whatever the real project identifier turns out to be (EstateConsole,
// plot record, URL param, unknown from what's been shared).
export type ProjectId = string;
export type UserId = string;

export interface ViabilityRunLogEntry {
  engine: "viability";
  runId: string;
  projectId: ProjectId;
  userId: UserId;
  savedAt: number;
  roi: number;
  profit: number;
  netCost: number;
  grade?: string;
  isJV?: boolean;
  buildFinancing?: "equity" | "mixed" | "debt";
  riskClassLabel?: string;
  riskClassTier?: "green" | "blue" | "amber" | "red";
}

export interface FundingGapRunLogEntry {
  engine: "fundingGap";
  runId: string;
  projectId: ProjectId;
  userId: UserId;
  savedAt: number;
  derivedFromViabilityRunId: string | null;
  derivedFromRiskRunId: string | null;
  gapRiskScore: number;
  peakGap: number;
  peakMonth: number;
  monthsExposed: number;
  developerEquity: number;
  developerPct?: number;
  depositPct?: number;
  absorptionScenarioLabel?: string;
}

export interface RiskRunLogEntry {
  engine: "risk";
  runId: string;
  projectId: ProjectId;
  userId: UserId;
  savedAt: number;
  devRiskScore: number;
  highCount: number;
  medCount: number;
  clearCount: number;
  // Category-level detail, Fact_RiskCategoryFlag's source. Only
  // Financial / Market & Sales / Exit & Coverage can appear here, same
  // exclusion as everywhere else (Legal & Title / Execution are hidden at
  // the question-list level in risk.data.ts, they never reach high/med).
  flaggedCategories: { category: string; questionLabel: string; tier: "high" | "med" }[];
  // Per-category 0-10 scores, same source as the in-app category radar
  // (categoryScores in RiskScoreResult), the detail behind
  // Fact_RiskCategoryScore, not the same thing as flaggedCategories above
  // (that's individual flagged questions; this is the aggregate per
  // category, radar-chart-ready).
  categoryScores: { category: string; score: number }[];
}

export type RunHistoryEntry = ViabilityRunLogEntry | FundingGapRunLogEntry | RiskRunLogEntry;

export function logEngineRun(entry: RunHistoryEntry) {
  return { type: RUN_HISTORY_LOG.LOG_ENGINE_RUN, payload: entry };
}

// ── Reducer slice ────────────────────────────────────────────────────────
// Requires `runHistory: [] as RunHistoryEntry[]` added to the core store's
// initial state, and this case added to storeReducer, see
// CORE_STORE_PATCH.md. Genuinely append-only: nothing in this file ever
// removes or overwrites an entry, unlike the viability/fundingGap/
// riskEngine slices it sits next to.
export function runHistoryReducer(state: RunHistoryEntry[], action: { type: string; payload?: RunHistoryEntry }): RunHistoryEntry[] {
  if (action.type === RUN_HISTORY_LOG.LOG_ENGINE_RUN && action.payload) {
    return [...state, action.payload];
  }
  return state;
}

// ── Call-site helpers ────────────────────────────────────────────────────
// Thin builders so each engine's save handler stays a one-line addition
// rather than reconstructing this shape inline three times.

export function buildViabilityLogEntry(
  projectId: ProjectId,
  userId: UserId,
  v: { runId: string; savedAt: number; roi: number; profit: number; netCost: number; grade?: string; isJV?: boolean; buildFinancing?: "equity" | "mixed" | "debt"; riskClassLabel?: string; riskClassTier?: "green" | "blue" | "amber" | "red" },
): ViabilityRunLogEntry {
  return { engine: "viability", projectId, userId, ...v };
}

export function buildFundingGapLogEntry(
  projectId: ProjectId,
  userId: UserId,
  runId: string,
  fg: { savedAt: number; derivedFromRunId: string | null; derivedFromRiskRunId: string | null; riskScore: number; peakGap: number; peakMonth: number; monthsExposed: number; developerEquity: number; developerPct?: number; depositPct?: number; absorptionScenarioLabel?: string },
): FundingGapRunLogEntry {
  return {
    engine: "fundingGap",
    runId,
    projectId,
    userId,
    savedAt: fg.savedAt,
    derivedFromViabilityRunId: fg.derivedFromRunId,
    derivedFromRiskRunId: fg.derivedFromRiskRunId,
    gapRiskScore: fg.riskScore,
    peakGap: fg.peakGap,
    peakMonth: fg.peakMonth,
    monthsExposed: fg.monthsExposed,
    developerEquity: fg.developerEquity,
    developerPct: fg.developerPct,
    depositPct: fg.depositPct,
    absorptionScenarioLabel: fg.absorptionScenarioLabel,
  };
}

export function buildRiskLogEntry(
  projectId: ProjectId,
  userId: UserId,
  r: { runId: string; savedAt: number; riskScore: number; high: { label: string; category: string }[]; med: { label: string; category: string }[]; clear: unknown[]; categoryScores: { category: string; score: number }[] },
): RiskRunLogEntry {
  return {
    engine: "risk",
    runId: r.runId,
    projectId,
    userId,
    savedAt: r.savedAt,
    devRiskScore: r.riskScore,
    highCount: r.high.length,
    medCount: r.med.length,
    clearCount: r.clear.length,
    categoryScores: r.categoryScores,
    flaggedCategories: [
      ...r.high.map((q) => ({ category: q.category, questionLabel: q.label, tier: "high" as const })),
      ...r.med.map((q) => ({ category: q.category, questionLabel: q.label, tier: "med" as const })),
    ],
  };
}