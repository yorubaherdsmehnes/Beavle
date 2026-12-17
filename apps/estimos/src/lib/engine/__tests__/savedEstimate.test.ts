import { describe, expect, it } from "vitest";
import type { BoqCatalogue } from "../boqTypes";
import { parseSavedEstimate } from "../savedEstimate";
import { CATALOGUE } from "./fixtures";

const cat = CATALOGUE as unknown as BoqCatalogue;
const good = { v: 1, savedAt: "2026-12-17T10:00:00.000Z", templateId: "T02", state: "Lagos", tier: "Standard", buffer: 7, sqmOverrides: { T02: 120 }, matOverrides: { "T02:M01": 40 }, labOverrides: { "T02:L02": 6 } };
const parse = (o: unknown) => parseSavedEstimate(JSON.stringify(o), cat);

describe("saved estimate (read back from the browser, so untrusted)", () => {
  it("restores a valid save", () => {
    expect(parse(good)).toMatchObject({ templateId: "T02", state: "Lagos", tier: "Standard", buffer: 7, sqmOverrides: { T02: 120 }, matOverrides: { "T02:M01": 40 }, labOverrides: { "T02:L02": 6 } });
  });

  it("refuses anything missing, corrupt, oversized or from another version", () => {
    for (const raw of [null, "", "{nope", "[]", "42", JSON.stringify({ ...good, v: 2 }), "x".repeat(200_001)]) expect(parseSavedEstimate(raw, cat)).toBeNull();
  });

  it("refuses a building, state or finish the plan does not (or no longer) offer", () => {
    expect(parse({ ...good, templateId: "T04" })).toBeNull();
    expect(parse({ ...good, templateId: "T99" })).toBeNull();
    expect(parse({ ...good, state: "Kano" })).toBeNull();
    expect(parse({ ...good, tier: "Premium" })).toBeNull();
  });

  it("drops bad numbers, odd keys and entries for buildings that do not exist, and keeps the rest", () => {
    const raw = '{"v":1,"templateId":"T02","state":"Lagos","tier":"Standard","buffer":99,"sqmOverrides":{"T02":-1,"T10":80,"ZZ":5,"__proto__":3},"matOverrides":{"T02:M01":"lots","T02:M02":3,"T99:M01":1,"M03":2,"__proto__:x":1},"labOverrides":[]}';
    const r = parseSavedEstimate(raw, cat);
    expect(r?.buffer).toBe(0);
    expect(r?.sqmOverrides).toEqual({ T10: 80 });
    expect(r?.matOverrides).toEqual({ "T02:M02": 3 });
    expect(r?.labOverrides).toEqual({});
    expect(Object.getPrototypeOf(r?.sqmOverrides)).toBe(Object.prototype);
  });

  it("uses the plan's locked buffer whatever was saved", () => {
    const locked = { ...cat, limits: { ...cat.limits, lockedBufferPct: 0 } } as BoqCatalogue;
    expect(parseSavedEstimate(JSON.stringify({ ...good, buffer: 9 }), locked)?.buffer).toBe(0);
  });
});
