import { NextRequest, NextResponse } from "next/server";
import { LITE, type LiteCity } from "@/config/lite";

// Same-origin gateway between this app's browser code and the Beavle engine API.
// The credential lives only here, on the server. The browser can reach exactly the three EstimOS routes and the two
// LOC8d routes below. The LOC8d demo limits (cities, budget, plot size, one district per city) are enforced here.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED: ReadonlyArray<{ method: string; path: string }> = [
  { method: "GET", path: "boq/catalogue" },
  { method: "POST", path: "boq/takeoff" },
  { method: "POST", path: "boq/snapshot" },
  { method: "GET", path: "homes/loc8d/meta" },
  { method: "POST", path: "homes/loc8d/rank" },
];
const LOC8D_BODY_BYTES = 2 * 1024;
const bodyCap = (path: string) => (path.startsWith("homes/loc8d/") ? LOC8D_BODY_BYTES : MAX_BODY_BYTES);
const MAX_BODY_BYTES = 16 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;
const RATE_PER_MINUTE = 120; // per client IP, best effort (in memory, per server instance)
/** Keys a client must never be able to smuggle upstream (entitlement claims). The engine API ignores them too. */
const STRIPPED_KEYS = new Set(["tier", "accessTier", "access_tier", "app_metadata", "role", "is_pro"]);
/** Upstream error codes that are safe to show a user. Anything else becomes a generic message. */
const SAFE_CODES = new Set(["NOT_AVAILABLE_ON_PLAN", "VALIDATION_ERROR", "UNKNOWN_TEMPLATE", "RATE_LIMITED", "PAYLOAD_TOO_LARGE"]);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const NGN_CEILING = LITE.MAX_CAPITAL_USD * LITE.NGN_PER_USD;

/** The demo accepts exactly a city it offers, a budget under the cap and, optionally, a plot size inside the demo range. */
function checkRankBody(raw: unknown): { body: Record<string, unknown> } | { message: string } {
  if (!isObj(raw) || Object.keys(raw).some((k) => !["city", "capitalNgn", "landSizeOverrideSqm"].includes(k))) return { message: "Those inputs were not accepted." };
  if (typeof raw.city !== "string" || !Object.prototype.hasOwnProperty.call(LITE.DISTRICTS, raw.city)) return { message: "The demo covers Abuja and Lagos." };
  if (typeof raw.capitalNgn !== "number" || !Number.isFinite(raw.capitalNgn) || raw.capitalNgn <= 0) return { message: "Enter a budget." };
  if (raw.capitalNgn > NGN_CEILING) return { message: `Demo budgets are capped at $${LITE.MAX_CAPITAL_USD.toLocaleString("en-US")}.` };
  const out: Record<string, unknown> = { city: raw.city, capitalNgn: raw.capitalNgn };
  if (raw.landSizeOverrideSqm !== undefined) {
    const n = raw.landSizeOverrideSqm;
    if (typeof n !== "number" || !Number.isFinite(n) || n < LITE.MIN_PLOT || n > LITE.MAX_PLOT) return { message: `Demo plots are ${LITE.MIN_PLOT} to ${LITE.MAX_PLOT.toLocaleString("en-US")} m².` };
    out.landSizeOverrideSqm = n;
  }
  return { body: out };
}

/** City list, minimum plot and budget ceiling as the demo offers them. Nothing else from the answer is passed on. */
function projectMeta(data: unknown): unknown {
  const upstream = isObj(data) && Array.isArray(data.cities) ? (data.cities as { city?: unknown }[]).map((c) => c?.city) : [];
  const cities = (Object.keys(LITE.DISTRICTS) as LiteCity[]).filter((c) => upstream.length === 0 || upstream.includes(c));
  return { cities: cities.map((city) => ({ city, districts: 1 })), minSearchSqm: LITE.MIN_PLOT, softCapitalCeilingNgn: NGN_CEILING };
}

/** Keeps only the demo district for the city. The portfolio split (a full-LOC8d feature) is dropped. */
function projectRank(city: LiteCity, data: unknown): unknown {
  if (!isObj(data)) return data;
  const { portfolio: _portfolio, ...rest } = data;
  if (rest.overCapitalCeiling || rest.insufficientCapital) return rest;
  const id = LITE.DISTRICTS[city];
  const entries = isObj(rest.entries) && isObj(rest.entries[id]) ? { [id]: rest.entries[id] } : {};
  const lists: Record<string, unknown[]> = {};
  if (isObj(rest.lists)) for (const [k, v] of Object.entries(rest.lists)) lists[k] = Array.isArray(v) ? v.filter((d) => isObj(d) && d.id === id) : [];
  const order = Array.isArray(rest.order) ? rest.order.filter((x) => x === id) : [];
  return { ...rest, entries, lists, order, totalScreened: 1, totalEligible: order.length };
}
const NO_STORE = { "cache-control": "no-store" } as const;

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ version: "1", error: { code, message } }, { status, headers: NO_STORE });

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

  // The platform's own header first (a visitor cannot set it), then the first forwarded hop.
  const platformIp = req.headers.get("x-vercel-forwarded-for") ?? req.headers.get("x-real-ip");
  const ip = (platformIp?.trim() ? platformIp : (req.headers.get("x-forwarded-for") ?? "")).split(",")[0]?.trim().slice(0, 64) || "unknown";
  if (rateLimited(ip)) return fail(429, "RATE_LIMITED", "Too many requests. Please slow down.");

  const base = process.env.BEAVLE_API_URL;
  const key = process.env.BEAVLE_LITE_API_KEY;
  if (!base || !key) {
    console.error("[engine proxy] BEAVLE_API_URL or BEAVLE_LITE_API_KEY is not configured");
    return fail(503, "SERVICE_UNAVAILABLE", "The estimate service is not available right now.");
  }

  let body: string | undefined;
  let parsed: unknown;
  if (req.method === "POST") {
    if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(415, "UNSUPPORTED_MEDIA_TYPE", "JSON body required.");
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > bodyCap(path)) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.byteLength > bodyCap(path)) return fail(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
    try { parsed = strip(JSON.parse(buf.toString("utf8"))); } catch { return fail(400, "BAD_REQUEST", "Invalid JSON."); }
    if (path === "homes/loc8d/rank") {
      const checked = checkRankBody(parsed);
      if ("message" in checked) return fail(400, "VALIDATION_ERROR", checked.message);
      parsed = checked.body;
    }
    body = JSON.stringify(parsed);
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
    if (upstream.ok && path.startsWith("homes/loc8d/")) {
      try {
        const json = JSON.parse(text) as { version?: unknown; data?: unknown };
        const city = isObj(parsed) ? (parsed.city as LiteCity) : undefined;
        const data = path === "homes/loc8d/meta" ? projectMeta(json.data) : projectRank(city as LiteCity, json.data);
        return NextResponse.json({ version: json.version ?? "1", data }, { status: 200, headers: NO_STORE });
      } catch {
        return fail(502, "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
      }
    }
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
    console.error(`[engine proxy] upstream ${upstream.status} ${code}`);
    return fail(502, "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    console.error("[engine proxy] upstream failure", timedOut ? "timeout" : err instanceof Error ? err.message : "unknown");
    return fail(timedOut ? 504 : 502, timedOut ? "GATEWAY_TIMEOUT" : "BAD_GATEWAY", "The estimate service is unavailable. Please try again.");
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) { return handle(req, context); }
