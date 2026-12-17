"use client";

import { useState } from "react";
import type { PaymentProvider } from "@beavle/auth";

export interface SuiteCardItem {
  slug: string;
  name: string;
  blurb: string;
  exVatNaira: number;
  vatNaira: number;
  totalNaira: number;
  moduleNames: string[];
}

function formatNgn(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}

export function PlansClient({
  suites,
  isSignedIn,
  checkoutEnabled,
}: {
  suites: SuiteCardItem[];
  isSignedIn: boolean;
  checkoutEnabled: boolean;
}) {
  const [providerBySuite, setProviderBySuite] = useState<
    Record<string, PaymentProvider>
  >({});
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(suiteSlug: string) {
    setError(null);

    if (!isSignedIn) {
      window.location.assign("/login?return_to=/plans");
      return;
    }

    if (!checkoutEnabled) {
      return;
    }

    const provider = providerBySuite[suiteSlug] ?? "paystack";
    const key = `${suiteSlug}:${provider}`;
    setLoadingKey(key);

    try {
      const res = await fetch("/api/checkout/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suiteSlug, provider }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        setError(data.error ?? "Unable to start checkout.");
        setLoadingKey(null);
        return;
      }

      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout request failed.");
      setLoadingKey(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {error && (
        <p role="alert" style={{ color: "#991b1b", fontSize: "0.9rem" }}>
          {error}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "1.25rem",
        }}
      >
        {suites.map((suite) => {
          const selectedProvider = providerBySuite[suite.slug] ?? "paystack";
          const isLoading = loadingKey === `${suite.slug}:${selectedProvider}`;

          return (
            <article
              key={suite.slug}
              style={{
                background: "#ffffff",
                border: "1px solid rgba(19,33,59,0.14)",
                borderRadius: "12px",
                padding: "1.35rem",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <div>
                <h2 style={{ fontSize: "1.25rem", marginBottom: "0.35rem" }}>
                  {suite.name}
                </h2>
                <p style={{ fontSize: "0.875rem", opacity: 0.8, marginBottom: "0.85rem" }}>
                  {suite.blurb}
                </p>

                <div
                  style={{
                    fontSize: "0.85rem",
                    background: "#fbf7ee",
                    padding: "0.75rem",
                    borderRadius: "8px",
                    marginBottom: "0.85rem",
                  }}
                >
                  <div>Ex-VAT: {formatNgn(suite.exVatNaira)}</div>
                  <div>VAT (7.5%): {formatNgn(suite.vatNaira)}</div>
                  <div style={{ fontWeight: 700, fontSize: "1rem", marginTop: "0.25rem" }}>
                    Total: {formatNgn(suite.totalNaira)} / 30 days
                  </div>
                </div>

                <div style={{ fontSize: "0.85rem" }}>
                  <strong>Included modules:</strong>
                  <ul style={{ marginTop: "0.35rem", paddingLeft: "1.1rem" }}>
                    {suite.moduleNames.map((mod) => (
                      <li key={mod}>{mod}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div style={{ display: "grid", gap: "0.6rem" }}>
                <label style={{ fontSize: "0.825rem", display: "grid", gap: "0.25rem" }}>
                  <span>Payment provider</span>
                  <select
                    value={selectedProvider}
                    onChange={(e) =>
                      setProviderBySuite((prev) => ({
                        ...prev,
                        [suite.slug]: e.target.value as PaymentProvider,
                      }))
                    }
                    style={{
                      padding: "0.5rem 0.65rem",
                      borderRadius: "8px",
                      border: "1px solid rgba(19,33,59,0.25)",
                      background: "#ffffff",
                    }}
                  >
                    <option value="paystack">Paystack</option>
                    <option value="flutterwave">Flutterwave</option>
                  </select>
                </label>

                <button
                  type="button"
                  disabled={!checkoutEnabled || isLoading}
                  onClick={() => startCheckout(suite.slug)}
                  style={{
                    padding: "0.7rem 1rem",
                    borderRadius: "8px",
                    border: "none",
                    background: checkoutEnabled ? "#13213b" : "#94a3b8",
                    color: "#fbf7ee",
                    fontWeight: 600,
                    cursor:
                      !checkoutEnabled || isLoading
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {!checkoutEnabled
                    ? "Coming soon"
                    : !isSignedIn
                      ? "Sign in to subscribe"
                      : isLoading
                        ? "Redirecting..."
                        : "Subscribe / Renew"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
