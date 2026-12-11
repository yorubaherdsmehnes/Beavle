// PLACEHOLDER. Phase 7 decides apps/api vs engines here. Engine names come from the marketing config (NCID, DCID, BMED).
export const ENGINE_NAMES = ["NCID", "DCID", "BMED"] as const;
export type EngineName = (typeof ENGINE_NAMES)[number];
