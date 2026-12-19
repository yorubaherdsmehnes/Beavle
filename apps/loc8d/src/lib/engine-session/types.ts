export const ENGINE_KEYS = [
  "risk",
  "viability",
  "compliance",
  "pps",
  "pvs",
  "operator",
  "financial",
] as const;
 
export type EngineKey = (typeof ENGINE_KEYS)[number];
 
export interface EngineStateRow {
  user_id: string;
  engine_key: EngineKey;
  payload: Record<string, unknown>;
  updated_at: string;
}

// ─── Item 30, Named Save & Reload Sessions ─────────────────────────────
//
// Distinct row shape from EngineStateRow above: EngineStateRow is Item
// 29's single silently-kept-in-sync row per user_id + engine_key.
// SavedSessionRow/-Summary describe the many explicit, named snapshots a
// user can additionally create on top of that.

export interface SavedSessionSummary {
  id: string;
  engine_key: EngineKey;
  label: string;
  created_at: string;
  updated_at: string;
}

// The full row, including payload, only fetched on load (see
// fetchSavedSession in ./client.ts), never as part of a list.
export interface SavedSessionRow extends SavedSessionSummary {
  payload: Record<string, unknown>;
}