import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  verifyFlutterwaveTransactionByTxRef,
  verifyPaystackTransaction,
} from "./verify-provider";

function mockFetch(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const fn = vi.fn(async (..._args: unknown[]) => ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
  vi.stubEnv("FLUTTERWAVE_SECRET_KEY", "flw_test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("verifyPaystackTransaction", () => {
  it("returns naira amount (kobo/100) for a successful transaction", async () => {
    mockFetch({
      status: true,
      data: { status: "success", amount: 2687500, currency: "NGN", id: 99, reference: "bvl_1", customer: { customer_code: "CUS_x" } },
    });
    const r = await verifyPaystackTransaction("bvl_1");
    expect(r).toMatchObject({ verified: true, amountNaira: 26875, currency: "NGN", providerTxRef: "99", customerRef: "CUS_x" });
  });
  it("rejects abandoned/failed, reference mismatch, http error, and network failure", async () => {
    mockFetch({ status: true, data: { status: "abandoned", amount: 1 } });
    expect(await verifyPaystackTransaction("bvl_1")).toBeNull();
    mockFetch({ status: true, data: { status: "success", amount: 2687500, currency: "NGN", id: 1, reference: "other" } });
    expect(await verifyPaystackTransaction("bvl_1")).toBeNull();
    mockFetch({}, { ok: false, status: 500 });
    expect(await verifyPaystackTransaction("bvl_1")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network"); }));
    expect(await verifyPaystackTransaction("bvl_1")).toBeNull();
  });
  it("returns null without a secret key", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    expect(await verifyPaystackTransaction("bvl_1")).toBeNull();
  });
});

describe("verifyFlutterwaveTransactionByTxRef", () => {
  const good = { status: "success", data: { status: "successful", amount: 26875, currency: "NGN", id: 555, tx_ref: "bvl_1", customer: { id: 7 } } };
  it("verifies by transaction id when given, else by reference", async () => {
    const f1 = mockFetch(good);
    expect(await verifyFlutterwaveTransactionByTxRef("bvl_1", "555")).toMatchObject({ verified: true, amountNaira: 26875, providerTxRef: "555" });
    expect(String(f1.mock.calls[0][0])).toContain("/transactions/555/verify");
    const f2 = mockFetch(good);
    await verifyFlutterwaveTransactionByTxRef("bvl_1", null);
    expect(String(f2.mock.calls[0][0])).toContain("verify_by_reference?tx_ref=bvl_1");
  });
  it("rejects a foreign transaction id (tx_ref mismatch or missing) and unsuccessful status", async () => {
    mockFetch({ ...good, data: { ...good.data, tx_ref: "someone_else" } });
    expect(await verifyFlutterwaveTransactionByTxRef("bvl_1", "555")).toBeNull();
    mockFetch({ ...good, data: { ...good.data, tx_ref: undefined } });
    expect(await verifyFlutterwaveTransactionByTxRef("bvl_1", "555")).toBeNull();
    mockFetch({ ...good, data: { ...good.data, status: "failed" } });
    expect(await verifyFlutterwaveTransactionByTxRef("bvl_1", "555")).toBeNull();
  });
});
