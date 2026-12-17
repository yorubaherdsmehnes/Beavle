import "server-only";

import { providerFetch } from "./provider-http";

export interface VerifiedProviderPayment {
  verified: boolean;
  providerTxRef: string;
  amountNaira: number;
  currency: string;
  customerRef: string | null;
  subscriptionRef: string | null;
}

export async function verifyPaystackTransaction(
  reference: string,
): Promise<VerifiedProviderPayment | null> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey || !reference) {
    return null;
  }

  const res = await providerFetch<{
    status?: boolean;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      id?: number | string;
      reference?: string;
      customer?: { customer_code?: string; email?: string };
    };
  }>(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
    },
  );

  const json = res?.ok ? res.json : null;
  if (!json?.status || json.data?.status !== "success") {
    return null;
  }
  if (json.data.reference && json.data.reference !== reference) {
    return null;
  }

  const koboAmount = Number(json.data.amount ?? 0);
  const txRef = String(json.data.id ?? json.data.reference ?? reference);

  return {
    verified: true,
    providerTxRef: txRef,
    amountNaira: koboAmount / 100,
    currency: String(json.data.currency ?? ""),
    customerRef: json.data.customer?.customer_code ?? null,
    subscriptionRef: null,
  };
}

export async function verifyFlutterwaveTransactionByTxRef(
  txRef: string,
  transactionId?: string | null,
): Promise<VerifiedProviderPayment | null> {
  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secretKey || !txRef) {
    return null;
  }

  const endpoint = transactionId
    ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`
    : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`;

  const res = await providerFetch<{
    status?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      id?: number | string;
      tx_ref?: string;
      customer?: { id?: number | string; email?: string };
    };
  }>(endpoint, {
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
  });

  const json = res?.ok ? res.json : null;
  if (json?.status !== "success" || json.data?.status !== "successful") {
    return null;
  }

  // The reference MUST come back and match exactly (guards against a foreign transaction_id).
  if (json.data.tx_ref !== txRef) {
    return null;
  }

  return {
    verified: true,
    providerTxRef: String(json.data.id ?? txRef),
    amountNaira: Number(json.data.amount ?? 0),
    currency: String(json.data.currency ?? ""),
    customerRef:
      json.data.customer?.id !== undefined ? String(json.data.customer.id) : null,
    subscriptionRef: null,
  };
}
