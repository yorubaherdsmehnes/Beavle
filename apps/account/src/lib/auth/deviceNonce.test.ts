import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { sha256Hex, sha256HexFallback } from "./deviceNonce";

const ref = (s: string) => createHash("sha256").update(s).digest("hex");

describe("sha256 fallback for non-secure (plain http) local domains", () => {
  it.each(["", "abc", "e2e-nonce", "x".repeat(55), "x".repeat(56), "x".repeat(64), "x".repeat(1000), "héllo wörld ✓"])(
    "matches Node's SHA-256 for %#",
    (input) => {
      expect(sha256HexFallback(input)).toBe(ref(input));
    },
  );
  it("sha256Hex uses the same result whichever path runs", async () => {
    expect(await sha256Hex("nonce")).toBe(ref("nonce"));
  });
  it("produces a 64-char hex string that isNonceHash accepts", () => {
    expect(sha256HexFallback("a")).toMatch(/^[a-f0-9]{64}$/);
  });
});
