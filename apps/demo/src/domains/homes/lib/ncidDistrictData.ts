// @ts-nocheck
// Part of the HomesEngine module split. The district table HOMES ranks (75 districts, same rows as the WaVES `LOCATIONS`
// table minus the two it never ranked). DATA SOURCE: the HOMES+WaVES API (`viability/reference` -> LOCATIONS), filled IN PLACE
// by src/lib/domain-data before anything renders. This app keeps no copy of the numbers.

/** Locations that exist in the API's table but that HOMES has never ranked as districts. */
export const HOMES_EXCLUDED_LOCATIONS = ["banana_island", "lugbe_airport_road"];

export const NCID_DATA: Record<string, any> = {};

// ---------- NCID_INDICATORS now sourced live from the real NCID Console ----------
// Previously a 200-row snapshot pasted directly into this file (frozen at
// Jul-2026, drifts the moment anyone edits a value in the live console).
// Now a plain module-level binding that HomesEngine()
// repoints at useNCID().indicators on every render, so every calculation
// below that reads NCID_INDICATORS as a closure variable keeps working
// unmodified, but always sees whatever the NCID Console currently has —
// including any user overrides made there. See setNcidIndicatorsSource().
