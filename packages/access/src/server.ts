import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { AppSlug } from "@beavle/config";
import { plansUrl } from "@beavle/auth";
import { createServerSupabase, getUser, requireUser } from "@beavle/auth/server";
import { modulesFromAccessRows, type ModuleSlug } from "./index";

/** Thrown when the access lookup itself fails. Callers must treat it as "denied", never as "allowed". */
export class AccessCheckError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AccessCheckError";
  }
}

/**
 * Modules the signed-in caller can use right now, read from the `my_active_access` view.
 * The view returns rows only for auth.uid(), so the client must carry the user's session (createServerSupabase does).
 */
export async function getActiveModules(supabase: Pick<SupabaseClient, "from">): Promise<ModuleSlug[]> {
  const { data, error } = await supabase.from("my_active_access").select("module_slug");
  if (error) throw new AccessCheckError("Could not read active access", { cause: error });
  return modulesFromAccessRows(data as Array<{ module_slug?: unknown }> | null);
}

export interface AccessOptions {
  /** The app asking. Used for the post-login return address. Defaults to the module itself. */
  app?: AppSlug;
  /** Full Beavle URL to come back to after login. Validated by the account app. Defaults to the app's home. */
  currentUrl?: string;
}

/**
 * Guard for a module's pages: signed in AND the module is in the user's active subscriptions.
 * Not signed in -> redirect to account login. Signed in without the module -> redirect to account plans.
 * Lookup failure -> throws AccessCheckError (the error page renders; nothing is shown).
 */
export async function requireModule(slug: ModuleSlug, options: AccessOptions = {}): Promise<{ user: User; modules: ModuleSlug[] }> {
  const user = await requireUser({ app: options.app ?? slug, currentUrl: options.currentUrl });
  const supabase = createServerSupabase(await cookies());
  const modules = await getActiveModules(supabase);
  if (!modules.includes(slug)) redirect(plansUrl(slug));
  return { user, modules };
}

/** Signed-in user plus their modules, with no module required. For the launcher and account-style pages. */
export async function getAccess(options: AccessOptions = {}): Promise<{ user: User; modules: ModuleSlug[] }> {
  const user = await requireUser({ app: options.app ?? "app", currentUrl: options.currentUrl });
  const modules = await getActiveModules(createServerSupabase(await cookies()));
  return { user, modules };
}

/**
 * Non-redirecting check for route handlers and server actions.
 * Returns { user: null } when signed out, { allowed: false } when the module is not active, and throws AccessCheckError on lookup failure.
 */
export async function checkModule(slug: ModuleSlug): Promise<{ user: User | null; allowed: boolean }> {
  const cookieStore = await cookies();
  const { user } = await getUser(cookieStore);
  if (!user) return { user: null, allowed: false };
  const modules = await getActiveModules(createServerSupabase(cookieStore));
  return { user, allowed: modules.includes(slug) };
}
