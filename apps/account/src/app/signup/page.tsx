import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeReturnTo } from "@beavle/auth";
import { getUser } from "@beavle/auth/server";
import { SignupForm } from "./SignupForm";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ return_to?: string }>;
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
          Create your Beavle account
        </h1>
        <p style={{ fontSize: "0.9rem", opacity: 0.8, marginBottom: "1.25rem" }}>
          One account for every Beavle app. No password, just your email.
        </p>
        <SignupForm returnTo={returnTo} />
      </div>
    </main>
  );
}
