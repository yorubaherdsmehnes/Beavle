import { describe, expect, it } from "vitest";
import { safeReturnTo } from "../return-to";

describe("safeReturnTo", () => {
  it("allows relative paths and preserves query/hash", () => {
    expect(safeReturnTo("/plans", { production: true })).toBe("/plans");
    expect(safeReturnTo("/account?tab=security#delete", { production: true })).toBe(
      "/account?tab=security#delete",
    );
  });

  it("allows production Beavle subdomain URLs in production", () => {
    expect(
      safeReturnTo("https://idraw.beavle.com/projects/42", { production: true }),
    ).toBe("https://idraw.beavle.com/projects/42");
    expect(
      safeReturnTo("https://account.beavle.com/plans", { production: true }),
    ).toBe("https://account.beavle.com/plans");
  });

  it("rejects http Beavle URLs and localhost URLs in production", () => {
    expect(
      safeReturnTo("http://idraw.beavle.com/projects", { production: true }),
    ).toBe("/account");
    expect(
      safeReturnTo("http://idraw.localhost:3004/projects", { production: true }),
    ).toBe("/account");
  });

  it("allows localHost URLs in non-production", () => {
    expect(
      safeReturnTo("http://idraw.localhost:3004/canvas?x=1", {
        production: false,
      }),
    ).toBe("http://idraw.localhost:3004/canvas?x=1");
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeReturnTo("//evil.com/phish", { production: false })).toBe(
      "/account",
    );
    expect(safeReturnTo("///evil.com", { production: false })).toBe("/account");
    expect(safeReturnTo("//idraw.beavle.com.evil.com", { production: true })).toBe(
      "/account",
    );
  });

  it("rejects backslash tricks", () => {
    expect(safeReturnTo("/\\evil.com", { production: false })).toBe("/account");
    expect(safeReturnTo("https://idraw.beavle.com\\@evil.com", { production: true })).toBe(
      "/account",
    );
  });

  it("rejects userinfo tricks", () => {
    expect(
      safeReturnTo("https://account.beavle.com@evil.com/login", {
        production: true,
      }),
    ).toBe("/account");
    expect(
      safeReturnTo("http://idraw.localhost:3004@evil.com/", {
        production: false,
      }),
    ).toBe("/account");
  });

  it("rejects javascript: and data: schemes", () => {
    expect(safeReturnTo("javascript:alert(1)", { production: false })).toBe(
      "/account",
    );
    expect(
      safeReturnTo("data:text/html,<script>alert(1)</script>", {
        production: false,
      }),
    ).toBe("/account");
  });

  it("rejects encoded slashes and traversal attempts", () => {
    expect(safeReturnTo("/%2f%2fevil.com", { production: false })).toBe(
      "/account",
    );
    expect(safeReturnTo("/%5cevil.com", { production: false })).toBe(
      "/account",
    );
    expect(safeReturnTo("/..%2f..%2fevil", { production: false })).toBe(
      "/account",
    );
  });

  it("rejects look-alike domains and wrong ports/schemes", () => {
    expect(
      safeReturnTo("https://account.beavle.com.evil.com/account", {
        production: true,
      }),
    ).toBe("/account");
    expect(
      safeReturnTo("https://notbeavle.com/account", { production: true }),
    ).toBe("/account");
    expect(
      safeReturnTo("http://idraw.localhost:9999/test", { production: false }),
    ).toBe("/account");
    expect(
      safeReturnTo("ftp://idraw.beavle.com/file", { production: true }),
    ).toBe("/account");
  });

  it("falls back cleanly on empty, null, undefined, or control characters", () => {
    expect(safeReturnTo(null, { production: true })).toBe("/account");
    expect(safeReturnTo(undefined, { production: true })).toBe("/account");
    expect(safeReturnTo("", { production: true })).toBe("/account");
    expect(safeReturnTo("   ", { production: true })).toBe("/account");
    expect(safeReturnTo("/account\r\nSet-Cookie: x=1", { production: true })).toBe(
      "/account",
    );
  });
});
