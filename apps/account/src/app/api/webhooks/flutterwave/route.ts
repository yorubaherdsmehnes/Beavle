import { NextResponse, type NextRequest } from "next/server";
import { createAdminSupabase, createSupabaseBillingStore, creditSubscription, verifyFlutterwaveHash } from "@beavle/auth/server";
import { verifyFlutterwaveTransactionByTxRef } from "../../../../lib/verify-provider";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const verifHash = request.headers.get("verif-hash");
  const expectedHash = process.env.FLUTTERWAVE_WEBHOOK_SECRET_HASH;

  if (!verifyFlutterwaveHash(verifHash, expectedHash)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: {
      id?: number | string;
      tx_ref?: string;
      status?: string;
    };
  } | null = null;

  try {
    payload = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        id?: number | string;
        tx_ref?: string;
        status?: string;
      };
    };
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const reference = (payload?.data?.tx_ref ?? "").trim();
  const transactionId =
    payload?.data?.id !== undefined ? String(payload.data.id) : null;

  if (!reference) {
    return NextResponse.json({ error: "Missing tx_ref" }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const store = createSupabaseBillingStore(admin);
  const attempt = await store.getCheckoutAttempt(reference);
  if (!attempt) {
    return NextResponse.json({ received: true, unmatched: true });
  }

  const verified = await verifyFlutterwaveTransactionByTxRef(
    reference,
    transactionId,
  );
  if (!verified || !verified.verified) {
    return NextResponse.json(
      { error: "Provider verification failed" },
      { status: 400 },
    );
  }

  const credited = await creditSubscription(store, {
    reference,
    provider: "flutterwave",
    providerTxRef: verified.providerTxRef,
    amountNaira: verified.amountNaira,
    currency: verified.currency,
    providerCustomerRef: verified.customerRef,
    providerSubscriptionRef: verified.subscriptionRef,
  });

  if (!credited.ok) {
    return NextResponse.json({ error: credited.message }, { status: 400 });
  }

  return NextResponse.json({ received: true });
}
