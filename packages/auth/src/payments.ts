import { createHmac, timingSafeEqual } from "node:crypto";
import { computeAmount, computePeriod, type PaymentProvider } from "./billing";

export interface CheckoutAttemptRecord {
  reference: string;
  user_id: string;
  suite_id: string;
  provider: PaymentProvider;
  expected_amount_naira: number;
  currency: string;
  status: "pending" | "completed" | "failed";
  provider_tx_ref?: string | null;
}

export interface ExistingSubscriptionRecord {
  id: string;
  current_period_end: string | null;
  status: string;
}

export interface SubscriptionInsertRecord {
  user_id: string;
  suite_id: string;
  status: "active";
  current_period_start: string;
  current_period_end: string;
  provider: PaymentProvider;
  provider_customer_ref: string | null;
  provider_subscription_ref: string | null;
  provider_tx_ref: string;
  cancel_at_period_end: false;
}

export interface BillingStore {
  getCheckoutAttempt(reference: string): Promise<CheckoutAttemptRecord | null>;
  markCheckoutCompleted(
    reference: string,
    providerTxRef: string,
  ): Promise<void>;
  getLatestSubscriptionForSuite(
    userId: string,
    suiteId: string,
  ): Promise<ExistingSubscriptionRecord | null>;
  insertSubscriptionIdempotent(
    record: SubscriptionInsertRecord,
  ): Promise<{ inserted: boolean; conflict?: boolean }>;
}

export interface CreditSubscriptionInput {
  reference: string;
  provider: PaymentProvider;
  providerTxRef: string;
  amountNaira: number;
  currency: string;
  providerCustomerRef?: string | null;
  providerSubscriptionRef?: string | null;
  now?: Date;
}

export type CreditSubscriptionResult =
  | {
      ok: true;
      credited: boolean;
      idempotentReplay?: boolean;
      suiteId: string;
      periodStart: string;
      periodEnd: string;
    }
  | {
      ok: false;
      reason:
        | "unknown_reference"
        | "provider_mismatch"
        | "invalid_currency"
        | "amount_too_low"
        | "invalid_suite";
      message: string;
    };

function safeEqualUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secretKey: string | null | undefined,
): boolean {
  if (!rawBody || !signatureHeader || !secretKey) {
    return false;
  }
  const expectedHex = createHmac("sha512", secretKey)
    .update(rawBody, "utf8")
    .digest("hex");
  return safeEqualUtf8(signatureHeader.trim().toLowerCase(), expectedHex);
}

export function verifyFlutterwaveHash(
  verifHashHeader: string | null | undefined,
  expectedHash: string | null | undefined,
): boolean {
  if (!verifHashHeader || !expectedHash) {
    return false;
  }
  return safeEqualUtf8(verifHashHeader.trim(), expectedHash.trim());
}

export async function creditSubscription(
  store: BillingStore,
  input: CreditSubscriptionInput,
): Promise<CreditSubscriptionResult> {
  const attempt = await store.getCheckoutAttempt(input.reference);
  if (!attempt) {
    return {
      ok: false,
      reason: "unknown_reference",
      message: "Checkout reference not found",
    };
  }

  if (attempt.provider !== input.provider) {
    return {
      ok: false,
      reason: "provider_mismatch",
      message: "Payment provider does not match checkout attempt",
    };
  }

  if (input.currency.trim().toUpperCase() !== "NGN") {
    return {
      ok: false,
      reason: "invalid_currency",
      message: "Currency must be NGN",
    };
  }

  let expectedPricing;
  try {
    expectedPricing = computeAmount(attempt.suite_id);
  } catch {
    return {
      ok: false,
      reason: "invalid_suite",
      message: "Suite on checkout attempt is not billable",
    };
  }

  const requiredAmount = Math.max(
    expectedPricing.totalNaira,
    attempt.expected_amount_naira,
  );

  if (!Number.isFinite(input.amountNaira) || input.amountNaira < requiredAmount) {
    return {
      ok: false,
      reason: "amount_too_low",
      message: "Paid amount is below required suite total",
    };
  }

  const now = input.now ?? new Date();
  const existing = await store.getLatestSubscriptionForSuite(
    attempt.user_id,
    attempt.suite_id,
  );

  const period = computePeriod({
    now,
    existingPeriodEnd: existing?.current_period_end
      ? new Date(existing.current_period_end)
      : null,
    existingStatus: existing?.status ?? null,
  });

  const insertResult = await store.insertSubscriptionIdempotent({
    user_id: attempt.user_id,
    suite_id: attempt.suite_id,
    status: "active",
    current_period_start: period.periodStart.toISOString(),
    current_period_end: period.periodEnd.toISOString(),
    provider: input.provider,
    provider_customer_ref: input.providerCustomerRef ?? null,
    provider_subscription_ref: input.providerSubscriptionRef ?? null,
    provider_tx_ref: input.providerTxRef,
    cancel_at_period_end: false,
  });

  if (insertResult.conflict || !insertResult.inserted) {
    return {
      ok: true,
      credited: false,
      idempotentReplay: true,
      suiteId: attempt.suite_id,
      periodStart: existing?.current_period_end ?? period.periodStart.toISOString(),
      periodEnd: existing?.current_period_end ?? period.periodEnd.toISOString(),
    };
  }

  await store.markCheckoutCompleted(input.reference, input.providerTxRef);

  return {
    ok: true,
    credited: true,
    idempotentReplay: false,
    suiteId: attempt.suite_id,
    periodStart: period.periodStart.toISOString(),
    periodEnd: period.periodEnd.toISOString(),
  };
}
