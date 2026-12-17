// Client-safe access helpers. Fails closed: nothing is allowed unless the user's active modules are known and include it.
// The server decides every time (see "@beavle/access/server"); anything computed in the browser is cosmetic only.
import { MODULE_SLUGS, type ModuleSlug } from "@beavle/types";

/** A signed-in user plus the modules their active subscriptions grant. `modules` missing or empty means no access. */
export type AccessUser = { id: string; modules?: readonly ModuleSlug[] } | null;

export type Permission = `${ModuleSlug}.${string}`;

export function isModuleSlug(value: unknown): value is ModuleSlug {
  return typeof value === "string" && (MODULE_SLUGS as readonly string[]).includes(value);
}

/** The module a permission belongs to: "idraw.export" -> "idraw". Unknown prefixes give null. */
export function moduleOf(permission: string): ModuleSlug | null {
  const prefix = permission.split(".")[0];
  return isModuleSlug(prefix) ? prefix : null;
}

/** True only when the user is known and one of their active modules covers the permission. */
export function can(user: AccessUser, permission: Permission): boolean {
  if (!user || !user.id) return false;
  const mod = moduleOf(permission);
  if (!mod) return false;
  return Array.isArray(user.modules) && user.modules.includes(mod);
}

/** Turn rows from `my_active_access` into a de-duplicated module list. Rows with an unknown slug are dropped (fail closed). */
export function modulesFromAccessRows(rows: ReadonlyArray<{ module_slug?: unknown }> | null | undefined): ModuleSlug[] {
  const out = new Set<ModuleSlug>();
  for (const row of rows ?? []) {
    if (isModuleSlug(row?.module_slug)) out.add(row.module_slug);
  }
  return MODULE_SLUGS.filter((m) => out.has(m));
}

export type { ModuleSlug };
