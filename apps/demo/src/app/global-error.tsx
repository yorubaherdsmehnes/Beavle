"use client";
import { useEffect, useState } from "react";
import { publicError, publicErrorFromDigest } from "@/lib/errors/client";

// Last-resort boundary: replaces the whole page (including the root layout) if the layout itself crashes.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [message, setMessage] = useState<string>(() => (error.digest ? publicErrorFromDigest(error.digest) : ""));
  useEffect(() => {
    if (!error.digest) setMessage(publicError(error, "app/global-error-boundary"));
  }, [error]);
  return (
    <html lang="en">
      <body>
        <div role="alert" style={{ padding: "64px 24px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>Something went wrong</h1>
          <p>{message.replace(/^Something went wrong\.\s*/, "")}</p>
          <button type="button" onClick={() => reset()} style={{ marginTop: 16 }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
