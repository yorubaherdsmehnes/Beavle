"use client";

import Link from "next/link";
import { AuthProviders } from "../../components/AuthProviders";
import { EmailSignIn } from "../../components/EmailSignIn";
import { GoogleOneTap } from "../../components/GoogleOneTap";

export function SignupForm({ returnTo }: { returnTo: string }) {
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <GoogleOneTap returnTo={returnTo} />
      <AuthProviders returnTo={returnTo} mode="signin" />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          fontSize: "0.8rem",
          opacity: 0.7,
        }}
      >
        <hr style={{ flex: 1, borderColor: "rgba(19,33,59,0.15)" }} />
        <span>or with email</span>
        <hr style={{ flex: 1, borderColor: "rgba(19,33,59,0.15)" }} />
      </div>

      <EmailSignIn returnTo={returnTo} intent="signup" />

      <p style={{ fontSize: "0.875rem", textAlign: "center" }}>
        Already have an account?{" "}
        <Link
          href={`/login?return_to=${encodeURIComponent(returnTo)}`}
          style={{ fontWeight: 600, textDecoration: "underline" }}
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
