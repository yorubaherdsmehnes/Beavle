"use client";

import { useEffect, useRef, useState } from "react";
import { getBrowserSupabase } from "../lib/supabase-browser";
import { createOneTapNonce } from "../lib/onetap-nonce";

const GSI_SRC = "https://accounts.google.com/gsi/client";

interface CredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize(config: Record<string, unknown>): void;
  prompt(): void;
  cancel(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

function loadGsi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SRC}"]`,
    );
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("gsi load failed")), {
      once: true,
    });
    if (!existing) {
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * Google One Tap sign-in. Renders nothing visible itself (Google draws the prompt).
 * Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID; silently does nothing when it is missing.
 */
export function GoogleOneTap({ returnTo }: { returnTo: string }) {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    let cancelled = false;

    async function start() {
      try {
        const nonce = await createOneTapNonce();
        await loadGsi();
        if (cancelled || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          auto_select: false,
          cancel_on_tap_outside: false,
          use_fedcm_for_prompt: true,
          context: "signin",
          callback: async (response: CredentialResponse) => {
            if (!response.credential) return;
            setError(null);
            const supabase = getBrowserSupabase();
            const { error: signInError } = await supabase.auth.signInWithIdToken({
              provider: "google",
              token: response.credential,
              nonce: nonce.raw,
            });
            if (signInError) {
              setError(signInError.message);
              return;
            }
            window.location.assign(returnTo);
          },
        });
        window.google.accounts.id.prompt();
      } catch {
        // One Tap is a convenience: if the script is blocked, the normal buttons still work.
      }
    }

    // React StrictMode mounts twice in dev; only prompt once.
    if (!started.current) {
      started.current = true;
      void start();
    }

    return () => {
      cancelled = true;
      window.google?.accounts?.id?.cancel();
    };
  }, [returnTo]);

  if (!error) return null;
  return (
    <p
      role="alert"
      style={{
        background: "#fef2f2",
        color: "#991b1b",
        padding: "0.625rem",
        borderRadius: "6px",
        fontSize: "0.875rem",
        marginBottom: "1rem",
      }}
    >
      {error}
    </p>
  );
}
