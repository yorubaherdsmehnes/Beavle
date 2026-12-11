// PLACEHOLDER (Phase 4 fills this in). Fails closed: nothing is allowed until real entitlements exist.
import type { ModuleSlug } from "@beavle/types";

export type AccessUser = { id: string } | null;

export function can(_user: AccessUser, _permission: `${ModuleSlug}.${string}`): boolean {
  return false;
}
