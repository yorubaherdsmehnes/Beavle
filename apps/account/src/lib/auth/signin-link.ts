import { safeReturnTo } from "@beavle/auth";

// Shared by the server route (builds the emailed link) and /auth/confirm (reads it).
// The link is  <account origin>/auth/confirm#th=<token hash>&c=<code>&b=<sha256(nonce)>&rt=<return_to>
// Everything sits in the URL fragment, so none of it reaches server logs, and email link
// scanners (which only GET the page) never consume the token.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX_LENGTH = 254;

/** Trimmed, lower-cased email, or null if it does not look like one. */
export function normaliseEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > EMAIL_MAX_LENGTH || !EMAIL_RE.test(email)) return null;
  return email;
}

export function isNonceHash(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

export interface ConfirmFragmentInput {
  tokenHash: string;
  code?: string;
  nonceHash: string;
  returnTo: string;
}

export function buildConfirmFragment(input: ConfirmFragmentInput): string {
  const params = new URLSearchParams({ th: input.tokenHash });
  if (input.code) params.set("c", input.code);
  params.set("b", input.nonceHash);
  params.set("rt", input.returnTo);
  return params.toString();
}

export interface ParsedConfirmFragment {
  tokenHash: string | null;
  code: string | null;
  binding: string | null;
  /** Always validated through safeReturnTo, so it is safe to navigate to. */
  returnTo: string;
}

export function parseConfirmFragment(hash: string): ParsedConfirmFragment {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return {
    tokenHash: params.get("th"),
    code: params.get("c"),
    binding: params.get("b"),
    returnTo: safeReturnTo(params.get("rt")),
  };
}
