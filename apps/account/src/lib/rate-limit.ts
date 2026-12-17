import "server-only";

import { createAdminSupabase } from "@beavle/auth/server";

export interface LimitResult {
  success: boolean;
  remaining: number;
}

/**
 * Sliding-window limit backed by the rate_limit_hits table (service role only).
 * Counts hits for `key` in the last `windowMinutes`; if under `maxHits`, records this one.
 *
 * Fails open: if the database call itself errors we let the request through rather than
 * locking everyone out. (Sending the email needs the database too, so an outage fails there anyway.)
 */
export async function checkRateLimit(
  key: string,
  maxHits: number,
  windowMinutes: number,
): Promise<LimitResult> {
  try {
    const admin = createAdminSupabase();
    const windowStart = new Date(Date.now() - windowMinutes * 60_000).toISOString();

    const { count, error } = await admin
      .from("rate_limit_hits")
      .select("id", { count: "exact", head: true })
      .eq("key", key)
      .gte("created_at", windowStart);

    if (error) {
      console.error("[rate-limit] count failed, failing open:", error.message);
      return { success: true, remaining: maxHits };
    }

    const current = count ?? 0;
    if (current >= maxHits) return { success: false, remaining: 0 };

    const { error: insertError } = await admin.from("rate_limit_hits").insert({ key });
    if (insertError) console.error("[rate-limit] insert failed:", insertError.message);

    return { success: true, remaining: maxHits - current - 1 };
  } catch (err) {
    console.error("[rate-limit] check threw, failing open:", err);
    return { success: true, remaining: maxHits };
  }
}
