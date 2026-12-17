"use client";

import { useState } from "react";
import { getBrowserSupabase } from "../lib/supabase-browser";
import { buildAuthCallbackUrl } from "../lib/auth-origin";

import { OAUTH_PROVIDERS, type OAuthProviderId } from "../lib/oauth-providers";

export type { OAuthProviderId };

export function AuthProviders({
  returnTo,
  mode = "signin",
}: {
  returnTo: string;
  mode?: "signin" | "link";
}) {
  const [loadingProvider, setLoadingProvider] = useState<OAuthProviderId | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  async function handleOAuth(provider: OAuthProviderId) {
    setError(null);
    setLoadingProvider(provider);

    try {
      const supabase = getBrowserSupabase();
      const redirectTo = buildAuthCallbackUrl(returnTo);

      if (mode === "link") {
        const { error: linkError } = await supabase.auth.linkIdentity({
          provider,
          options: { redirectTo },
        });
        if (linkError) {
          setError(linkError.message);
          setLoadingProvider(null);
        }
        return;
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start sign-in flow.",
      );
      setLoadingProvider(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.625rem" }}>
      {OAUTH_PROVIDERS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => handleOAuth(p.id)}
          disabled={loadingProvider !== null}
          style={{
            padding: "0.7rem 1rem",
            borderRadius: "8px",
            border: "1px solid #13213b",
            background: "#ffffff",
            color: "#13213b",
            fontWeight: 600,
            cursor: loadingProvider ? "not-allowed" : "pointer",
          }}
        >
          {loadingProvider === p.id
            ? "Redirecting..."
            : mode === "link"
              ? `Link ${p.name}`
              : `Continue with ${p.name}`}
        </button>
      ))}
      {error && (
        <p role="alert" style={{ color: "#991b1b", fontSize: "0.875rem" }}>
          {error}
        </p>
      )}
    </div>
  );
}
