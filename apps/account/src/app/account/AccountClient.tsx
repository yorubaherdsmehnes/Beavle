"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthProviders } from "../../components/AuthProviders";
import { getBrowserSupabase } from "../../lib/supabase-browser";
import { providerName } from "../../lib/oauth-providers";

export interface LinkedIdentityItem {
  id: string;
  identityId: string;
  provider: string;
  email?: string;
}

export interface ActiveAccessRow {
  suite_id: string | null;
  suite_slug: string | null;
  suite_name: string | null;
  module_id: string | null;
  module_slug: string | null;
  module_name: string | null;
  period_start: string | null;
  period_end: string | null;
}

export function AccountClient({
  userId,
  email,
  emailConfirmed,
  fullName,
  company,
  phone,
  identities,
  accessRows,
  message,
  error,
}: {
  userId: string;
  email: string | null;
  emailConfirmed: boolean;
  fullName: string;
  company: string;
  phone: string;
  identities: LinkedIdentityItem[];
  accessRows: ActiveAccessRow[];
  message?: string;
  error?: string;
}) {
  const [nameInput, setNameInput] = useState(fullName);
  const [companyInput, setCompanyInput] = useState(company);
  const [phoneInput, setPhoneInput] = useState(phone);
  const [emailInput, setEmailInput] = useState(email ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [savingEmail, setSavingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileStatus(null);
    setProfileError(null);

    try {
      const supabase = getBrowserSupabase();
      const { error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: userId,
            full_name: nameInput.trim() || null,
            company: companyInput.trim() || null,
            phone: phoneInput.trim() || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );

      if (error) {
        setProfileError(error.message);
      } else {
        setProfileStatus("Profile saved.");
      }
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not update profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddOrVerifyEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingEmail(true);
    setEmailStatus(null);
    setEmailError(null);

    try {
      const supabase = getBrowserSupabase();
      const { error } = await supabase.auth.updateUser({
        email: emailInput.trim(),
      });
      if (error) {
        setEmailError(error.message);
      } else {
        setEmailStatus(
          "Verification link sent. Please confirm it from your inbox.",
        );
      }
    } catch (err) {
      setEmailError(
        err instanceof Error ? err.message : "Unable to update email.",
      );
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleDeleteAccount() {
    if (deletePhrase !== "DELETE") {
      return;
    }
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setDeleteError(body.error ?? "Failed to delete account.");
        setDeleting(false);
        return;
      }

      const supabase = getBrowserSupabase();
      await supabase.auth.signOut().catch(() => {});
      window.location.assign("/login?message=Account+deleted");
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Account deletion error.",
      );
      setDeleting(false);
    }
  }

  const suiteSummary = new Map<
    string,
    { suiteName: string; periodEnd: string | null; modules: string[] }
  >();
  for (const row of accessRows) {
    const key = row.suite_slug ?? row.suite_id ?? "unknown";
    const current = suiteSummary.get(key) ?? {
      suiteName: row.suite_name ?? key,
      periodEnd: row.period_end,
      modules: [],
    };
    if (row.module_name && !current.modules.includes(row.module_name)) {
      current.modules.push(row.module_name);
    }
    if (row.period_end) {
      current.periodEnd = row.period_end;
    }
    suiteSummary.set(key, current);
  }

  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      {error && (
        <p
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#991b1b",
            padding: "0.75rem 1rem",
            borderRadius: "8px",
            fontSize: "0.9rem",
          }}
        >
          {error}
        </p>
      )}

      {message && (
        <p
          style={{
            background: "#f0fdf4",
            color: "#166534",
            padding: "0.75rem 1rem",
            borderRadius: "8px",
            fontSize: "0.9rem",
          }}
        >
          {message}
        </p>
      )}

      <section
        style={{
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.25rem",
        }}
      >
        <h2 style={{ fontSize: "1.1rem", marginBottom: "0.4rem" }}>
          Email & Verification
        </h2>
        {!email || !emailConfirmed ? (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <p
              role="status"
              style={{
                background: "#fefce8",
                color: "#854d0e",
                padding: "0.75rem",
                borderRadius: "8px",
                fontSize: "0.9rem",
              }}
            >
              Add and verify your email so you can recover your account and link
              other sign-in providers safely.
            </p>
            <form
              onSubmit={handleAddOrVerifyEmail}
              style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
            >
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                style={{
                  flex: "1 1 220px",
                  padding: "0.6rem 0.75rem",
                  borderRadius: "8px",
                  border: "1px solid rgba(19,33,59,0.25)",
                }}
              />
              <button
                type="submit"
                disabled={savingEmail}
                style={{
                  padding: "0.6rem 1rem",
                  borderRadius: "8px",
                  border: "none",
                  background: "#13213b",
                  color: "#fbf7ee",
                  fontWeight: 600,
                  cursor: savingEmail ? "not-allowed" : "pointer",
                }}
              >
                {savingEmail ? "Sending..." : "Save & verify email"}
              </button>
            </form>
            {emailStatus && (
              <p style={{ color: "#166534", fontSize: "0.875rem" }}>
                {emailStatus}
              </p>
            )}
            {emailError && (
              <p role="alert" style={{ color: "#991b1b", fontSize: "0.875rem" }}>
                {emailError}
              </p>
            )}
          </div>
        ) : (
          <p style={{ fontSize: "0.9rem" }}>
            <strong>{email}</strong> (Verified)
          </p>
        )}
      </section>

      <section
        style={{
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.25rem",
        }}
      >
        <h2 style={{ fontSize: "1.1rem", marginBottom: "0.75rem" }}>Profile</h2>
        <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: "0.85rem" }}>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.9rem" }}>
            <span>Full name</span>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              style={{
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid rgba(19,33,59,0.25)",
              }}
            />
          </label>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.9rem" }}>
            <span>Company</span>
            <input
              type="text"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
              style={{
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid rgba(19,33,59,0.25)",
              }}
            />
          </label>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.9rem" }}>
            <span>Phone</span>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              style={{
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid rgba(19,33,59,0.25)",
              }}
            />
          </label>

          {profileStatus && (
            <p style={{ color: "#166534", fontSize: "0.875rem" }}>
              {profileStatus}
            </p>
          )}
          {profileError && (
            <p role="alert" style={{ color: "#991b1b", fontSize: "0.875rem" }}>
              {profileError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            style={{
              justifySelf: "start",
              padding: "0.65rem 1.1rem",
              borderRadius: "8px",
              border: "none",
              background: "#13213b",
              color: "#fbf7ee",
              fontWeight: 600,
              cursor: savingProfile ? "not-allowed" : "pointer",
            }}
          >
            {savingProfile ? "Saving..." : "Save profile"}
          </button>
        </form>
      </section>

      <section
        style={{
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.25rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ fontSize: "1.1rem", margin: 0 }}>
            Active Plans & Modules
          </h2>
          <Link
            href="/plans"
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              background: "#13213b",
              color: "#fbf7ee",
              textDecoration: "none",
              fontSize: "0.875rem",
              fontWeight: 600,
            }}
          >
            View plans / Renew
          </Link>
        </div>

        {suiteSummary.size === 0 ? (
          <p style={{ fontSize: "0.9rem", opacity: 0.8 }}>
            No active paid suites right now.
          </p>
        ) : (
          <ul style={{ display: "grid", gap: "0.75rem", paddingLeft: "1.1rem" }}>
            {Array.from(suiteSummary.entries()).map(([slug, info]) => (
              <li key={slug} style={{ fontSize: "0.9rem" }}>
                <strong>{info.suiteName}</strong>
                {info.periodEnd && (
                  <span>
                    {" "}
                    — active through{" "}
                    {new Date(info.periodEnd).toLocaleDateString("en-NG")}
                  </span>
                )}
                {info.modules.length > 0 && (
                  <div style={{ fontSize: "0.825rem", opacity: 0.8 }}>
                    Modules: {info.modules.join(", ")}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        style={{
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.25rem",
        }}
      >
        <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
          Linked Providers
        </h2>
        <p style={{ fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.75rem" }}>
          Connected methods:{" "}
          {identities
            .map((i) =>
              i.email
                ? `${providerName(i.provider)} (${i.email})`
                : providerName(i.provider),
            )
            .join(", ") || "None"}
        </p>
        <AuthProviders returnTo="/account" mode="link" />
      </section>

      <section
        style={{
          background: "#ffffff",
          border: "1px solid rgba(19,33,59,0.14)",
          borderRadius: "12px",
          padding: "1.25rem",
          display: "grid",
          gap: "1rem",
        }}
      >
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            style={{
              padding: "0.6rem 1rem",
              borderRadius: "8px",
              border: "1px solid #13213b",
              background: "transparent",
              color: "#13213b",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Sign out
          </button>
        </form>

        <div
          style={{
            borderTop: "1px solid rgba(19,33,59,0.12)",
            paddingTop: "1rem",
          }}
        >
          <h3 style={{ fontSize: "1rem", color: "#991b1b", marginBottom: "0.35rem" }}>
            Delete account
          </h3>
          <p style={{ fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.75rem" }}>
            Permanently deletes your Beavle login, profile, and subscription records.
          </p>

          {!confirmDeleteOpen ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              style={{
                padding: "0.55rem 0.9rem",
                borderRadius: "8px",
                border: "1px solid #991b1b",
                background: "#fff5f5",
                color: "#991b1b",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Delete my account...
            </button>
          ) : (
            <div style={{ display: "grid", gap: "0.65rem", maxWidth: "360px" }}>
              <label style={{ fontSize: "0.85rem" }}>
                Type <strong>DELETE</strong> to confirm:
                <input
                  type="text"
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  style={{
                    display: "block",
                    width: "100%",
                    marginTop: "0.35rem",
                    padding: "0.55rem 0.7rem",
                    borderRadius: "8px",
                    border: "1px solid #991b1b",
                  }}
                />
              </label>
              {deleteError && (
                <p role="alert" style={{ color: "#991b1b", fontSize: "0.85rem" }}>
                  {deleteError}
                </p>
              )}
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  disabled={deletePhrase !== "DELETE" || deleting}
                  onClick={handleDeleteAccount}
                  style={{
                    padding: "0.55rem 0.9rem",
                    borderRadius: "8px",
                    border: "none",
                    background: "#991b1b",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor:
                      deletePhrase !== "DELETE" || deleting
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {deleting ? "Deleting..." : "Permanently delete"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteOpen(false);
                    setDeletePhrase("");
                  }}
                  style={{
                    padding: "0.55rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid rgba(19,33,59,0.25)",
                    background: "transparent",
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
