"use client";

import { useEffect, useState, type FormEvent } from "react";
import { clearNonce, getOrCreateNonceHash } from "../lib/auth/deviceNonce";
import { getBrowserSupabase } from "../lib/supabase-browser";

const RESEND_COOLDOWN_SECONDS = 30;

const inputStyle = {
  padding: "0.65rem 0.75rem",
  borderRadius: "8px",
  border: "1px solid rgba(19,33,59,0.25)",
} as const;

const primaryButton = (disabled: boolean) =>
  ({
    padding: "0.75rem 1rem",
    borderRadius: "8px",
    border: "none",
    background: "#13213b",
    color: "#fbf7ee",
    fontWeight: 600,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.6 : 1,
  }) as const;

const linkButton = {
  background: "none",
  border: "none",
  padding: 0,
  font: "inherit",
  fontSize: "0.85rem",
  textDecoration: "underline",
  cursor: "pointer",
  color: "inherit",
} as const;

/**
 * Passwordless sign-in AND sign-up: enter an email, get one message with a sign-in link.
 * Opening the link in this browser signs you in; opening it elsewhere shows a code to type here.
 */
export function EmailSignIn({
  returnTo,
  intent,
}: {
  returnTo: string;
  intent: "signin" | "signup";
}) {
  const [stage, setStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"idle" | "sending" | "verifying">("idle");
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cooldownUntil) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= cooldownUntil) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const secondsLeft = cooldownUntil ? Math.max(0, Math.ceil((cooldownUntil - now) / 1000)) : 0;

  async function requestEmail(): Promise<void> {
    setBusy("sending");
    setError(null);
    try {
      const nonceHash = await getOrCreateNonceHash();
      const res = await fetch("/api/auth/email-signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), returnTo, nonceHash }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
        setError(
          typeof body?.error === "string"
            ? body.error
            : "Something went wrong. Please try again.",
        );
        return;
      }
      setStage("code");
      setCode("");
      setNow(Date.now());
      setCooldownUntil(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy("idle");
    }
  }

  function handleEmailSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void requestEmail();
  }

  async function handleCodeSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy("verifying");
    setError(null);
    try {
      const supabase = getBrowserSupabase();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type: "email",
      });
      if (verifyError) {
        setError(
          "That code didn't work. It may be wrong or expired. Check the latest email, or request a new one.",
        );
        setBusy("idle");
        return;
      }
      clearNonce();
      window.location.assign(returnTo);
    } catch {
      setError("Network problem. Check your connection and try again.");
      setBusy("idle");
    }
  }

  if (stage === "email") {
    return (
      <form onSubmit={handleEmailSubmit} style={{ display: "grid", gap: "0.85rem" }}>
        <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
          <span>Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
          />
        </label>
        {error && (
          <p role="alert" style={{ color: "#991b1b", fontSize: "0.875rem" }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy !== "idle"} style={primaryButton(busy !== "idle")}>
          {busy === "sending"
            ? "Sending..."
            : intent === "signup"
              ? "Create account with email"
              : "Continue with email"}
        </button>
        <p style={{ fontSize: "0.8rem", opacity: 0.7, textAlign: "center" }}>
          No password. We&apos;ll email you a sign-in link.
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={handleCodeSubmit} style={{ display: "grid", gap: "0.85rem" }}>
      <div style={{ textAlign: "center", display: "grid", gap: "0.4rem" }}>
        <p style={{ fontSize: "0.95rem" }}>
          We emailed a sign-in link to <strong>{email.trim()}</strong>.
        </p>
        <p style={{ fontSize: "0.85rem", opacity: 0.75 }}>
          Open it on this device to sign in. If you open it on another device, it will show a code: type that code here.
        </p>
      </div>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Sign-in code"
        placeholder="Code shown on the other device"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
        style={{
          ...inputStyle,
          textAlign: "center",
          fontFamily: "ui-monospace, Menlo, Consolas, monospace",
          letterSpacing: "0.3em",
        }}
      />
      {error && (
        <p role="alert" style={{ color: "#991b1b", fontSize: "0.875rem" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy !== "idle" || code.length < 6}
        style={primaryButton(busy !== "idle" || code.length < 6)}
      >
        {busy === "verifying" ? "Verifying..." : "Verify and sign in"}
      </button>
      <p style={{ fontSize: "0.8rem", opacity: 0.7, textAlign: "center" }}>
        Only the most recent email works.
      </p>
      <div style={{ display: "flex", justifyContent: "center", gap: "1.25rem" }}>
        <button
          type="button"
          onClick={() => void requestEmail()}
          disabled={secondsLeft > 0 || busy !== "idle"}
          style={{
            ...linkButton,
            opacity: secondsLeft > 0 || busy !== "idle" ? 0.5 : 1,
            cursor: secondsLeft > 0 || busy !== "idle" ? "not-allowed" : "pointer",
          }}
        >
          {busy === "sending"
            ? "Sending..."
            : secondsLeft > 0
              ? `Resend in ${secondsLeft}s`
              : "Resend email"}
        </button>
        <button
          type="button"
          onClick={() => {
            setStage("email");
            setCode("");
            setError(null);
            setCooldownUntil(null);
          }}
          style={linkButton}
        >
          Use a different email
        </button>
      </div>
    </form>
  );
}
