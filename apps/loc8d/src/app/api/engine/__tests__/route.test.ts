import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../[...path]/route";

const KEY = "lite-secret-key-0123456789abcdef0123456789";
const BASE = "https://api.example-engine.test";
let ipCounter = 0;
let fetchMock: ReturnType<typeof vi.fn>;
let stderr: ReturnType<typeof vi.spyOn>;
const logged = () => stderr.mock.calls.map((c) => String(c[0])).join("");

const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("?")[0].split("/") }) });
const req = (method: string, url: string, init: { headers?: Record<string, string>; body?: string } = {}) =>
  new NextRequest(`https://loc8d.test/api/engine/${url}`, {
    method,
    headers: { host: "loc8d.test", "x-forwarded-for": `10.0.0.${++ipCounter}`, ...(method === "POST" ? { "content-type": "application/json" } : {}), ...init.headers },
    body: init.body,
  });
const okJson = (data: unknown) => new Response(JSON.stringify({ version: "1", data }), { status: 200, headers: { "content-type": "application/json" } });
const post = (path: string, payload: unknown, headers: Record<string, string> = {}) => POST(req("POST", path, { body: JSON.stringify(payload), headers }), ctx(path));

beforeEach(() => {
  process.env.BEAVLE_API_URL = BASE;
  process.env.BEAVLE_LITE_API_KEY = KEY;
  fetchMock = vi.fn(async () => okJson({ hello: "world" }));
  vi.stubGlobal("fetch", fetchMock);
  stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("LOC8d engine proxy", () => {
  it("forwards a run with the server-side key and nothing else", async () => {
    const res = await post("homes/loc8d/rank?admin=1", { city: "Lagos", capitalNgn: 3e8, tier: "full", role: "admin" });
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/v1/homes/loc8d/rank`);
    expect((init as RequestInit).headers).toMatchObject({ "x-api-key": KEY });
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({ city: "Lagos", capitalNgn: 3e8 });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("serves exactly the two allowed endpoints", async () => {
    expect((await GET(req("GET", "homes/loc8d/meta"), ctx("homes/loc8d/meta"))).status).toBe(200);
    expect((await post("homes/loc8d/rank", { city: "Lagos", capitalNgn: 1e8 })).status).toBe(200);
  });

  it("refuses every other path or method without calling the API", async () => {
    const attempts: Array<[string, string]> = [["GET", "viability/reference"], ["POST", "admin/anything"], ["POST", "homes/loc8d/meta"], ["GET", "homes/loc8d/rank"], ["POST", "homes/rank"], ["POST", "homes/loc8d/lite/rank"], ["GET", "ops/feedback"], ["POST", "boq/takeoff"]];
    for (const [m, p] of attempts) {
      const r = m === "GET" ? await GET(req("GET", p), ctx(p)) : await post(p, {});
      expect(r.status, `${m} ${p}`).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks path-traversal tricks", async () => {
    for (const p of ["homes/../admin", "homes/%2e%2e/admin", "homes%2Floc8d/rank", "homes\\loc8d\\rank", "homes/loc8d/rank/.."]) {
      const r = await POST(req("POST", p, { body: "{}" }), ctx(p));
      expect(r.status, p).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses other sites, non-JSON and oversized bodies", async () => {
    expect((await post("homes/loc8d/rank", {}, { origin: "https://evil.test" })).status).toBe(403);
    expect((await POST(req("POST", "homes/loc8d/rank", { body: "x", headers: { "content-type": "text/plain" } }), ctx("homes/loc8d/rank"))).status).toBe(415);
    expect((await post("homes/loc8d/rank", { pad: "x".repeat(3000) })).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never shows upstream internals to the visitor", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "AUTH_INVALID", message: "key abc123 rejected" } }), { status: 401 }));
    const r = await post("homes/loc8d/rank", { city: "Lagos", capitalNgn: 1e8 });
    expect(r.status).toBe(502);
    const text = await r.text();
    expect(text).not.toMatch(/abc123|AUTH_INVALID/);
    // The visitor gets only a fixed message and an ID; the real reason is in the server log under that same ID.
    const { error } = JSON.parse(text);
    expect(error.errorId).toMatch(/^ERR-[0-9A-F]{8}$/);
    expect(error.message).toBe(`This page is broken and we're trying to fix it. Error ID: ${error.errorId}`);
    expect(logged()).toContain(error.errorId);
    expect(logged()).toContain("key abc123 rejected");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "Unknown city." } }), { status: 400 }));
    expect((await post("homes/loc8d/rank", { city: "X", capitalNgn: 1e8 })).status).toBe(400);
  });

  it("says unavailable (not a crash) when the key or URL is missing", async () => {
    delete process.env.BEAVLE_LITE_API_KEY;
    const r = await post("homes/loc8d/rank", { city: "Lagos", capitalNgn: 1e8 });
    expect(r.status).toBe(503);
    const { error } = await r.json();
    expect(error.errorId).toMatch(/^ERR-[0-9A-F]{8}$/);
    expect(logged()).toContain(error.errorId);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives a network failure the same short message and a logged ID", async () => {
    fetchMock.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.1.2.3:443"));
    const r = await post("homes/loc8d/rank", { city: "Lagos", capitalNgn: 1e8 });
    expect(r.status).toBe(502);
    const text = await r.text();
    expect(text).not.toMatch(/ECONNREFUSED|10\.1\.2\.3/);
    const { error } = JSON.parse(text);
    expect(logged()).toContain(error.errorId);
    expect(logged()).toContain("ECONNREFUSED");
  });

  it("limits each visitor to a fixed number of calls a minute", async () => {
    const headers = { "x-forwarded-for": "203.0.113.9" };
    let last = 200;
    for (let i = 0; i < 61; i++) last = (await POST(req("POST", "homes/loc8d/rank", { body: "{}", headers }), ctx("homes/loc8d/rank"))).status;
    expect(last).toBe(429);
  });
});
