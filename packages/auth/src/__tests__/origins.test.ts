import { describe, expect, it } from "vitest";
import { appOrigin, loginUrl, plansUrl } from "../origins";

describe("origins", () => {
  it("builds production and local origins from the config hosts", () => {
    expect(appOrigin("idraw", true)).toBe("https://idraw.beavle.com");
    expect(appOrigin("site", true)).toBe("https://www.beavle.com");
    expect(appOrigin("account", false)).toBe("http://account.localhost:3001");
    expect(appOrigin("siteos", false)).toBe("http://siteos.localhost:3008");
  });

  it("builds a login URL that carries return_to", () => {
    const url = new URL(loginUrl("https://waves.beavle.com/", true));
    expect(url.origin).toBe("https://account.beavle.com");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("return_to")).toBe("https://waves.beavle.com/");
  });

  it("omits return_to when none is given", () => {
    expect(loginUrl(undefined, true)).toBe("https://account.beavle.com/login");
  });

  it("builds a plans URL with the wanted module", () => {
    expect(plansUrl("estimos", true)).toBe("https://account.beavle.com/plans?module=estimos");
  });
});
