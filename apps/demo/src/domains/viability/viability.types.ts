// src/domains/viability/viability.types.ts
//
// Shared types for the Viability engine's access-gating layer
// (src/core/access/canAccessEngine.tsx). Kept separate from the engine
// component itself so the access layer can import these without pulling
// in the whole (client-only) ViabilityEngine.tsx.

/**
 * The five sub-tabs inside the Viability engine. Matches the `vtab`
 * state values used in ViabilityEngine.tsx exactly, "SUMMARY" is the
 * Feasibility tab, the only one that's ever gated
 * (see canAccessViabilityTab in canAccessEngine.tsx).
 */
export type ViabilityTab = "COMPLIANCE" | "BUILD" | "SALE" | "TDC" | "SUMMARY";

/** Matches the `landSourcing` state values in ViabilityEngine.tsx. */
export type LandSourcing = "buyOutright" | "jv";