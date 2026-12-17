import "server-only";

// The one sign-in email: a single button (magic link). No code. The link signs you in in any browser.
//
// Server-only env vars: RESEND_API_KEY, AUTH_EMAIL_FROM (an address on a Resend-verified domain),
// AUTH_EMAIL_FROM_NAME (optional display name).

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export interface SignInEmailInput {
  to: string;
  link: string;
  expiresInMinutes: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSignInEmail({ link, expiresInMinutes }: Omit<SignInEmailInput, "to">) {
  const subject = "Your Beavle sign-in link";
  const preview = `Tap to sign in. Expires in ${expiresInMinutes} minutes.`;

  const text = [
    "Sign in to Beavle",
    "",
    "Tap this link to sign in:",
    link,
    "",
    `The link expires in ${expiresInMinutes} minutes, and only the most recent email works.`,
    "If you didn't ask to sign in, you can ignore this email. Nobody can get in without it.",
  ].join("\n");

  const safeLink = escapeHtml(link);
  const html = `
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#13213b;max-width:480px;margin:0 auto;padding:24px;">
  <p style="font-size:20px;font-weight:700;margin:0 0 20px;">Beavle</p>
  <p style="font-size:16px;margin:0 0 20px;">Tap the button to sign in. No password needed.</p>
  <p style="margin:0 0 28px;">
    <a href="${safeLink}" style="display:inline-block;background:#13213b;color:#fbf7ee;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Sign in to Beavle</a>
  </p>
  <p style="font-size:12px;color:#6b7690;margin:0;">The link expires in ${expiresInMinutes} minutes, and only the most recent email works. If you didn't ask to sign in, you can ignore this email.</p>
</div>`.trim();

  return { subject, text, html };
}

export async function sendSignInEmail(input: SignInEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.AUTH_EMAIL_FROM;
  if (!apiKey || !fromAddress) {
    throw new Error("Sign-in email is not configured: set RESEND_API_KEY and AUTH_EMAIL_FROM.");
  }
  const fromName = process.env.AUTH_EMAIL_FROM_NAME?.trim();
  const from = fromName ? `${fromName} <${fromAddress}>` : fromAddress;

  const { subject, text, html } = renderSignInEmail(input);
  const res = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: input.to, subject, text, html }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend send failed (${res.status}): ${body}`);
  }
}
