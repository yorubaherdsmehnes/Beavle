import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminSupabase, getUser } from "@beavle/auth/server";

type AdminClient = ReturnType<typeof createAdminSupabase>;

/**
 * Verified / seed-referenced columns blocking deletion:
 * - siteos_milestones.certified_by (seed line 7690)
 * - siteos_evidence.reviewed_by (seed line 7692)
 * - siteos_estimate_baselines.created_by (referenced in task; table/column absent from BEAVLE_SEED.txt)
 * Note: siteos_members.created_by is intentionally omitted (does not exist).
 */
const SITEOS_RESTRICT_CHECKS: Array<{ table: string; column: string }> = [
  { table: "siteos_estimate_baselines", column: "created_by" },
  { table: "siteos_milestones", column: "certified_by" },
  { table: "siteos_evidence", column: "reviewed_by" },
];

const BILLING_RETENTION_CHECKS: Array<{ table: string; column: string }> = [
  { table: "subscriptions", column: "user_id" },
  { table: "checkout_attempts", column: "user_id" },
];

function isMissingTableError(error: { code?: string } | null | undefined): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

async function hasBlockingRows(
  admin: AdminClient,
  checks: Array<{ table: string; column: string }>,
  userId: string,
): Promise<{ blocked: true; table: string } | { blocked: false } | { error: { code?: string; message?: string } }> {
  for (const { table, column } of checks) {
    const { count, error } = await admin
      .from(table)
      .select(column, { count: "exact", head: true })
      .eq(column, userId);

    if (error) {
      if (isMissingTableError(error)) {
        continue;
      }
      return { error };
    }

    if ((count ?? 0) > 0) {
      return { blocked: true, table };
    }
  }
  return { blocked: false };
}

export async function POST() {
  const cookieStore = await cookies();
  const { user, error } = await getUser(cookieStore);

  if (error || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminSupabase();

    const siteosCheck = await hasBlockingRows(admin, SITEOS_RESTRICT_CHECKS, user.id);
    if ("error" in siteosCheck) {
      return NextResponse.json(
        { error: "Unable to verify SiteOS record retention before account deletion" },
        { status: 500 },
      );
    }
    if (siteosCheck.blocked) {
      return NextResponse.json(
        {
          error:
            "Account cannot be deleted while retained SiteOS baseline, certification, or evidence review records reference this user.",
        },
        { status: 409 },
      );
    }

    // ASSUMPTION: Retain billing/subscription records rather than deleting them with the auth user.
    const billingCheck = await hasBlockingRows(admin, BILLING_RETENTION_CHECKS, user.id);
    if ("error" in billingCheck) {
      return NextResponse.json(
        { error: "Unable to verify subscription records before account deletion" },
        { status: 500 },
      );
    }
    if (billingCheck.blocked) {
      return NextResponse.json(
        {
          error:
            "Account cannot be deleted while retained subscription or checkout records exist. Contact support for account closure.",
        },
        { status: 409 },
      );
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return NextResponse.json(
        { error: "Failed to delete account" },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Account deletion unavailable" },
      { status: 500 },
    );
  }
}
