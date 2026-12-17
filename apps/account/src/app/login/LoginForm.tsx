"use client";

import Link from "next/link";
import { AuthProviders } from "../../components/AuthProviders";
import { EmailSignIn } from "../../components/EmailSignIn";
import { GoogleOneTap } from "../../components/GoogleOneTap";

export function LoginForm({ returnTo }: { returnTo: string }) {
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

      <EmailSignIn returnTo={returnTo} intent="signin" />

      <p style={{ fontSize: "0.875rem", textAlign: "center" }}>
        New to Beavle?{" "}
        <Link
          href={`/signup?return_to=${encodeURIComponent(returnTo)}`}
          style={{ fontWeight: 600, textDecoration: "underline" }}
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
