import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../[...path]/route";
import { BODY, CATALOGUE, SNAPSHOT, TAKEOFF } from "@/lib/engine/__tests__/fixtures";

const KEY = "lite-secret-key-0123456789abcdef0123456789";
const BASE = "https://api.example-engine.test";
let ipCounter = 0;
let fetchMock: ReturnType<typeof vi.fn>;

const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("?")[0].split("/") }) });
const req = (method: string, url: string, init: { headers?: Record<string, string>; body?: string } = {}) =>
  new NextRequest(`https://demo.test/api/engine/${url}`, {
    method,
    headers: { host: "demo.test", "x-forwarded-for": `10.0.0.${++ipCounter}`, ...(method === "POST" ? { "content-type": "application/json" } : {}), ...init.headers },
    body: init.body,
  });
const okJson = (data: unknown) => new Response(JSON.stringify({ version: "1", data }), { status: 200, headers: { "content-type": "application/json" } });
const post = (path: string, payload: unknown, headers: Record<string, string> = {}) => POST(req("POST", path, { body: JSON.stringify(payload), headers }), ctx(path));
const sentBody = () => JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  process.env.BEAVLE_API_URL = BASE;
  process.env.BEAVLE_API_KEY = KEY;
  fetchMock = vi.fn(async () => okJson(TAKEOFF));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("engine proxy: routing and origin", () => {
  it("forwards an allowed call with the server-side key and nothing else", async () => {
    const res = await post("boq/takeoff?admin=1&tier=full", BODY);
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/v1/boq/takeoff`);
    expect((init as RequestInit).headers).toMatchObject({ "x-api-key": KEY });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await res.json()).data.total).toBe(1500);
  });

  it("serves exactly the three allowed endpoints", async () => {
    const answers: Record<string, unknown> = { "boq/catalogue": CATALOGUE, "boq/takeoff": TAKEOFF, "boq/snapshot": SNAPSHOT };
    for (const [m, p] of [["GET", "boq/catalogue"], ["POST", "boq/takeoff"], ["POST", "boq/snapshot"]]) {
      fetchMock.mockResolvedValueOnce(okJson(answers[p]));
      const r = m === "GET" ? await GET(req("GET", p), ctx(p)) : await post(p, BODY);
      expect(r.status, `${m} ${p}`).toBe(200);
    }
  });

  it("refuses every other path or method without calling the API", async () => {
    const attempts: Array<[string, string]> = [["GET", "viability/reference"], ["POST", "admin/anything"], ["GET", "boq/takeoff"], ["POST", "boq/catalogue"], ["GET", "ops/feedback"], ["POST", "boq"], ["POST", "boq/takeoffs"], ["GET", "boq/snapshot"], ["POST", "homes/lite/evaluate"], ["GET", "idraw/generate"]];
    for (const [m, p] of attempts) {
      const r = m === "GET" ? await GET(req("GET", p), ctx(p)) : await post(p, BODY);
      expect(r.status, `${m} ${p}`).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks path-traversal tricks", async () => {
    for (const p of ["boq/../admin", "boq/%2e%2e/admin", "boq%2Ftakeoff", "%2e/boq/takeoff", "boq\\takeoff", "boq/takeoff/.."]) {
      const r = await POST(req("POST", p, { body: JSON.stringify(BODY) }), ctx(p));
      expect(r.status, p).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects cross-origin browser calls", async () => {
    expect((await post("boq/takeoff", BODY, { origin: "https://evil.test" })).status).toBe(403);
    expect((await post("boq/takeoff", BODY, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post("boq/takeoff", BODY, { origin: "https://demo.test", "sec-fetch-site": "same-origin" })).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("engine proxy: what the browser may send", () => {
  it("forwards only the documented fields", async () => {
    const full = { ...BODY, sqm: 120, procurementBufferPct: 5, overrides: { materials: { M01: 12 }, labour: { L02: 3 } } };
    expect((await post("boq/takeoff", full)).status).toBe(200);
    expect(sentBody()).toEqual(full);
  });

  it("refuses entitlement claims, a drawing's geometry and any unknown field, without calling the API", async () => {
    const bad: unknown[] = [
      { ...BODY, tier: "pro" }, { ...BODY, accessTier: "full" }, { ...BODY, role: "admin" }, { ...BODY, app_metadata: { tier: "pro" } },
      { ...BODY, geometry: { footprintSqm: 100 } }, { ...BODY, nested: { keep: 1 } }, { ...BODY, overrides: { materials: {}, tier: "x" } },
    ];
    for (const b of bad) expect((await post("boq/takeoff", b)).status, JSON.stringify(b)).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses wrong types, out-of-range numbers and oversized override lists", async () => {
    const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`M${i}`, 1]));
    const bad: unknown[] = [
      {}, [], "x", null, { ...BODY, templateId: "" }, { ...BODY, templateId: "PLAN" }, { ...BODY, templateId: "../x" }, { ...BODY, templateId: 5 },
      { ...BODY, state: "Kano" }, { ...BODY, finish: "Luxury" }, { ...BODY, sqm: 0 }, { ...BODY, sqm: 1e9 }, { ...BODY, sqm: "100" }, { ...BODY, sqm: null },
      { ...BODY, procurementBufferPct: 16 }, { ...BODY, procurementBufferPct: -1 },
      { ...BODY, overrides: { materials: { M01: -1 } } }, { ...BODY, overrides: { materials: { M01: "lots" } } }, { ...BODY, overrides: { materials: { "bad key": 1 } } },
      { ...BODY, overrides: { materials: many } }, { ...BODY, overrides: [] }, { ...BODY, overrides: { materials: { M01: 1e12 } } },
    ];
    for (const b of bad) expect((await post("boq/takeoff", b)).status, JSON.stringify(b)).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces content type, JSON validity and the 16 KB body cap", async () => {
    expect((await POST(req("POST", "boq/takeoff", { body: "{}", headers: { "content-type": "text/plain" } }), ctx("boq/takeoff"))).status).toBe(415);
    expect((await POST(req("POST", "boq/takeoff", { body: "{nope" }), ctx("boq/takeoff"))).status).toBe(400);
    expect((await post("boq/takeoff", { ...BODY, pad: "x".repeat(17_000) })).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate-limits one visitor", async () => {
    const headers = { "x-forwarded-for": "203.0.113.9" };
    let last = 200;
    for (let i = 0; i < 125 && last !== 429; i++) last = (await POST(req("POST", "boq/takeoff", { body: JSON.stringify(BODY), headers }), ctx("boq/takeoff"))).status;
    expect(last).toBe(429);
  });

  it("counts a visitor by the platform's address header before a spoofable forwarded one", async () => {
    const mk = (spoof: string) => POST(req("POST", "boq/takeoff", { body: JSON.stringify(BODY), headers: { "x-vercel-forwarded-for": "198.51.100.77", "x-forwarded-for": spoof } }), ctx("boq/takeoff"));
    let last = 200;
    for (let i = 0; i < 125 && last !== 429; i++) last = (await mk(`192.0.2.${i}`)).status;
    expect(last).toBe(429);
  });
});

describe("engine proxy: what the browser gets back", () => {
  it("passes on only the documented fields of an answer, at every depth", async () => {
    const leaky = {
      ...TAKEOFF, rate: 1, abuja: 2, internalNote: "x",
      materialRows: [{ ...TAKEOFF.materialRows[0], rate: 12000, abuja: 12000, lagos: 13000, tierMult: 1.2, wastagePct: 0.05, cost: 5 }],
      labourRows: [{ ...TAKEOFF.labourRows[0], rate: 9000 }],
      breakdown: { ...TAKEOFF.breakdown, stages: [{ name: "Stage one", subtotal: 1, lines: [{ cost: 1 }] }], rates: [1] },
    };
    fetchMock.mockResolvedValueOnce(okJson(leaky));
    const text = await (await post("boq/takeoff", BODY)).text();
    for (const bad of ["rate", "abuja", "lagos", "tierMult", "wastagePct", "internalNote", "rates", "12000", '"lines"']) expect(text, bad).not.toContain(bad);
    expect(JSON.parse(text).data.materialRows[0]).toEqual(TAKEOFF.materialRows[0]);
  });

  it("works against an older API that has no breakdown, notes or source", async () => {
    const { breakdown: _b, geometrySource: _g, ...old } = TAKEOFF;
    fetchMock.mockResolvedValueOnce(okJson(old));
    const r = await post("boq/takeoff", BODY);
    expect(r.status).toBe(200);
    expect((await r.json()).data.breakdown).toBeUndefined();
    const { verificationNotes: _v, ...oldCat } = CATALOGUE;
    fetchMock.mockResolvedValueOnce(okJson({ ...oldCat, limits: { ...CATALOGUE.limits, breakdown: undefined } }));
    expect((await GET(req("GET", "boq/catalogue"), ctx("boq/catalogue"))).status).toBe(200);
  });

  it("treats an answer of the wrong shape, or too large, as a gateway fault and shows nothing of it", async () => {
    const wrong: unknown[] = [{ hello: "world" }, null, [], { ...TAKEOFF, total: "1500" }, { ...TAKEOFF, materialRows: "none" }, { ...TAKEOFF, facts: [["only-one"]] }, (({ total: _t, ...rest }) => rest)(TAKEOFF)];
    for (const data of wrong) {
      fetchMock.mockResolvedValueOnce(okJson(data));
      const r = await post("boq/takeoff", BODY);
      expect(r.status, JSON.stringify(data)).toBe(502);
      expect(await r.text()).not.toMatch(/hello|world|1500/);
    }
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ version: "1", data: { ...TAKEOFF, templateName: "x".repeat(600_000) } }), { status: 200 }));
    expect((await post("boq/takeoff", BODY)).status).toBe(502);
  });

  it("shows plan refusals but hides everything internal", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ version: "1", error: { code: "NOT_AVAILABLE_ON_PLAN", message: "Not on your plan." } }), { status: 403 }));
    const refused = await post("boq/takeoff", BODY);
    expect(refused.status).toBe(403);
    expect((await refused.json()).error.code).toBe("NOT_AVAILABLE_ON_PLAN");

    for (const [status, code] of [[401, "INVALID_API_KEY"], [500, "INTERNAL_ERROR"], [503, "UNAVAILABLE"]] as const) {
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ version: "1", error: { code, message: `secret detail ${KEY} ${BASE}` } }), { status }));
      const r = await post("boq/takeoff", BODY);
      const text = await r.text();
      expect(r.status, String(status)).toBe(502);
      expect(text).not.toContain(KEY);
      expect(text).not.toContain("example-engine");
      expect(text).not.toContain("secret detail");
    }
  });

  it("never reveals the upstream address or key when the API is down", async () => {
    fetchMock.mockRejectedValueOnce(new Error(`connect ECONNREFUSED ${BASE} with key ${KEY}`));
    const r = await post("boq/takeoff", BODY);
    const text = await r.text();
    expect(r.status).toBe(502);
    expect(text).not.toMatch(/ECONNREFUSED|example-engine/);
    expect(text).not.toContain(KEY);
  });

  it("does not follow redirects from the API", async () => {
    await post("boq/takeoff", BODY);
    expect((fetchMock.mock.calls[0][1] as RequestInit).redirect).toBe("error");
  });
});

describe("engine proxy: configuration", () => {
  it("reports a missing configuration without naming settings", async () => {
    delete process.env.BEAVLE_API_KEY;
    const r = await post("boq/takeoff", BODY);
    expect(r.status).toBe(503);
    expect(await r.text()).not.toMatch(/BEAVLE|KEY|env/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never sends the key to an address that is not https (or loopback), or that carries a login, query or fragment", async () => {
    for (const url of ["http://api.example-engine.test", "ftp://api.example-engine.test", "api.example-engine.test", "https://user:pw@api.example-engine.test", "https://api.example-engine.test?x=1", "https://api.example-engine.test#x", "  "]) {
      process.env.BEAVLE_API_URL = url;
      expect((await post("boq/takeoff", BODY)).status, url).toBe(503);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts plain http for localhost, and trims stray whitespace from both settings", async () => {
    process.env.BEAVLE_API_URL = "  http://127.0.0.1:4000/  ";
    process.env.BEAVLE_API_KEY = `${KEY}\n`;
    expect((await post("boq/takeoff", BODY)).status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:4000/api/v1/boq/takeoff");
    expect((init as RequestInit).headers).toMatchObject({ "x-api-key": KEY });
  });
});
