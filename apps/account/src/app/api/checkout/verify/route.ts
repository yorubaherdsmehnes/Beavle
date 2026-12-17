import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  createAdminSupabase,
  createSupabaseBillingStore,
  creditSubscription,
  getUser,
} from "@beavle/auth/server";
import {
  verifyFlutterwaveTransactionByTxRef,
  verifyPaystackTransaction,
} from "../../../../lib/verify-provider";

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const { user, error: authError } = await getUser(cookieStore);
  if (authError || !user) {
    return NextResponse.json({ status: "failed", error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const reference = (searchParams.get("reference") ?? "").trim();
  const flwTxId = searchParams.get("transaction_id");

  if (!reference) {
    return NextResponse.json(
      { status: "failed", error: "Missing reference" },
      { status: 400 },
    );
  }

  const admin = createAdminSupabase();
  const store = createSupabaseBillingStore(admin);
  const attempt = await store.getCheckoutAttempt(reference);

  if (!attempt) {
    return NextResponse.json(
      { status: "failed", error: "Checkout reference not found" },
      { status: 404 },
    );
  }

  if (attempt.user_id !== user.id) {
    return NextResponse.json(
      { status: "failed", error: "Forbidden" },
      { status: 403 },
    );
  }

  const verified =
    attempt.provider === "paystack"
      ? await verifyPaystackTransaction(reference)
      : await verifyFlutterwaveTransactionByTxRef(reference, flwTxId);

  if (!verified || !verified.verified) {
    return NextResponse.json({
      status: "pending",
      reference,
    });
  }

  const result = await creditSubscription(store, {
    reference,
    provider: attempt.provider,
    providerTxRef: verified.providerTxRef,
    amountNaira: verified.amountNaira,
    currency: verified.currency,
    providerCustomerRef: verified.customerRef,
    providerSubscriptionRef: verified.subscriptionRef,
  });

  if (!result.ok) {
    return NextResponse.json(
      { status: "failed", error: result.message },
      { status: 400 },
    );
  }

  return NextResponse.json({
    status: "success",
    reference,
    suiteId: result.suiteId,
    periodStart: result.periodStart,
    periodEnd: result.periodEnd,
    idempotentReplay: Boolean(result.idempotentReplay),
  });
}
