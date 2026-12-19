import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../[...path]/route";

// The LOC8d demo limits live in the server route, not in the screens. These tests call the route the way the browser does.
const BASE = "https://api.example-engine.test";
let ip = 0;
let fetchMock: ReturnType<typeof vi.fn>;
const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });
const mk = (method: string, path: string, body?: unknown) =>
  new NextRequest(`https://demo.test/api/engine/${path}`, {
    method,
    headers: { host: "demo.test", "x-forwarded-for": `10.1.0.${++ip}`, ...(method === "POST" ? { "content-type": "application/json" } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const rank = (body: unknown) => POST(mk("POST", "homes/loc8d/rank", body), ctx("homes/loc8d/rank"));
const upstream = (data: unknown) => new Response(JSON.stringify({ version: "1", data }), { status: 200, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env.BEAVLE_API_URL = BASE;
  process.env.BEAVLE_LITE_API_KEY = "demo-key-placeholder";
  fetchMock = vi.fn(async () => upstream({}));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("LOC8d demo limits", () => {
  it("refuses any city but Abuja and Lagos, without calling the API", async () => {
    for (const city of ["Kano", "Port Harcourt", "__proto__", "constructor"]) {
      const res = await rank({ city, capitalNgn: 5e7 });
      expect(res.status, city).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a budget above $100,000 at the fixed rate, and a missing or odd one", async () => {
    expect((await rank({ city: "Abuja", capitalNgn: 100_000 * 1350 + 1 })).status).toBe(400);
    for (const capitalNgn of [0, -5, "5e7", null, NaN]) expect((await rank({ city: "Abuja", capitalNgn })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await rank({ city: "Abuja", capitalNgn: 100_000 * 1350 })).status).toBe(200);
  });

  it("accepts a plot size only from 300 to 1,000 m²", async () => {
    for (const landSizeOverrideSqm of [299, 1001, 100_000, "500"]) expect((await rank({ city: "Lagos", capitalNgn: 5e7, landSizeOverrideSqm })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    for (const landSizeOverrideSqm of [300, 1000]) expect((await rank({ city: "Lagos", capitalNgn: 5e7, landSizeOverrideSqm })).status).toBe(200);
  });

  it("rejects fields it does not know, and forwards only the three it does", async () => {
    expect((await rank({ city: "Abuja", capitalNgn: 5e7, debug: true })).status).toBe(400);
    await rank({ city: "Abuja", capitalNgn: 5e7, landSizeOverrideSqm: 400 });
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)).toEqual({ city: "Abuja", capitalNgn: 5e7, landSizeOverrideSqm: 400 });
  });

  it("returns only the demo district and no portfolio", async () => {
    fetchMock.mockResolvedValueOnce(upstream({
      entries: { gwarinpa: { id: "gwarinpa", a: 1 }, maitama: { id: "maitama", a: 2 } },
      lists: { top: [{ id: "maitama" }, { id: "gwarinpa" }] },
      order: ["maitama", "gwarinpa"],
      totalScreened: 12, totalEligible: 9,
      portfolio: { frontier: [1, 2, 3] },
    }));
    const body = await (await rank({ city: "Abuja", capitalNgn: 5e7 })).json();
    expect(Object.keys(body.data.entries)).toEqual(["gwarinpa"]);
    expect(body.data.lists.top).toEqual([{ id: "gwarinpa" }]);
    expect(body.data.order).toEqual(["gwarinpa"]);
    expect(body.data.totalScreened).toBe(1);
    expect(body.data.portfolio).toBeUndefined();
  });

  it("reports the demo's own cities and limits as the meta", async () => {
    fetchMock.mockResolvedValueOnce(upstream({ cities: [{ city: "Abuja", districts: 30 }, { city: "Kano", districts: 9 }, { city: "Lagos", districts: 40 }], minSearchSqm: 100, softCapitalCeilingNgn: 4e9, secret: "x" }));
    const body = await (await GET(mk("GET", "homes/loc8d/meta"), ctx("homes/loc8d/meta"))).json();
    expect(body.data).toEqual({ cities: [{ city: "Abuja", districts: 1 }, { city: "Lagos", districts: 1 }], minSearchSqm: 300, softCapitalCeilingNgn: 100_000 * 1350 });
  });
});
