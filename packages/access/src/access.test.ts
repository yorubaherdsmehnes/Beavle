import { describe, expect, it } from "vitest";
import { MODULES, PLANS } from "@beavle/config";
import { MODULE_SLUGS } from "@beavle/types";
import { can, modulesFromAccessRows, moduleOf } from "./index";

describe("can() fails closed", () => {
  it("denies signed-out users", () => {
    expect(can(null, "idraw.open")).toBe(false);
  });
  it("denies a user whose modules are unknown or empty", () => {
    expect(can({ id: "u1" }, "idraw.open")).toBe(false);
    expect(can({ id: "u1", modules: [] }, "idraw.open")).toBe(false);
  });
  it("denies permissions with an unknown module prefix", () => {
    expect(can({ id: "u1", modules: MODULE_SLUGS }, "nope.open" as never)).toBe(false);
  });
  it("allows only the module that is active", () => {
    const user = { id: "u1", modules: ["estimos"] as const };
    expect(can(user, "estimos.export")).toBe(true);
    expect(can(user, "idraw.export")).toBe(false);
  });
  it("reads the module from the permission prefix", () => {
    expect(moduleOf("loc8d.compare.districts")).toBe("loc8d");
    expect(moduleOf("loc9d.x")).toBeNull();
  });
});

describe("plan x module matrix (from packages/config)", () => {
  for (const plan of PLANS) {
    for (const mod of MODULES) {
      const expected = plan.modules.includes(mod.slug);
      it(`${plan.id} ${expected ? "can" : "cannot"} use ${mod.slug}`, () => {
        expect(can({ id: "u", modules: plan.modules }, `${mod.slug}.open`)).toBe(expected);
      });
    }
  }
  it("free reaches no module and developers reaches all six", () => {
    expect(PLANS.find((p) => p.id === "free")!.modules).toEqual([]);
    expect(PLANS.find((p) => p.id === "developers")!.modules).toHaveLength(6);
  });
});

describe("modulesFromAccessRows", () => {
  it("de-duplicates overlapping suites and keeps catalog order", () => {
    const rows = [{ module_slug: "estimos" }, { module_slug: "idraw" }, { module_slug: "estimos" }];
    expect(modulesFromAccessRows(rows)).toEqual(["idraw", "estimos"]);
  });
  it("drops unknown slugs and tolerates null", () => {
    expect(modulesFromAccessRows([{ module_slug: "hacked" }, { module_slug: 7 }, {}])).toEqual([]);
    expect(modulesFromAccessRows(null)).toEqual([]);
  });
});
