import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  creditSubscription,
  verifyFlutterwaveHash,
  verifyPaystackSignature,
  type BillingStore,
  type CheckoutAttemptRecord,
  type ExistingSubscriptionRecord,
  type SubscriptionInsertRecord,
} from "../payments";

function createFakeStore(
  attempts: Record<string, CheckoutAttemptRecord>,
  initialSubs: SubscriptionInsertRecord[] = [],
): BillingStore & { subscriptions: SubscriptionInsertRecord[] } {
  const subscriptions: SubscriptionInsertRecord[] = [...initialSubs];
  const seenKeys = new Set<string>(
    initialSubs
      .filter((s) => s.provider_tx_ref)
      .map((s) => `${s.provider}:${s.provider_tx_ref}`),
  );

  return {
    subscriptions,
    async getCheckoutAttempt(reference: string) {
      return attempts[reference] ?? null;
    },
    async markCheckoutCompleted(reference: string, providerTxRef: string) {
      const current = attempts[reference];
      if (current) {
        attempts[reference] = {
          ...current,
          status: "completed",
          provider_tx_ref: providerTxRef,
        };
      }
    },
    async getLatestSubscriptionForSuite(
      userId: string,
      suiteId: string,
    ): Promise<ExistingSubscriptionRecord | null> {
      const matching = subscriptions
        .filter((s) => s.user_id === userId && s.suite_id === suiteId)
        .sort((a, b) =>
          b.current_period_end.localeCompare(a.current_period_end),
        );
      if (matching.length === 0) {
        return null;
      }
      return {
        id: "sub-id",
        current_period_end: matching[0].current_period_end,
        status: matching[0].status,
      };
    },
    async insertSubscriptionIdempotent(record: SubscriptionInsertRecord) {
      const key = `${record.provider}:${record.provider_tx_ref}`;
      if (seenKeys.has(key)) {
        return { inserted: false, conflict: true };
      }
      seenKeys.add(key);
      subscriptions.push(record);
      return { inserted: true };
    },
  };
}

describe("verifyPaystackSignature", () => {
  const secret = "sk_test_beavle_secret";
  const body = JSON.stringify({ event: "charge.success", data: { id: 1 } });

  it("accepts a valid HMAC-SHA512 signature", () => {
    const sig = createHmac("sha512", secret).update(body).digest("hex");
    expect(verifyPaystackSignature(body, sig, secret)).toBe(true);
  });

  it("rejects invalid signature, tampered body, wrong length, and missing header", () => {
    const sig = createHmac("sha512", secret).update(body).digest("hex");
    expect(verifyPaystackSignature(body, "00".repeat(64), secret)).toBe(false);
    expect(verifyPaystackSignature(`${body} `, sig, secret)).toBe(false);
    expect(verifyPaystackSignature(body, "short", secret)).toBe(false);
    expect(verifyPaystackSignature(body, null, secret)).toBe(false);
    expect(verifyPaystackSignature(body, sig, "")).toBe(false);
  });
});

describe("verifyFlutterwaveHash", () => {
  it("accepts matching hash and rejects mismatch or missing header", () => {
    expect(verifyFlutterwaveHash("flw-hash-123", "flw-hash-123")).toBe(true);
    expect(verifyFlutterwaveHash("flw-hash-wrong", "flw-hash-123")).toBe(false);
    expect(verifyFlutterwaveHash("flw-hash-12", "flw-hash-123")).toBe(false);
    expect(verifyFlutterwaveHash(null, "flw-hash-123")).toBe(false);
    expect(verifyFlutterwaveHash("flw-hash-123", "")).toBe(false);
  });
});

describe("creditSubscription", () => {
  const baseAttempt: CheckoutAttemptRecord = {
    reference: "bvl_11111111-1111-1111-1111-111111111111",
    user_id: "user-1",
    suite_id: "eazybuild",
    provider: "paystack",
    expected_amount_naira: 26875,
    currency: "NGN",
    status: "pending",
  };

  it("credits once and treats a second call with the same reference as idempotent no-op", async () => {
    const store = createFakeStore({
      [baseAttempt.reference]: { ...baseAttempt },
    });
    const now = new Date("2027-01-10T00:00:00.000Z");

    const first = await creditSubscription(store, {
      reference: baseAttempt.reference,
      provider: "paystack",
      providerTxRef: "ps_tx_001",
      amountNaira: 26875,
      currency: "NGN",
      now,
    });

    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.credited).toBe(true);
      expect(first.periodStart).toBe("2027-01-10T00:00:00.000Z");
      expect(first.periodEnd).toBe("2027-02-09T00:00:00.000Z");
    }
    expect(store.subscriptions).toHaveLength(1);

    const replay = await creditSubscription(store, {
      reference: baseAttempt.reference,
      provider: "paystack",
      providerTxRef: "ps_tx_001",
      amountNaira: 26875,
      currency: "NGN",
      now,
    });

    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.credited).toBe(false);
      expect(replay.idempotentReplay).toBe(true);
    }
    expect(store.subscriptions).toHaveLength(1);
  });

  it("rejects amount too low, wrong currency, and unknown reference", async () => {
    const store = createFakeStore({
      [baseAttempt.reference]: { ...baseAttempt },
    });

    const lowAmount = await creditSubscription(store, {
      reference: baseAttempt.reference,
      provider: "paystack",
      providerTxRef: "ps_tx_low",
      amountNaira: 25000,
      currency: "NGN",
    });
    expect(lowAmount).toMatchObject({ ok: false, reason: "amount_too_low" });

    const wrongCurrency = await creditSubscription(store, {
      reference: baseAttempt.reference,
      provider: "paystack",
      providerTxRef: "ps_tx_usd",
      amountNaira: 26875,
      currency: "USD",
    });
    expect(wrongCurrency).toMatchObject({
      ok: false,
      reason: "invalid_currency",
    });

    const unknownRef = await creditSubscription(store, {
      reference: "bvl_missing",
      provider: "paystack",
      providerTxRef: "ps_tx_missing",
      amountNaira: 26875,
      currency: "NGN",
    });
    expect(unknownRef).toMatchObject({
      ok: false,
      reason: "unknown_reference",
    });

    expect(store.subscriptions).toHaveLength(0);
  });
});
