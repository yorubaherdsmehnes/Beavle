
import type { Session } from "@supabase/supabase-js";
import type { UserTier } from "@/lib/entitlements/entitlements.types";
import { RANKED_TIERS } from "@/lib/entitlements/rankedTiers";

export interface DecodedClaims {
  isPro: boolean;
  tier: UserTier;
  role: string | null;
}

/** All valid values the JWT's app_metadata.tier can carry after the hook
 *  migration. Ranked ids are the new shape; "pro"/"enterprise" can still
 *  appear in tokens issued before the hook was updated. */
const RANKED_TIER_IDS = new Set(RANKED_TIERS.map((t) => t.id));

function decodeAccessTokenPayload(
  accessToken: string | undefined,
): Record<string, unknown> | null {
  if (!accessToken) return null;
  try {
    const base64Url = accessToken.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join(""),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Maps legacy "pro"/"enterprise" JWT tier strings to their canonical
 *  RankedTierId equivalents for tokens issued before the hook migration. */
function normalizeLegacyTier(raw: string): UserTier {
  if (raw === "enterprise") return "waves_enterprise";
  if (raw === "begin" || raw === "began") return "enthusiast";
  if (raw === "homes_pro") return "pro";
  return "free";
}

export function readClaims(session: Session | null): DecodedClaims {
  if (!session) return { isPro: false, tier: "free", role: null };
  const payload = decodeAccessTokenPayload(session.access_token);
  const appMetadata = payload?.app_metadata as
    | { is_pro?: unknown; tier?: unknown; role?: unknown }
    | undefined;

  // Tier: accept any current RankedTierId, or remap legacy "pro"/"enterprise".
  let tier: UserTier = "free";
  if (typeof appMetadata?.tier === "string") {
    const raw = appMetadata.tier as string;
    if (RANKED_TIER_IDS.has(raw as never)) {
      tier = raw as UserTier;
    } else {
      tier = normalizeLegacyTier(raw);
    }
  }

  // isPro: rank >= 1, i.e. any live subscription. Derived from tier rather
  // than trusting the JWT's is_pro directly, so it stays correct even if
  // an old token carries a new tier id that predates the is_pro field.
  const isPro = tier !== "free";

  const hasRole =
    appMetadata?.role === null || typeof appMetadata?.role === "string";
  const role = hasRole ? ((appMetadata!.role as string | null) ?? null) : null;

  return { isPro, tier, role };
}