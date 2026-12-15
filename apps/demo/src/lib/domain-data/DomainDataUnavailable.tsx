"use client";
// Shown instead of the app when the HOMES+WaVES API can't be reached / returns bad data. There is no bundled copy by
// design, so the user gets a clear message and a retry rather than stale or missing numbers.
import { useRouter } from "next/navigation";
import { useTransition } from "react";

const MESSAGES: Record<string, string> = {
  not_configured: "The market data service isn't configured for this deployment (set HOMES_WAVES_API_URL on the server).",
  unreachable: "We couldn't reach the market data service just now.",
  invalid: "The market data service returned something we couldn't use.",
};
export function DomainDataUnavailable({ code, detail }: { code: string; detail?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="shell">
      <div className="wrap">
        <div role="alert" style={{ marginTop: 64 }}>
          <h1>We need live market data</h1>
          <p>{MESSAGES[code] ?? MESSAGES.unreachable} Your work is safe, try again in a moment.</p>
          <button type="button" onClick={() => start(() => router.refresh())} disabled={pending}>
            {pending ? "Retrying…" : "Try again"}
          </button>
          {detail ? <p className="detail">{detail}</p> : null}
        </div>
      </div>
    </div>
  );
}
