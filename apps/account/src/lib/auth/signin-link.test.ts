import { describe, expect, it } from "vitest";
import {
  buildConfirmFragment,
  isNonceHash,
  normaliseEmail,
  parseConfirmFragment,
} from "./signin-link";

describe("normaliseEmail", () => {
  it("trims and lower-cases", () => {
    expect(normaliseEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });
  it("rejects junk", () => {
    for (const bad of ["", "no-at-sign", "a@b", "a b@c.co", "@x.co", 42, null, undefined]) {
      expect(normaliseEmail(bad)).toBeNull();
    }
    expect(normaliseEmail(`${"a".repeat(250)}@x.co`)).toBeNull();
  });
});

describe("isNonceHash", () => {
  it("accepts only 64 lowercase hex chars", () => {
    expect(isNonceHash("a".repeat(64))).toBe(true);
    expect(isNonceHash("A".repeat(64))).toBe(false);
    expect(isNonceHash("a".repeat(63))).toBe(false);
    expect(isNonceHash(123)).toBe(false);
  });
});

describe("confirm fragment", () => {
  const input = { tokenHash: "th_abc", code: "123456", nonceHash: "b".repeat(64), returnTo: "/plans" };

  it("round-trips", () => {
    const parsed = parseConfirmFragment(`#${buildConfirmFragment(input)}`);
    expect(parsed).toEqual({
      tokenHash: "th_abc",
      code: "123456",
      binding: "b".repeat(64),
      returnTo: "/plans",
    });
  });

  it("falls back to /account when the return_to is missing", () => {
    expect(parseConfirmFragment("#th=x&c=1").returnTo).toBe("/account");
  });

  it("never lets a hand-edited fragment redirect off-site", () => {
    for (const evil of ["https://evil.example/x", "//evil.example", "javascript:alert(1)", "/\\evil.example"]) {
      const frag = buildConfirmFragment({ ...input, returnTo: evil });
      expect(parseConfirmFragment(frag).returnTo).toBe("/account");
    }
  });
});
