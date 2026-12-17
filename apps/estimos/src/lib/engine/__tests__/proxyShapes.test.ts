import { describe, expect, it } from "vitest";
import { projectResponse, validateTakeoffBody } from "../proxyShapes";
import { BODY, CATALOGUE, SNAPSHOT, TAKEOFF } from "./fixtures";

describe("proxy shapes", () => {
  it("accepts the three documented answers unchanged", () => {
    expect(projectResponse("catalogue", CATALOGUE)).toEqual(CATALOGUE);
    expect(projectResponse("takeoff", TAKEOFF)).toEqual(TAKEOFF);
    expect(projectResponse("snapshot", SNAPSHOT)).toEqual(SNAPSHOT);
  });

  it("returns undefined for the wrong shape and never throws", () => {
    for (const kind of ["catalogue", "takeoff", "snapshot"] as const) for (const v of [undefined, null, 1, "x", [], {}, { data: 1 }]) expect(projectResponse(kind, v)).toBeUndefined();
  });

  it("rebuilds a request without keeping the caller's object", () => {
    const input = { ...BODY, overrides: { materials: { M01: 2 } } };
    const out = validateTakeoffBody(input);
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
    expect(out!.overrides).not.toBe(input.overrides);
  });

  it("refuses __proto__ style keys in override maps", () => {
    expect(validateTakeoffBody(JSON.parse('{"templateId":"T02","state":"Abuja","finish":"Affordable","overrides":{"materials":{"__proto__":1}}}'))).toBeNull();
  });
});
