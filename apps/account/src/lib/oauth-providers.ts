export type OAuthProviderId = "google" | "x" | "linkedin_oidc";

export const OAUTH_PROVIDERS: ReadonlyArray<{ id: OAuthProviderId; name: string }> = [
  { id: "google", name: "Google" },
  { id: "x", name: "X" },
  { id: "linkedin_oidc", name: "LinkedIn" },
];

const NAMES: Record<string, string> = {
  ...Object.fromEntries(OAUTH_PROVIDERS.map((p) => [p.id, p.name])),
  // Legacy OAuth 1.0a provider id, in case an older identity exists.
  twitter: "X",
  email: "Email",
};

/** Human label for a Supabase identity provider id ("x" -> "X"). Unknown ids pass through. */
export function providerName(provider: string): string {
  return NAMES[provider] ?? provider;
}

/**
 * Short display string for a linked identity: the email when the provider gave one,
 * otherwise (X often gives none) the @handle. Returns undefined when neither is present.
 */
export function identityLabel(
  provider: string,
  identityData: Record<string, unknown> | null | undefined,
): string | undefined {
  const data = identityData ?? {};
  const email = data.email;
  if (typeof email === "string" && email) return email;

  if (provider === "x" || provider === "twitter") {
    for (const key of ["user_name", "preferred_username", "username"]) {
      const v = data[key];
      if (typeof v === "string" && v) return `@${v.replace(/^@/, "")}`;
    }
  }
  return undefined;
}
