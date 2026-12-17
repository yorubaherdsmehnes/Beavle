import { APPS, localHost, prodHost, type AppSlug } from "@beavle/config";

export interface SafeReturnToOptions {
  production?: boolean;
  defaultPath?: string;
}

const DEFAULT_FALLBACK = "/account";

function buildAllowedOrigins(production: boolean): Set<string> {
  const origins = new Set<string>();
  const slugs = APPS.map((a) => a.slug) as AppSlug[];

  for (const slug of slugs) {
    if (production) {
      origins.add(`https://${prodHost(slug)}`);
    } else {
      origins.add(`http://${localHost(slug)}`);
      origins.add(`https://${prodHost(slug)}`);
    }
  }

  return origins;
}

function hasControlOrBackslashOrEncodedSlash(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f || code === 0x5c) {
      return true;
    }
  }
  const lower = value.toLowerCase();
  if (
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    lower.includes("%2e%2e")
  ) {
    return true;
  }
  return false;
}

export function safeReturnTo(
  raw: string | null | undefined,
  options: SafeReturnToOptions = {},
): string {
  const fallback = options.defaultPath ?? DEFAULT_FALLBACK;
  const production = options.production ?? process.env.NODE_ENV === "production";

  if (!raw || typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  if (hasControlOrBackslashOrEncodedSlash(trimmed)) {
    return fallback;
  }

  // Reject protocol-relative paths like //evil.com or ///evil.com
  if (trimmed.startsWith("//")) {
    return fallback;
  }

  // Relative path on the current/account origin
  if (trimmed.startsWith("/")) {
    try {
      const dummyBase = "http://account.localhost";
      const parsed = new URL(trimmed, dummyBase);
      if (
        parsed.origin !== dummyBase ||
        parsed.username !== "" ||
        parsed.password !== ""
      ) {
        return fallback;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return fallback;
    }
  }

  // Absolute URL must parse cleanly and match an allowlisted Beavle origin
  try {
    const parsed = new URL(trimmed);

    if (parsed.username !== "" || parsed.password !== "") {
      return fallback;
    }

    if (production) {
      if (parsed.protocol !== "https:") {
        return fallback;
      }
    } else if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return fallback;
    }

    const allowedOrigins = buildAllowedOrigins(production);
    if (!allowedOrigins.has(parsed.origin)) {
      return fallback;
    }

    return parsed.toString();
  } catch {
    return fallback;
  }
}
