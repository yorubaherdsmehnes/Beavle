import { describe, expect, it } from "vitest";
import { computeAmount, computePeriod, isCheckoutEnabled } from "../billing";

describe("computeAmount", () => {
  it("computes VAT and kobo for all three suites", () => {
    const eazy = computeAmount("eazybuild");
    expect(eazy.exVatNaira).toBe(25000);
    expect(eazy.totalNaira).toBe(26875);
    expect(eazy.vatNaira).toBe(1875);
    expect(eazy.kobo).toBe(2687500);
    expect(eazy.currency).toBe("NGN");

    const diaspora = computeAmount("diaspora");
    expect(diaspora.exVatNaira).toBe(35000);
    expect(diaspora.totalNaira).toBe(37625);
    expect(diaspora.vatNaira).toBe(2625);
    expect(diaspora.kobo).toBe(3762500);

    const devs = computeAmount("developers");
    expect(devs.exVatNaira).toBe(150000);
    expect(devs.totalNaira).toBe(161250);
    expect(devs.vatNaira).toBe(11250);
    expect(devs.kobo).toBe(16125000);
  });

  it("rejects free or unknown suite slugs", () => {
    expect(() => computeAmount("free")).toThrow();
    expect(() => computeAmount("unknown")).toThrow();
  });
});

describe("computePeriod", () => {
  it("starts at now and adds 30 days when there is no active subscription", () => {
    const now = new Date("2027-01-10T00:00:00.000Z");
    const result = computePeriod({ now, existingPeriodEnd: null });
    expect(result.stackedFromExisting).toBe(false);
    expect(result.periodStart.toISOString()).toBe("2027-01-10T00:00:00.000Z");
    expect(result.periodEnd.toISOString()).toBe("2027-02-09T00:00:00.000Z");
  });

  it("stacks onto existing current_period_end when currently active", () => {
    const now = new Date("2027-01-10T00:00:00.000Z");
    const existingEnd = new Date("2027-01-25T00:00:00.000Z");
    const result = computePeriod({
      now,
      existingPeriodEnd: existingEnd,
      existingStatus: "active",
    });
    expect(result.stackedFromExisting).toBe(true);
    expect(result.periodStart.toISOString()).toBe("2027-01-25T00:00:00.000Z");
    expect(result.periodEnd.toISOString()).toBe("2027-02-24T00:00:00.000Z");
  });

  it("starts at now when the previous period already expired", () => {
    const now = new Date("2027-02-15T00:00:00.000Z");
    const expiredEnd = new Date("2027-02-01T00:00:00.000Z");
    const result = computePeriod({
      now,
      existingPeriodEnd: expiredEnd,
      existingStatus: "active",
    });
    expect(result.stackedFromExisting).toBe(false);
    expect(result.periodStart.toISOString()).toBe("2027-02-15T00:00:00.000Z");
    expect(result.periodEnd.toISOString()).toBe("2027-03-17T00:00:00.000Z");
  });
});

describe("isCheckoutEnabled", () => {
  it("defaults to false unless explicitly enabled", () => {
    expect(isCheckoutEnabled(undefined)).toBe(false);
    expect(isCheckoutEnabled("false")).toBe(false);
    expect(isCheckoutEnabled("true")).toBe(true);
  });
});
