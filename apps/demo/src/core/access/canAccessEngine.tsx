// src/core/access/canAccessEngine.tsx
//
// Access gating is REMOVED. Every engine, tab and funding option is open to
// every visitor: no sign-in, no subscription tier, no role check.
// Exports keep their old names/shapes so call sites compile; each always allows.

import type { EngineKey } from "@/core/navigation/engineOrder";
import type { ViabilityTab } from "@/domains/viability/viability.types";
import type { LandSourcing } from "@/domains/viability/viability.types";
import type { UserTier } from "@/lib/entitlements/entitlements.types";
import type { AccessGroup } from "@/core/access/getUserRole";

export type UserRole = "realtor" | "developer" | "other" | null;

export interface AccessUser {
  signedIn: boolean;
  isPro: boolean;
  tier: UserTier;
  role: UserRole;
  appRole?: AccessGroup;
}

export type AccessReason =
  | "sign_in_required"
  | "subscription_required"
  | "developer_only"
  | "not_in_tier";

export type AccessResult =
  | { allowed: true }
  | { allowed: false; reason: AccessReason };

const ALLOWED: AccessResult = { allowed: true };

export function canAccessEngine(_user: AccessUser, _engine: EngineKey): AccessResult {
  return ALLOWED;
}
export function canAccessViabilityTab(_user: AccessUser, _tab: ViabilityTab): AccessResult {
  return ALLOWED;
}
export function canSelectFunding(_user: AccessUser, _landSourcing: LandSourcing): AccessResult {
  return ALLOWED;
}
export function describeAccessReason(reason: AccessReason): string {
  switch (reason) {
    case "sign_in_required": return "Sign up to unlock";
    case "subscription_required": return "Subscription required";
    case "developer_only": return "Developers only";
    case "not_in_tier": return "Not available on your plan";
  }
}
