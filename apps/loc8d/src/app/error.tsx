"use client";
import { useEffect, useState } from "react";
import { reportError } from "@/lib/errors/client";

// Shown when a page crashes. Next.js hides the real server error in production and gives it a digest, which is
// printed in the Vercel logs next to the full error, so the digest doubles as the Error ID. Browser-only crashes
// (no digest) get an ID of their own that is reported to /api/log-error.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [id, setId] = useState<string>(error.digest ?? "");
  useEffect(() => {
    if (!error.digest) setId(reportError(error, "app/error-boundary"));
  }, [error]);
  return (
    <div role="alert" style={{ padding: "64px 24px", textAlign: "center" }}>
      <h1 style={{ fontSize: 22, marginBottom: 8 }}>This page is broken</h1>
      <p>We&apos;re trying to fix it.{id && <> Error ID: <code>{id}</code></>}</p>
      <button type="button" onClick={() => reset()} style={{ marginTop: 16 }}>Try again</button>
    </div>
  );
}
