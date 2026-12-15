// src/core/navigation/engineOrder.ts
//
// The canonical run order for the app's engines (everything in SectionKey
// except "account", which isn't an engine). This same order already
// exists implicitly as object-key order in Home.tsx's SECTIONS map, it's
// made explicit and importable here so the completion-button flow
// (EngineFlowContext, CompletionButton) can compute "next engine" /
// "first uncompleted engine" without reaching into Home.tsx.
//
// If SECTIONS' key order in Home.tsx and ENGINE_ORDER here ever disagree,
// this file wins for navigation purposes, Home.tsx should be updated to
// match, not the other way around.
//
// Item 26, Navigation & Shell Updates for Free/Pro Tier.
//
// PPS, PVS and Financial are back in the engine set (they are part of
// EngineKey and ENGINE_ORDER again), so everything that reasons about
// "the engines", the nav, CompletionButton's auto-routing and
// EngineFlowContext's completion checks, now sees them.
//
// CORRECTED: this Exclude<> previously also listed "ikigai",
// "verify-student", "marketer-profile", and "student-profile" — none of
// which exist on SectionKey (see NavigationProvider.tsx's actual
// definition). They were silent no-ops, left over from an earlier
// SectionKey shape, and made the type look like it was excluding things
// it wasn't. Trimmed to the keys that are actually present. Note
// SectionKey also has no entry yet for "Homes" or the new rank-1 engine
// — that's the open §9 mapping question, not something this cleanup
// resolves.

import type { SectionKey } from "./NavigationProvider";
import type { UserTier } from "@/lib/entitlements/entitlements.types";
import type { AccessGroup } from "@/core/access/getUserRole";

export type EngineKey = Exclude<
  SectionKey,
  "account" | "simulator"
>;

// [2026-08-18] Sidebar/mobile nav run order changed to Compliance ->
// Viability -> Risk -> Funding Gap. NCID is intentionally no longer part
// of this order: it's dropped from both nav surfaces (still reachable
// directly at /ncid, still gated by canAccessEngine, just not part of the
// engine sequence nav renders or CompletionButton auto-routes through).
// Funding Gap (src/domains/funding/FundingGapEngine.tsx, routed at
// /funding) already existed and was fully built, it just wasn't wired
// into EngineKey/ENGINE_ORDER/the nav registries yet, so it never
// appeared in either nav despite being a real, complete engine.
//
// Full run order (PPS, PVS and Financial restored):
// Compliance -> Operator -> Risk -> PPS -> Viability -> PVS -> Financial
// -> Funding Gap.
export const ENGINE_ORDER: EngineKey[] = [
  "compliance",
  "operator",
  "risk",
  "pps",
  "viability",
  "pvs",
  "financial",
  "funding",
];

// Item 25/26: the only engines that exist in the Free/Pro tier's
// experience at all, mirrors canAccessEngine.tsx's TIER_ALLOWED_ENGINES.
// Kept here (rather than re-derived from ENGINE_ORDER at render time) so
// nav rendering code has one small, explicit list to iterate, same as
// ENGINE_ORDER itself. Funding added alongside Risk/Viability so it's
// visible on Free/Pro too, matching the tier it already ran under back
// when its route was gated as `engine="risk"`.
export const FREE_PRO_ENGINE_ORDER: EngineKey[] = [...ENGINE_ORDER];

/**
 * The engine order a tier's nav surfaces should actually render.
 * Enterprise now gets the same ENGINE_ORDER as everyone else, there's no
 * longer a larger engine set reserved for it, so this just returns
 * ENGINE_ORDER regardless of tier. Kept as a function (rather than
 * inlining ENGINE_ORDER at call sites) so EngineSidebarNav,
 * MobileEngineTabBar, and NavigationRoot don't need to change if tiering
 * ever comes back.
 */
export function getEngineOrderForTier(_tier: UserTier): EngineKey[] {
  return ENGINE_ORDER;
}

// STALE as of the manifest §2/§7 rank-model migration — pre-dates the
// 6-tier restructure and the marketer/student removal (manifest §6).
// AccessGroup is now just "standard" | "enterprise", where "enterprise"
// means rank >= 3 / WaVES Basic+ (see getUserRole.ts), not the old
// binary paid-tier concept this function's original comment described.
//
// ENGINE_ORDER and FREE_PRO_ENGINE_ORDER currently hold the identical
// four engines, so this function returns the same array either way
// today — it is NOT currently a live bug, just dead-weight logic and a
// misleading name (there is no more "Free/Pro" tier). Left in place
// rather than deleted here since nav call sites (EngineSidebarNav,
// MobileEngineTabBar, NavigationRoot, EnginePageGate) still import it —
// deleting it is a call-site-touching change, out of scope for this
// pass. If a future engine (e.g. the new rank-1 engine, once it has a
// real EngineKey — see the open §9 mapping question) should be visible
// to only some ranks, this is the function that needs to become
// rank-aware again — take a rank/tier param, not AccessGroup, to match
// how the rest of the rank-model code already reasons about access.
export function getEngineOrderForRole(role: AccessGroup): EngineKey[] {
  return role === "enterprise" ? ENGINE_ORDER : FREE_PRO_ENGINE_ORDER;
}

/**
 * The engine that comes after `key` in ENGINE_ORDER, or null if `key` is
 * the last engine (funding) or not found.
 */
export function getNextEngine(key: EngineKey): EngineKey | null {
  const index = ENGINE_ORDER.indexOf(key);
  if (index === -1 || index === ENGINE_ORDER.length - 1) return null;
  return ENGINE_ORDER[index + 1];
}

export function isLastEngine(key: EngineKey): boolean {
  return ENGINE_ORDER.indexOf(key) === ENGINE_ORDER.length - 1;
}

/**
 * Scans ENGINE_ORDER from the start and returns the first key for which
 * `isComplete(key)` is false, i.e. "the first uncompleted engine in the
 * order," exactly as the completion button needs to route out-of-order
 * completions. Returns null if every engine is complete.
 */
export function findFirstIncompleteEngine(
  isComplete: (key: EngineKey) => boolean
): EngineKey | null {
  return ENGINE_ORDER.find((key) => !isComplete(key)) ?? null;
}