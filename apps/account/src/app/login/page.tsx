import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeReturnTo } from "@beavle/auth";
import { getUser } from "@beavle/auth/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ return_to?: string; error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.return_to);
  const cookieStore = await cookies();
  const { user } = await getUser(cookieStore);

  if (user) {
    redirect(returnTo);
  }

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
          maxWidth: "420px",
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.75rem",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", marginBottom: "0.25rem" }}>
          Sign in to Beavle
        </h1>
        <p style={{ fontSize: "0.9rem", opacity: 0.8, marginBottom: "1.25rem" }}>
          One account across every Beavle workspace.
        </p>
        {params.error && (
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
            {params.error}
          </p>
        )}
        {params.message && (
          <p
            style={{
              background: "#f0fdf4",
              color: "#166534",
              padding: "0.625rem",
              borderRadius: "6px",
              fontSize: "0.875rem",
              marginBottom: "1rem",
            }}
          >
            {params.message}
          </p>
        )}
        <LoginForm returnTo={returnTo} />
      </div>
    </main>
  );
}
