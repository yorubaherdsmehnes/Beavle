import { NextRequest, NextResponse } from "next/server";
import { projectResponse, validateTakeoffBody, type ResponseKind } from "@/lib/engine/proxyShapes";

// Same-origin gateway between this app's browser code and the Beavle engine API.
// The credential lives only here, on the server. The browser can reach exactly the three BoQ routes below, can send
// exactly the documented request, and gets back exactly the documented fields.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED: ReadonlyArray<{ method: string; path: string; kind: ResponseKind }> = [
  { method: "GET", path: "boq/catalogue", kind: "catalogue" },
  { method: "POST", path: "boq/takeoff", kind: "takeoff" },
  { method: "POST", path: "boq/snapshot", kind: "snapshot" },
];
const MAX_BODY_BYTES = 16 * 1024;
const MAX_UPSTREAM_BYTES = 512 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;
const RATE_PER_MINUTE = 120; // per client, best effort (in memory, per server instance)
/** Upstream error codes that are safe to show a user. Anything else becomes a generic message. */
const SAFE_CODES = new Set(["NOT_AVAILABLE_ON_PLAN", "VALIDATION_ERROR", "UNKNOWN_TEMPLATE", "RATE_LIMITED", "PAYLOAD_TOO_LARGE"]);
const NO_STORE = { "cache-control": "no-store" } as const;

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ version: "1", error: { code, message } }, { status, headers: NO_STORE });

const hits = new Map<string, number[]>();
function rateLimited(id: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => t > now - 60_000)) hits.delete(k);
  const recent = (hits.get(id) ?? []).filter((t) => t > now - 60_000);
  if (recent.length >= RATE_PER_MINUTE) { hits.set(id, recent); return true; }
  recent.push(now);
  hits.set(id, recent);
  return false;
}

/** The visitor's address: the platform's own header first (a visitor cannot set it), then the first forwarded hop. */
function clientId(req: NextRequest): string {
  const platform = req.headers.get("x-vercel-forwarded-for") ?? req.headers.get("x-real-ip");
  if (platform?.trim()) return platform.split(",")[0]!.trim().slice(0, 64);
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim().slice(0, 64) || "unknown";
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

/**
 * The engine API's base address, or null if it is not safe to send the key there: it must be https (plain http only for
 * loopback), with no login, query or fragment, and no path.
 */
function upstreamBase(raw: string | undefined): string | null {
  const text = (raw ?? "").trim();
  let u: URL;
  try { u = new URL(text); } catch { return null; }
  const loopback = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
  if (!(u.protocol === "https:" || (u.protocol === "http:" && loopback))) return null;
  if (u.username || u.password || u.search || u.hash || text.includes("#") || text.includes("?")) return null;
  if (u.pathname.replace(/\/+$/, "") !== "") return null;
  return `${u.protocol}//${u.host}`;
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
  const route = path ? ALLOWED.find((r) => r.method === req.method && r.path === path) : undefined;
  if (!path || !route) return fail(403, "FORBIDDEN", "Endpoint or method not allowed.");

  if (rateLimited(clientId(req))) return fail(429, "RATE_LIMITED", "Too many requests. Please slow down.");

  const base = upstreamBase(process.env.BEAVLE_API_URL);
  const key = (process.env.BEAVLE_API_KEY ?? "").trim();
  if (!base || !/^[\x21-\x7e]{16,256}$/.test(key)) {
    console.error("[engine proxy] the engine address or key is missing or unusable");
    return fail(503, "SERVICE_UNAVAILABLE", "The estimate service is not available right now.");
  }

  let body: string | undefined;
  if (req.method === "POST") {
    if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(415, "UNSUPPORTED_MEDIA_TYPE", "JSON body required.");
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.byteLength > MAX_BODY_BYTES) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    let parsed: unknown;
    try { parsed = JSON.parse(buf.toString("utf8")); } catch { return fail(400, "BAD_REQUEST", "Invalid JSON."); }
    const clean = validateTakeoffBody(parsed);
    if (!clean) return fail(400, "BAD_REQUEST", "That request is not valid.");
    body = JSON.stringify(clean);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    // No query string is forwarded; the path is one of the allowlisted constants above.
    const upstream = await fetch(`${base}/api/v1/${route.path}`, {
      method: req.method,
      headers: { "x-api-key": key, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body,
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    });
    const text = await upstream.text();
    if (text.length > MAX_UPSTREAM_BYTES) {
      console.error("[engine proxy] upstream answer too large");
      return fail(502, "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
    }

    if (upstream.ok) {
      let data: unknown;
      try { data = (JSON.parse(text) as { data?: unknown }).data; } catch { data = undefined; }
      const safe = projectResponse(route.kind, data);
      if (safe === undefined) {
        console.error("[engine proxy] upstream answer had an unexpected shape");
        return fail(502, "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
      }
      return NextResponse.json({ version: "1", data: safe }, { status: 200, headers: NO_STORE });
    }

    let code = "";
    let message = "";
    try {
      const e = (JSON.parse(text) as { error?: { code?: unknown; message?: unknown } }).error;
      if (typeof e?.code === "string") code = e.code;
      if (typeof e?.message === "string") message = e.message;
    } catch { /* not JSON */ }
    if ([400, 403, 413, 429].includes(upstream.status) && SAFE_CODES.has(code)) return fail(upstream.status, code, message.slice(0, 200) || "Request refused.");
    // 401s, 5xx and anything unexpected are our problem, not the visitor's: log it, show nothing internal.
    console.error(`[engine proxy] upstream ${upstream.status} ${code}`);
    return fail(502, "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    console.error("[engine proxy] upstream failure", timedOut ? "timeout" : "error");
    return fail(timedOut ? 504 : 502, timedOut ? "GATEWAY_TIMEOUT" : "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
