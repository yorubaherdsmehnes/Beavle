import { describe, expect, it } from "vitest";
import { MODULE_SLUGS, SUITE_SLUGS } from "@beavle/types";
import { APPS, MODULES, PLANS, SUITES, localHost, prodHost, priceWithVat, suitesForModule } from "./index";

describe("config references resolve", () => {
  it("every suite module reference resolves to a defined module", () => {
    const known = new Set(MODULES.map((m) => m.slug));
    for (const s of SUITES) for (const m of s.modules) expect(known.has(m), `${s.slug} -> ${m}`).toBe(true);
  });
  it("every plan resolves to a suite (or free) and modules/price match the suite", () => {
    for (const p of PLANS) {
      if (p.id === "free") { expect(p.modules).toEqual([]); expect(p.demoOnly).toBe(true); continue; }
      const s = SUITES.find((x) => x.slug === p.id);
      expect(s, p.id).toBeDefined();
      expect(p.modules).toEqual(s!.modules);
      expect(p.priceNaira).toBe(s!.priceNaira);
    }
  });
  it("slug lists in @beavle/types match config exactly", () => {
    expect(MODULES.map((m) => m.slug).sort()).toEqual([...MODULE_SLUGS].sort());
    expect(SUITES.map((s) => s.slug).sort()).toEqual([...SUITE_SLUGS].sort());
  });
  it("app slugs, ports and subdomains are unique and every module has an app", () => {
    expect(new Set(APPS.map((a) => a.slug)).size).toBe(APPS.length);
    expect(new Set(APPS.map((a) => a.port)).size).toBe(APPS.length);
    expect(new Set(APPS.map((a) => a.subdomain)).size).toBe(APPS.length);
    for (const m of MODULES) expect(APPS.some((a) => a.slug === m.slug && a.kind === "module")).toBe(true);
  });
  it("every module belongs to at least one suite", () => {
    for (const m of MODULES) expect(suitesForModule(m.slug).length).toBeGreaterThan(0);
  });
  it("plan table matches the agreed prices and contents", () => {
    const by = Object.fromEntries(SUITES.map((s) => [s.slug, s]));
    expect(by.eazybuild.priceNaira).toBe(25000);
    expect(by.eazybuild.modules).toEqual(["idraw", "estimos", "siteos"]);
    expect(by.diaspora.priceNaira).toBe(35000);
    expect(by.diaspora.modules).toEqual(["estimos", "loc8d", "orbitos"]);
    expect(by.developers.priceNaira).toBe(150000);
    expect(by.developers.modules).toHaveLength(6);
  });
  it("hosts are derived under beavle.com / localhost", () => {
    expect(prodHost("idraw")).toBe("idraw.beavle.com");
    expect(prodHost("site")).toBe("www.beavle.com");
    expect(localHost("account")).toBe("account.localhost:3001");
    expect(() => prodHost("nope" as never)).toThrow();
  });
  it("local hosts follow NEXT_PUBLIC_LOCAL_DOMAIN when set", async () => {
    const { vi } = await import("vitest");
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_LOCAL_DOMAIN", "beavle.test");
    const fresh = await import("./index");
    expect(fresh.localHost("account")).toBe("account.beavle.test:3001");
    expect(fresh.localHost("idraw")).toBe("idraw.beavle.test:3004");
    expect(fresh.prodHost("idraw")).toBe("idraw.beavle.com");
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it("VAT is added on top", () => expect(priceWithVat(25000)).toBe(26875));
});
