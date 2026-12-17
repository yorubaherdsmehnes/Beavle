"use client";

// Landing page for the emailed sign-in link (see /api/auth/email-signin for the link format).
//   same browser that asked for the link -> verify the token and go straight in
//   anywhere else (other device, in-app mail browser) -> show the code to type on the original page

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clearNonce, nonceMatches } from "../../../lib/auth/deviceNonce";
import { parseConfirmFragment } from "../../../lib/auth/signin-link";
import { getBrowserSupabase } from "../../../lib/supabase-browser";

type View = { kind: "working" } | { kind: "code"; code: string } | { kind: "failed" };

function Shell({ children }: { children: ReactNode }) {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#fbf7ee",
        color: "#13213b",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
        textAlign: "center",
      }}
    >
      <div style={{ display: "grid", gap: "0.85rem", maxWidth: "420px", justifyItems: "center" }}>
        {children}
      </div>
    </main>
  );
}

export function ConfirmClient() {
  const [view, setView] = useState<View>({ kind: "working" });
  const [copied, setCopied] = useState(false);
  // React StrictMode mounts effects twice in dev. The fragment is wiped from the address bar on
  // the first run, so the work must happen exactly once (and still update state afterwards).
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void (async () => {
      const { tokenHash, code, binding, returnTo } = parseConfirmFragment(window.location.hash);

      // Take the credential out of the address bar and history straight away.
      try {
        window.history.replaceState(null, "", window.location.pathname);
      } catch {
        /* ignore */
      }

      if (!tokenHash && !code) {
        setView({ kind: "failed" });
        return;
      }

      const sameBrowser = !!tokenHash && (await nonceMatches(binding));
      if (!sameBrowser) {
        setView(code ? { kind: "code", code } : { kind: "failed" });
        return;
      }

      try {
        const supabase = getBrowserSupabase();
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: "email" });
        if (error) {
          // Already used or expired. If we have the code, still let them finish by typing it.
          setView(code ? { kind: "code", code } : { kind: "failed" });
          return;
        }
        clearNonce();
        window.location.assign(returnTo);
      } catch {
        setView({ kind: "failed" });
      }
    })();
  }, []);

  if (view.kind === "working") {
    return (
      <Shell>
        <p style={{ fontSize: "0.95rem", opacity: 0.7 }}>Signing you in...</p>
      </Shell>
    );
  }

  if (view.kind === "failed") {
    return (
      <Shell>
        <p style={{ fontSize: "0.95rem" }}>
          This sign-in link has expired or was already used. Request a new one and use the most
          recent email.
        </p>
        <a href="/login" style={{ fontSize: "0.9rem", textDecoration: "underline" }}>
          Back to sign in
        </a>
      </Shell>
    );
  }

  return (
    <Shell>
      <p style={{ fontSize: "0.95rem" }}>
        Enter this code on the device where you started signing in to finish:
      </p>
      <p
        style={{
          userSelect: "all",
          fontFamily: "ui-monospace, Menlo, Consolas, monospace",
          fontSize: "2.1rem",
          fontWeight: 700,
          letterSpacing: "0.3em",
        }}
      >
        {view.code}
      </p>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard
            ?.writeText(view.code)
            .then(() => setCopied(true))
            .catch(() => {});
        }}
        style={{
          background: "none",
          border: "none",
          font: "inherit",
          fontSize: "0.9rem",
          textDecoration: "underline",
          cursor: "pointer",
          color: "inherit",
        }}
      >
        {copied ? "Copied" : "Copy code"}
      </button>
      <p style={{ fontSize: "0.8rem", opacity: 0.65 }}>
        Only the most recent email works. Didn&apos;t ask to sign in? You can close this page.
      </p>
    </Shell>
  );
}
