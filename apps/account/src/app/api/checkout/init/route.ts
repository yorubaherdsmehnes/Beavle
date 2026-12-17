import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { computeAmount, isCheckoutEnabled, type PaymentProvider } from "@beavle/auth";
import { createAdminSupabase, getUser } from "@beavle/auth/server";
import { buildCheckoutReturnUrl } from "../../../../lib/checkout-return-url";
import { providerFetch } from "../../../../lib/provider-http";

interface InitBody {
  suiteSlug?: unknown;
  provider?: unknown;
}

export async function POST(request: NextRequest) {
  if (!isCheckoutEnabled()) {
    return NextResponse.json(
      { error: "Checkout is currently disabled" },
      { status: 503 },
    );
  }

  const cookieStore = await cookies();
  const { user, error: userError } = await getUser(cookieStore);
  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!user.email || !(user.email_confirmed_at || user.confirmed_at)) {
    return NextResponse.json(
      { error: "A verified email address is required before starting checkout" },
      { status: 400 },
    );
  }

  let body: InitBody;
  try {
    body = (await request.json()) as InitBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const suiteSlug =
    typeof body.suiteSlug === "string" ? body.suiteSlug.trim() : "";
  const provider =
    body.provider === "paystack" || body.provider === "flutterwave"
      ? (body.provider as PaymentProvider)
      : null;

  if (!provider) {
    return NextResponse.json(
      { error: "Unsupported payment provider" },
      { status: 400 },
    );
  }

  let pricing;
  try {
    pricing = computeAmount(suiteSlug);
  } catch {
    return NextResponse.json({ error: "Invalid suite" }, { status: 400 });
  }

  const reference = `bvl_${randomUUID()}`;
  const callbackUrl = buildCheckoutReturnUrl(reference);
  const admin = createAdminSupabase();

  const { error: insertError } = await admin
    .from("checkout_attempts")
    .insert({
      reference,
      user_id: user.id,
      suite_id: pricing.suiteSlug,
      provider,
      expected_amount_naira: pricing.totalNaira,
      currency: pricing.currency,
      status: "pending",
    });

  if (insertError) {
    return NextResponse.json(
      { error: "Could not initialize checkout" },
      { status: 500 },
    );
  }

  async function failAttempt() {
    await admin
      .from("checkout_attempts")
      .update({ status: "failed", updated_at: new Date().toISOString() })
      .eq("reference", reference);
  }

  if (provider === "paystack") {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      await failAttempt();
      return NextResponse.json(
        { error: "Paystack is not configured" },
        { status: 500 },
      );
    }

    const res = await providerFetch<{
      status?: boolean;
      data?: { authorization_url?: string };
    }>("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: user.email,
        amount: pricing.kobo,
        currency: pricing.currency,
        reference,
        callback_url: callbackUrl,
        metadata: {
          suite_slug: pricing.suiteSlug,
          user_id: user.id,
        },
      }),
    });

    const checkoutUrl = res?.json?.data?.authorization_url;
    if (!res?.ok || !res.json?.status || !checkoutUrl) {
      await failAttempt();
      return NextResponse.json(
        { error: "Failed to initialize Paystack transaction" },
        { status: 502 },
      );
    }

    return NextResponse.json({ url: checkoutUrl, reference });
  }

  const flwSecret = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!flwSecret) {
    await failAttempt();
    return NextResponse.json(
      { error: "Flutterwave is not configured" },
      { status: 500 },
    );
  }

  const res = await providerFetch<{
    status?: string;
    data?: { link?: string };
  }>("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${flwSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: reference,
      amount: pricing.totalNaira,
      currency: pricing.currency,
      redirect_url: callbackUrl,
      customer: {
        email: user.email,
      },
      meta: {
        suite_slug: pricing.suiteSlug,
        user_id: user.id,
      },
    }),
  });

  const checkoutUrl = res?.json?.data?.link;
  if (!res?.ok || res.json?.status !== "success" || !checkoutUrl) {
    await failAttempt();
    return NextResponse.json(
      { error: "Failed to initialize Flutterwave transaction" },
      { status: 502 },
    );
  }

  return NextResponse.json({ url: checkoutUrl, reference });
}
