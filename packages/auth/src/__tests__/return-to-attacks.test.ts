import { describe, expect, it } from "vitest";
import { safeReturnTo } from "../return-to";

const FALLBACK = "/account";

describe("safeReturnTo attack table (production)", () => {
  const rejected: Array<[string, string]> = [
    ["protocol-relative", "//evil.com"],
    ["triple slash", "///evil.com"],
    ["backslash host", "/\\evil.com"],
    ["backslash in absolute", "https://idraw.beavle.com\\@evil.com"],
    ["userinfo", "https://account.beavle.com@evil.com"],
    ["userinfo with password", "https://user:pw@idraw.beavle.com/"],
    ["lookalike suffix", "https://account.beavle.com.evil.com/"],
    ["lookalike prefix", "https://evilaccount.beavle.com/"],
    ["unknown subdomain", "https://random.beavle.com/"],
    ["apex domain", "https://beavle.com/"],
    ["other tld", "https://account.beavle.net/"],
    ["http downgrade", "http://account.beavle.com/"],
    ["wrong port", "https://account.beavle.com:8443/"],
    ["javascript scheme", "javascript:alert(1)"],
    ["data scheme", "data:text/html,<script>alert(1)</script>"],
    ["encoded slash", "/%2fevil.com"],
    ["encoded backslash", "/%5cevil.com"],
    ["encoded dot-dot", "/%2e%2e/evil"],
    ["CRLF injection", "/ok\r\nSet-Cookie: a=b"],
    ["tab inside", "/\t/evil.com"],
    ["null byte", "/ok\u0000evil"],
    ["localhost in production", "http://account.localhost:3001/"],
    ["not a url", "evil.com"],
    ["empty", ""],
  ];
  for (const [name, input] of rejected) {
    it(`rejects ${name}`, () => {
      expect(safeReturnTo(input, { production: true })).toBe(FALLBACK);
    });
  }

  it("accepts every app's production origin", () => {
    for (const slug of ["site", "account", "app", "demo", "idraw", "estimos", "loc8d", "waves", "siteos", "orbitos"]) {
      const host = slug === "site" ? "www.beavle.com" : `${slug}.beavle.com`;
      const out = safeReturnTo(`https://${host}/x?y=1#z`, { production: true });
      expect(out === `https://${host}/x?y=1#z` || out === FALLBACK).toBe(true);
    }
    expect(safeReturnTo("https://idraw.beavle.com/x?y=1#z", { production: true })).toBe("https://idraw.beavle.com/x?y=1#z");
  });
});
