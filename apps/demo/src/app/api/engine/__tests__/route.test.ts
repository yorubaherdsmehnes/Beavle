import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../[...path]/route";

const KEY = "lite-secret-key-0123456789abcdef0123456789";
const BASE = "https://api.example-engine.test";
let ipCounter = 0;
let fetchMock: ReturnType<typeof vi.fn>;

const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("?")[0].split("/") }) }); // Next.js passes the path without the query string
const req = (method: string, url: string, init: { headers?: Record<string, string>; body?: string } = {}) =>
  new NextRequest(`https://demo.test/api/engine/${url}`, {
    method,
    headers: { host: "demo.test", "x-forwarded-for": `10.0.0.${++ipCounter}`, ...(method === "POST" ? { "content-type": "application/json" } : {}), ...init.headers },
    body: init.body,
  });
const okJson = (data: unknown) => new Response(JSON.stringify({ version: "1", data }), { status: 200, headers: { "content-type": "application/json" } });
const post = (path: string, payload: unknown, headers: Record<string, string> = {}) => POST(req("POST", path, { body: JSON.stringify(payload), headers }), ctx(path));

beforeEach(() => {
  process.env.BEAVLE_API_URL = BASE;
  process.env.BEAVLE_LITE_API_KEY = KEY;
  fetchMock = vi.fn(async () => okJson({ hello: "world" }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("demo engine proxy", () => {
  it("forwards an allowed call with the server-side key and nothing else", async () => {
    const res = await post("boq/takeoff?admin=1&tier=full", { templateId: "T02", state: "Abuja", finish: "Affordable" });
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/v1/boq/takeoff`); // query string dropped
    expect((init as RequestInit).headers).toMatchObject({ "x-api-key": KEY });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("serves exactly the nine allowed endpoints", async () => {
    for (const [m, p] of [["GET", "boq/catalogue"], ["POST", "boq/takeoff"], ["POST", "boq/snapshot"], ["POST", "idraw/fresh"], ["POST", "idraw/tryBrief"], ["POST", "idraw/matrix"], ["POST", "idraw/replan"], ["GET", "homes/loc8d/lite/meta"], ["POST", "homes/loc8d/lite/rank"]]) {
      const r = m === "GET" ? await GET(req("GET", p), ctx(p)) : await post(p, {});
      expect(r.status, `${m} ${p}`).toBe(200);
    }
  });

  it("refuses every other path or method without calling the API", async () => {
    const attempts: Array<[string, string]> = [["GET", "viability/reference"], ["POST", "admin/anything"], ["GET", "boq/takeoff"], ["POST", "boq/catalogue"], ["GET", "ops/feedback"], ["POST", "boq"], ["POST", "boq/takeoff/extra"], ["POST", "idraw/generate"], ["POST", "idraw/feasible"], ["POST", "idraw/evaluate"], ["POST", "homes/loc8d/rank"], ["GET", "homes/loc8d/meta"], ["POST", "homes/rank"], ["POST", "homes/portfolio"], ["POST", "homes/loc8d/lite/meta"], ["GET", "homes/loc8d/lite/rank"]];
    for (const [m, p] of attempts) {
      const r = m === "GET" ? await GET(req("GET", p), ctx(p)) : await post(p, {});
      expect(r.status, `${m} ${p}`).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks path-traversal tricks", async () => {
    for (const p of ["boq/../admin", "boq/%2e%2e/admin", "boq%2Ftakeoff", "%2e/boq/takeoff", "boq\\takeoff", "boq/takeoff/.."]) {
      const r = await POST(req("POST", p, { body: "{}" }), ctx(p));
      expect(r.status, p).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects cross-origin browser calls", async () => {
    const a = await post("boq/takeoff", {}, { origin: "https://evil.test" });
    const b = await post("boq/takeoff", {}, { "sec-fetch-site": "cross-site" });
    expect(a.status).toBe(403);
    expect(b.status).toBe(403);
    expect((await post("boq/takeoff", {}, { origin: "https://demo.test", "sec-fetch-site": "same-origin" })).status).toBe(200);
  });

  it("strips entitlement claims from the body, at any depth, before forwarding", async () => {
    await post("boq/takeoff", { templateId: "T02", tier: "pro", accessTier: "full", nested: { role: "admin", app_metadata: { tier: "pro" }, keep: 1 }, list: [{ is_pro: true, ok: 2 }] });
    const sent = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(sent).toEqual({ templateId: "T02", nested: { keep: 1 }, list: [{ ok: 2 }] });
  });

  it("enforces content type, JSON validity and the 16 KB body cap", async () => {
    expect((await POST(req("POST", "boq/takeoff", { body: "{}", headers: { "content-type": "text/plain" } }), ctx("boq/takeoff"))).status).toBe(415);
    expect((await POST(req("POST", "boq/takeoff", { body: "{nope" }), ctx("boq/takeoff"))).status).toBe(400);
    expect((await post("boq/takeoff", { pad: "x".repeat(17_000) })).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate-limits one visitor", async () => {
    const headers = { "x-forwarded-for": "203.0.113.9" };
    let last = 200;
    for (let i = 0; i < 125 && last !== 429; i++) last = (await POST(req("POST", "boq/takeoff", { body: "{}", headers }), ctx("boq/takeoff"))).status;
    expect(last).toBe(429);
  });

  it("shows plan refusals but hides everything internal", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ version: "1", error: { code: "NOT_AVAILABLE_ON_PLAN", message: "Not on your plan." } }), { status: 403 }));
    const refused = await post("boq/takeoff", {});
    expect(refused.status).toBe(403);
    expect((await refused.json()).error.code).toBe("NOT_AVAILABLE_ON_PLAN");

    for (const [status, code] of [[401, "INVALID_API_KEY"], [500, "INTERNAL_ERROR"], [503, "UNAVAILABLE"]] as const) {
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ version: "1", error: { code, message: `secret detail ${KEY} ${BASE}` } }), { status }));
      const r = await post("boq/takeoff", {});
      const text = await r.text();
      expect(r.status, String(status)).toBe(502);
      expect(text).not.toContain(KEY);
      expect(text).not.toContain("example-engine");
      expect(text).not.toContain("secret detail");
    }
  });

  it("never reveals the upstream address or key when the API is down", async () => {
    fetchMock.mockRejectedValueOnce(new Error(`connect ECONNREFUSED ${BASE} with key ${KEY}`));
    const r = await post("boq/takeoff", {});
    const text = await r.text();
    expect(r.status).toBe(502);
    expect(text).not.toMatch(/ECONNREFUSED|example-engine/);
    expect(text).not.toContain(KEY);
  });

  it("reports a missing configuration without naming settings", async () => {
    delete process.env.BEAVLE_LITE_API_KEY;
    const r = await post("boq/takeoff", {});
    expect(r.status).toBe(503);
    expect(await r.text()).not.toMatch(/BEAVLE|KEY|env/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not follow redirects from the API", async () => {
    await post("boq/takeoff", {});
    expect((fetchMock.mock.calls[0][1] as RequestInit).redirect).toBe("error");
  });
});
