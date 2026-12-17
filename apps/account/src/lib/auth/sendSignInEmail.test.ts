import { describe, expect, it } from "vitest";
import { renderSignInEmail } from "./sendSignInEmail";

describe("renderSignInEmail", () => {
  const link = "http://account.localhost:3001/auth/confirm#th=a&c=123456&b=x&rt=%2Faccount";

  it("carries the link and no code, in text and html", () => {
    const { text, html } = renderSignInEmail({ link, expiresInMinutes: 60 });
    expect(text).toContain(link);
    expect(html).toContain("&amp;b=x");
    expect(text).not.toMatch(/\bcode\b/i);
    expect(html).not.toMatch(/\bcode\b/i);
    expect(text).toContain("60 minutes");
  });

  it("escapes the link so it cannot break out of the href attribute", () => {
    const { html } = renderSignInEmail({
      link: 'https://x.example/"><script>alert(1)</script>',
      expiresInMinutes: 5,
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&quot;&gt;&lt;script&gt;");
  });
});
