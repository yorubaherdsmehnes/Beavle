import { describe, expect, it } from "vitest";
import { identityLabel, providerName } from "./oauth-providers";

describe("providerName", () => {
  it("maps supabase ids to labels", () => {
    expect(providerName("x")).toBe("X");
    expect(providerName("twitter")).toBe("X");
    expect(providerName("linkedin_oidc")).toBe("LinkedIn");
    expect(providerName("something_new")).toBe("something_new");
  });
});

describe("identityLabel", () => {
  it("prefers the email", () => {
    expect(identityLabel("x", { email: "a@b.co", user_name: "ada" })).toBe("a@b.co");
  });
  it("falls back to the X handle when X gives no email", () => {
    expect(identityLabel("x", { user_name: "ada" })).toBe("@ada");
    expect(identityLabel("x", { preferred_username: "@ada" })).toBe("@ada");
  });
  it("returns undefined when there is nothing to show", () => {
    expect(identityLabel("x", {})).toBeUndefined();
    expect(identityLabel("google", null)).toBeUndefined();
  });
});
