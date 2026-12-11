// Shared types. Cross-module hand-offs (e.g. iDRAW plan -> EstimOS BOQ) will be typed here (Phase 6).
export const MODULE_SLUGS = ["idraw", "estimos", "loc8d", "waves", "siteos", "orbitos"] as const;
export type ModuleSlug = (typeof MODULE_SLUGS)[number];

export const SUITE_SLUGS = ["eazybuild", "diaspora", "developers"] as const;
export type SuiteSlug = (typeof SUITE_SLUGS)[number];

export type PlanId = "free" | SuiteSlug;

/** Placeholder for the hand-off payloads added in Phase 6. */
export type HandOff<T = unknown> = { from: ModuleSlug; to: ModuleSlug; payload: T };
