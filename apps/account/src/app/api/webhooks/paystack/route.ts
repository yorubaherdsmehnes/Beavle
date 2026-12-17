import { NextResponse, type NextRequest } from "next/server";
import { createAdminSupabase, createSupabaseBillingStore, creditSubscription, verifyPaystackSignature } from "@beavle/auth/server";
import { verifyPaystackTransaction } from "../../../../lib/verify-provider";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!verifyPaystackSignature(rawBody, signature, secretKey)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: { reference?: string };
  } | null = null;

  try {
    payload = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string };
    };
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (payload?.event !== "charge.success") {
    return NextResponse.json({ received: true, ignored: true });
  }

  const reference = (payload.data?.reference ?? "").trim();
  if (!reference) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const store = createSupabaseBillingStore(admin);
  const attempt = await store.getCheckoutAttempt(reference);
  if (!attempt) {
    return NextResponse.json({ received: true, unmatched: true });
  }

  const verified = await verifyPaystackTransaction(reference);
  if (!verified || !verified.verified) {
    return NextResponse.json(
      { error: "Provider verification failed" },
      { status: 400 },
    );
  }

  const credited = await creditSubscription(store, {
    reference,
    provider: "paystack",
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
