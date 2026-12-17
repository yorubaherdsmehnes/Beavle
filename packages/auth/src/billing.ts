import { getSuite, priceWithVat } from "@beavle/config";
import { SUITE_SLUGS, type SuiteSlug } from "@beavle/types";

export type PaymentProvider = "paystack" | "flutterwave";

export const BILLING_PERIOD_DAYS = 30;
export const MS_PER_DAY = 86_400_000;

export interface ComputedAmount {
  suiteSlug: SuiteSlug;
  exVatNaira: number;
  vatNaira: number;
  totalNaira: number;
  kobo: number;
  currency: "NGN";
}

export function isPaidSuiteSlug(value: string): value is SuiteSlug {
  return (SUITE_SLUGS as readonly string[]).includes(value);
}

export function computeAmount(suiteSlug: string): ComputedAmount {
  if (!isPaidSuiteSlug(suiteSlug)) {
    throw new Error(`Invalid or non-billable suite slug: ${suiteSlug}`);
  }
  const suite = getSuite(suiteSlug);
  if (!suite) {
    throw new Error(`Suite not found in catalog: ${suiteSlug}`);
  }
  const exVatNaira = suite.priceNaira;
  const totalNaira = priceWithVat(exVatNaira);
  const vatNaira = totalNaira - exVatNaira;
  const kobo = totalNaira * 100;

  return {
    suiteSlug,
    exVatNaira,
    vatNaira,
    totalNaira,
    kobo,
    currency: "NGN",
  };
}

export interface SubscriptionPeriodInput {
  now: Date;
  existingPeriodEnd: Date | null;
  existingStatus?: string | null;
}

export interface ComputedPeriod {
  periodStart: Date;
  periodEnd: Date;
  stackedFromExisting: boolean;
}

export function computePeriod(input: SubscriptionPeriodInput): ComputedPeriod {
  const { now, existingPeriodEnd, existingStatus } = input;
  const hasActiveStackableEnd =
    existingStatus === "active" &&
    existingPeriodEnd instanceof Date &&
    !Number.isNaN(existingPeriodEnd.getTime()) &&
    existingPeriodEnd.getTime() > now.getTime();

  const periodStart = hasActiveStackableEnd ? existingPeriodEnd : now;
  const periodEnd = new Date(
    periodStart.getTime() + BILLING_PERIOD_DAYS * MS_PER_DAY,
  );

  return {
    periodStart,
    periodEnd,
    stackedFromExisting: hasActiveStackableEnd,
  };
}

export function isCheckoutEnabled(envValue?: string): boolean {
  const raw = (envValue ?? process.env.CHECKOUT_ENABLED ?? "false")
    .trim()
    .toLowerCase();
  return raw === "true" || raw === "1";
}
