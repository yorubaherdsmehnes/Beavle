import { describe, expect, it } from "vitest";
import { MODULES as CATALOG_MODULES, SUITES as CATALOG_SUITES } from "@beavle/config";
import { MODULES, SUITES } from "./landing";

// The site prints suites, prices and modules from src/config/landing.ts. The platform (database seed, plans, access)
// reads the same facts from packages/config. These tests fail if the two copies ever disagree, so the site cannot
// advertise a price or a module list that billing and access do not honour.

describe("site copy matches packages/config", () => {
  it("lists the same modules, in the same order, with the same wording", () => {
    expect(MODULES.map((m) => m.name)).toEqual(CATALOG_MODULES.map((m) => m.name));
    for (const cm of CATALOG_MODULES) {
      const m = MODULES.find((x) => x.name === cm.name);
      expect(m, cm.name).toBeDefined();
      expect(m!.code, cm.name).toBe(cm.code);
      expect(m!.desc, cm.name).toBe(cm.desc);
      expect(m!.demo, cm.name).toEqual(cm.demo);
    }
  });

  it("lists the same suites with the same prices, modules and wording", () => {
    expect(SUITES.map((s) => s.name)).toEqual(CATALOG_SUITES.map((s) => s.name));
    for (const cs of CATALOG_SUITES) {
      const s = SUITES.find((x) => x.name === cs.name)!;
      expect(s.code, cs.name).toBe(cs.code);
      expect(s.blurb, cs.name).toBe(cs.blurb);
      expect(s.summary, cs.name).toBe(cs.summary);
      expect(Number(s.price.split(" / ")[0].replace(/[^0-9]/g, "")), `${cs.name} price`).toBe(cs.priceNaira);
      const names = cs.modules.map((slug) => CATALOG_MODULES.find((m) => m.slug === slug)!.name);
      expect(s.modules, `${cs.name} modules`).toEqual(names);
    }
  });
});
