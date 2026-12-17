import { describe, expect, it } from "vitest";
import { buildAuthErrorRedirect, oauthErrorMessage } from "./auth-errors";

const origin = "http://account.localhost:3001";

describe("buildAuthErrorRedirect", () => {
  it("sends sign-in failures to /login", () => {
    const u = buildAuthErrorRedirect(origin, "https://siteos.beavle.com/siteos", "nope");
    expect(u.pathname).toBe("/login");
    expect(u.searchParams.get("error")).toBe("nope");
  });
  it("sends link failures back to /account so a signed-in user sees the error", () => {
    expect(buildAuthErrorRedirect(origin, "/account", "x").pathname).toBe("/account");
    expect(buildAuthErrorRedirect(origin, "/accounting", "x").pathname).toBe("/login");
  });
});

describe("oauthErrorMessage", () => {
  it("uses error_description when present", () => {
    expect(oauthErrorMessage(new URLSearchParams("error_description=Identity+already+linked"))).toBe(
      "Identity already linked",
    );
  });
  it("handles a bare access_denied (user clicked Cancel on X)", () => {
    expect(oauthErrorMessage(new URLSearchParams("error=access_denied"))).toBe("Sign-in was cancelled.");
  });
  it("returns null when there is no error", () => {
    expect(oauthErrorMessage(new URLSearchParams("code=abc"))).toBeNull();
  });
});
