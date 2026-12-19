// Safe error handling shared by server and browser code.
//
// Visitors only ever see a short generic message plus an Error ID. The real details are logged under that same ID:
//  - on the server: JSON line on stderr (Vercel > Logs)
//  - in the browser: POSTed to /api/log-error, which prints it to the server log tagged with the same ID
//
// This file must stay free of "use client" / server-only imports because both sides import it.

const GENERIC_MESSAGE = "This page is broken and we're trying to fix it.";

export const ERROR_ID_PATTERN = /^ERR-[0-9A-F]{8}$/;

export function newErrorId(): string {
  let hex = "";
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(4);
    cryptoObj.getRandomValues(bytes);
    hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } else {
    hex = Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, "0");
  }
  return `ERR-${hex.toUpperCase()}`;
}

type ErrorDetails = {
  name?: string;
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
  stack?: string;
};

function str(value: unknown): string | undefined {
  if (typeof value === "string") return value || undefined;
  if (typeof value === "number") return String(value);
  return undefined;
}

// Works for Error objects, Supabase/Postgres-style error objects ({ message, code, details, hint }) and plain strings.
function describe(err: unknown): ErrorDetails {
  if (typeof err === "string") return { message: err };
  if (err && typeof err === "object") {
    const o = err as Record<string, unknown>;
    return {
      name: str(o.name),
      message: str(o.message),
      code: str(o.code),
      details: str(o.details),
      hint: str(o.hint),
      stack: str(o.stack),
    };
  }
  return { message: err === undefined || err === null ? undefined : String(err) };
}

function record(id: string, err: unknown, context?: string): void {
  try {
    const info = describe(err);
    if (typeof window === "undefined") {
      process.stderr.write(`${JSON.stringify({ level: "error", source: "server", errorId: id, id, context, ...info })}\n`);
      return;
    }
    const body = JSON.stringify({ id, context, ...info, path: window.location?.pathname });
    void fetch("/api/log-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Reporting must never throw.
  }
}

/** Logs the real error under a fresh Error ID and returns the ID. */
export function reportError(err: unknown, context?: string): string {
  const id = newErrorId();
  record(id, err, context);
  return id;
}

/** The only failure text a visitor ever sees: no detail, just an ID that can be looked up in the server logs. */
export function brokenMessage(id: string): string {
  return `${GENERIC_MESSAGE} Error ID: ${id}`;
}

/** Logs the real error and returns a message that is safe to show to visitors. */
export function publicError(err: unknown, context?: string): string {
  return brokenMessage(reportError(err, context));
}

/**
 * Message for server-side crashes caught by an error boundary. Next.js hides the real error in production and gives
 * it a digest that is also printed next to the full error in the server logs, so the digest doubles as the Error ID.
 */
export function publicErrorFromDigest(digest: string): string {
  return brokenMessage(digest);
}
