import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabase, getUser } from "@beavle/auth/server";
import { AccountClient, type ActiveAccessRow } from "./AccountClient";
import { identityLabel } from "../../lib/oauth-providers";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const { user } = await getUser(cookieStore);

  if (!user) {
    redirect("/login?return_to=/account");
  }

  const supabase = createServerSupabase(cookieStore);

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, company, phone")
    .eq("id", user.id)
    .maybeSingle();

  const { data: accessData } = await supabase
    .from("my_active_access")
    .select(
      "suite_id, suite_slug, suite_name, module_id, module_slug, module_name, period_start, period_end",
    );

  const identities = (user.identities ?? []).map((id) => ({
    id: id.id,
    identityId: id.identity_id,
    provider: id.provider,
    email: identityLabel(id.provider, id.identity_data),
  }));

  const emailConfirmed = Boolean(
    user.email && (user.email_confirmed_at || user.confirmed_at),
  );

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#fbf7ee",
        color: "#13213b",
        padding: "2rem 1rem",
      }}
    >
      <div style={{ maxWidth: "760px", margin: "0 auto" }}>
        <h1 style={{ fontSize: "1.75rem", marginBottom: "0.25rem" }}>
          Your Beavle Account
        </h1>
        <p style={{ fontSize: "0.9rem", opacity: 0.8, marginBottom: "1.5rem" }}>
          Manage your profile, linked providers, and active suite access.
        </p>

        <AccountClient
          userId={user.id}
          email={user.email ?? null}
          emailConfirmed={emailConfirmed}
          fullName={
            profile?.full_name ??
            (typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : "")
          }
          company={profile?.company ?? ""}
          phone={profile?.phone ?? ""}
          identities={identities}
          accessRows={(accessData ?? []) as ActiveAccessRow[]}
          message={params.message}
          error={params.error}
        />
      </div>
    </main>
  );
}
