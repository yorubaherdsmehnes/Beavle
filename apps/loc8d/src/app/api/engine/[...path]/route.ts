import { NextRequest, NextResponse } from "next/server";
import { brokenMessage, reportError } from "@/lib/errors/client";

// Same-origin gateway between this app's browser code and the Beavle engine API.
// The credential lives only here, on the server. The browser can reach exactly the three BoQ routes below.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED: ReadonlyArray<{ method: string; path: string }> = [
  { method: "GET", path: "homes/loc8d/meta" },
  { method: "POST", path: "homes/loc8d/rank" },
];
const MAX_BODY_BYTES = 2 * 1024; // a run request is a city, an amount and an optional plot size
const bodyCap = (_path: string) => MAX_BODY_BYTES;
const UPSTREAM_TIMEOUT_MS = 20_000; // a full city run takes the engine a second or two
const RATE_PER_MINUTE = 60; // per client IP, best effort (in memory, per server instance)
/** Keys a client must never be able to smuggle upstream (entitlement claims). The engine API ignores them too. */
const STRIPPED_KEYS = new Set(["tier", "accessTier", "access_tier", "app_metadata", "role", "is_pro"]);
/** Upstream error codes that are safe to show a user. Anything else becomes a generic message. */
const SAFE_CODES = new Set(["VALIDATION_ERROR", "RATE_LIMITED", "PAYLOAD_TOO_LARGE"]);
const NO_STORE = { "cache-control": "no-store" } as const;

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ version: "1", error: { code, message } }, { status, headers: NO_STORE });

/**
 * A failure that is our problem, not the visitor's. The real detail goes to the server log (Vercel > Logs) under a fresh
 * Error ID; the visitor gets only the generic message and that same ID.
 */
function broken(status: number, code: string, context: string, detail: { message: string; code?: string; details?: string }) {
  const errorId = reportError({ name: "EngineProxyError", ...detail }, `engine-proxy:${context}`);
  return NextResponse.json({ version: "1", error: { code, message: brokenMessage(errorId), errorId } }, { status, headers: NO_STORE });
}

const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => t > now - 60_000)) hits.delete(k);
  const recent = (hits.get(ip) ?? []).filter((t) => t > now - 60_000);
  if (recent.length >= RATE_PER_MINUTE) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

/** "boq/takeoff" from ["boq","takeoff"]; null for anything that is empty, dotted, slashed or badly encoded. */
function normalize(segments: string[]): string | null {
  if (segments.length === 0) return null;
  const parts: string[] = [];
  for (const raw of segments) {
    let seg: string;
    try { seg = decodeURIComponent(raw); } catch { return null; }
    if (!seg || seg === "." || seg === ".." || seg.includes("/") || seg.includes("\\") || seg.includes("\0")) return null;
    parts.push(seg);
  }
  return parts.join("/");
}

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (!STRIPPED_KEYS.has(k)) out[k] = strip(v);
    return out;
  }
  return value;
}

async function handle(req: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<NextResponse> {
  // Only this site's own pages may call it.
  const origin = req.headers.get("origin");
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch { /* invalid */ }
    if (host !== req.headers.get("host")) return fail(403, "FORBIDDEN", "Cross-origin requests are not allowed.");
  }
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail(403, "FORBIDDEN", "Cross-origin requests are not allowed.");

  const path = normalize((await context.params).path);
  if (!path || !ALLOWED.some((r) => r.method === req.method && r.path === path)) return fail(403, "FORBIDDEN", "Endpoint or method not allowed.");

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) return fail(429, "RATE_LIMITED", "Too many requests. Please slow down.");

  const base = process.env.BEAVLE_API_URL;
  const key = process.env.BEAVLE_LITE_API_KEY;
  if (!base || !key) {
    return broken(503, "SERVICE_UNAVAILABLE", `${path}: not configured`, { message: "BEAVLE_API_URL or BEAVLE_LITE_API_KEY is not configured" });
  }

  let body: string | undefined;
  if (req.method === "POST") {
    if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(415, "UNSUPPORTED_MEDIA_TYPE", "JSON body required.");
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > bodyCap(path)) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.byteLength > bodyCap(path)) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    try { body = JSON.stringify(strip(JSON.parse(buf.toString("utf8")))); } catch { return fail(400, "BAD_REQUEST", "Invalid JSON."); }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    // No query string is forwarded; the path is one of the allowlisted constants above.
    const upstream = await fetch(`${base.replace(/\/+$/, "")}/api/v1/${path}`, {
      method: req.method,
      headers: { "x-api-key": key, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body,
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    });
    const text = await upstream.text();
    if (upstream.ok) return new NextResponse(text, { status: 200, headers: { "content-type": "application/json", ...NO_STORE } });

    let code = "";
    let message = "";
    try {
      const e = (JSON.parse(text) as { error?: { code?: unknown; message?: unknown } }).error;
      if (typeof e?.code === "string") code = e.code;
      if (typeof e?.message === "string") message = e.message;
    } catch { /* not JSON */ }
    if ([400, 403, 413, 429].includes(upstream.status) && SAFE_CODES.has(code)) return fail(upstream.status, code, message.slice(0, 200) || "Request refused.");
    // 401s, 5xx and anything unexpected are our problem, not the visitor's: log it, show nothing internal.
    return broken(502, "BAD_GATEWAY", `${path}: upstream ${upstream.status}`, {
      message: `upstream answered ${upstream.status}${message ? `: ${message.slice(0, 300)}` : ""}`,
      code: code || String(upstream.status),
      details: text.slice(0, 500),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return broken(timedOut ? 504 : 502, timedOut ? "GATEWAY_TIMEOUT" : "BAD_GATEWAY", `${path}: ${timedOut ? "timeout" : "fetch failed"}`, {
      message: timedOut ? `no answer within ${UPSTREAM_TIMEOUT_MS} ms` : err instanceof Error ? err.message : "unknown",
      code: err instanceof Error ? err.name : undefined,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
