"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type ReturnState =
  | { status: "loading" }
  | { status: "success"; suiteId?: string; periodEnd?: string }
  | { status: "pending" }
  | { status: "failed"; message: string };

export default function CheckoutReturnPage() {
  const [state, setState] = useState<ReturnState>({ status: "loading" });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference =
      params.get("reference") ?? params.get("trxref") ?? params.get("tx_ref") ?? "";
    const transactionId = params.get("transaction_id") ?? "";

    if (!reference) {
      setState({
        status: "failed",
        message: "Missing payment reference.",
      });
      return;
    }

    let cancelled = false;
    const query = new URLSearchParams({ reference });
    if (transactionId) {
      query.set("transaction_id", transactionId);
    }

    fetch(`/api/checkout/verify?${query.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          status?: "success" | "pending" | "failed";
          error?: string;
          suiteId?: string;
          periodEnd?: string;
        };
        if (cancelled) return;
        if (res.ok && data.status === "success") {
          setState({
            status: "success",
            suiteId: data.suiteId,
            periodEnd: data.periodEnd,
          });
        } else if (data.status === "pending") {
          setState({ status: "pending" });
        } else {
          setState({
            status: "failed",
            message: data.error ?? "Payment was not completed.",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            status: "failed",
            message: "Unable to verify payment status right now.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#fbf7ee",
        color: "#13213b",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.75rem",
          display: "grid",
          gap: "1rem",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Checkout Status</h1>

        {state.status === "loading" && (
          <p style={{ fontSize: "0.95rem" }}>
            Verifying your payment with the provider...
          </p>
        )}

        {state.status === "success" && (
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <p
              style={{
                background: "#f0fdf4",
                color: "#166534",
                padding: "0.75rem",
                borderRadius: "8px",
                fontWeight: 600,
              }}
            >
              Payment confirmed and subscription active.
            </p>
            {state.suiteId && (
              <p style={{ fontSize: "0.9rem" }}>Suite: {state.suiteId}</p>
            )}
            {state.periodEnd && (
              <p style={{ fontSize: "0.9rem" }}>
                Active until:{" "}
                {new Date(state.periodEnd).toLocaleDateString("en-NG")}
              </p>
            )}
          </div>
        )}

        {state.status === "pending" && (
          <p
            role="status"
            style={{
              background: "#fefce8",
              color: "#854d0e",
              padding: "0.75rem",
              borderRadius: "8px",
              fontSize: "0.9rem",
            }}
          >
            Payment is still pending confirmation. Please check your account in a
            moment.
          </p>
        )}

        {state.status === "failed" && (
          <p
            role="alert"
            style={{
              background: "#fef2f2",
              color: "#991b1b",
              padding: "0.75rem",
              borderRadius: "8px",
              fontSize: "0.9rem",
            }}
          >
            {state.message}
          </p>
        )}

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link
            href="/account"
            style={{
              padding: "0.65rem 1rem",
              borderRadius: "8px",
              background: "#13213b",
              color: "#fbf7ee",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "0.875rem",
            }}
          >
            Go to Account
          </Link>
          <Link
            href="/plans"
            style={{
              padding: "0.65rem 1rem",
              borderRadius: "8px",
              border: "1px solid #13213b",
              color: "#13213b",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "0.875rem",
            }}
          >
            Back to Plans
          </Link>
        </div>
      </div>
    </main>
  );
}
