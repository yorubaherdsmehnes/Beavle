import { beforeEach, describe, expect, it, vi } from "vitest";

const generateLinkMock = vi.fn();
const sendMock = vi.fn();
const rateLimitMock = vi.fn();

vi.mock("@beavle/auth/server", () => ({
  createAdminSupabase: () => ({ auth: { admin: { generateLink: generateLinkMock } } }),
}));
vi.mock("../../../../lib/auth/sendSignInEmail", () => ({
  sendSignInEmail: (...args: unknown[]) => sendMock(...args),
}));
vi.mock("../../../../lib/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) => rateLimitMock(...args),
}));

import { POST } from "./route";

const ORIGIN = "http://account.localhost:3001";
const NONCE = "c".repeat(64);

function req(body: unknown, headers: Record<string, string> = { origin: ORIGIN }, url = `${ORIGIN}/api/auth/email-signin`) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  generateLinkMock.mockReset();
  sendMock.mockReset();
  rateLimitMock.mockReset();
  rateLimitMock.mockResolvedValue({ success: true, remaining: 5 });
  generateLinkMock.mockResolvedValue({
    data: { properties: { hashed_token: "HASHED", email_otp: "123456" } },
    error: null,
  });
  sendMock.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/auth/email-signin", () => {
  it("mints a token, emails a link only, and answers ok", async () => {
    const res = await POST(req({ email: " Ada@Example.com ", returnTo: "/plans", nonceHash: NONCE }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    expect(generateLinkMock).toHaveBeenCalledWith({ type: "magiclink", email: "ada@example.com" });
    const sent = sendMock.mock.calls[0][0];
    expect(sent.to).toBe("ada@example.com");
    expect(sent.code).toBeUndefined();
    expect(sent.link.startsWith(`${ORIGIN}/auth/confirm#`)).toBe(true);
    const frag = new URLSearchParams(sent.link.split("#")[1]);
    expect(frag.get("th")).toBe("HASHED");
    expect(frag.get("c")).toBe("123456"); // carried in the fragment only, for the other-device screen
    expect(frag.get("b")).toBe(NONCE);
    expect(frag.get("rt")).toBe("/plans");
  });

  it("replaces an off-site return_to with /account", async () => {
    await POST(req({ email: "a@b.co", returnTo: "https://evil.example/steal", nonceHash: NONCE }));
    const frag = new URLSearchParams(sendMock.mock.calls[0][0].link.split("#")[1]);
    expect(frag.get("rt")).toBe("/account");
  });

  it("always links to our own origin, even if the request URL host is forged", async () => {
    await POST(req({ email: "a@b.co", nonceHash: NONCE }, { origin: ORIGIN }, "https://evil.example/api/auth/email-signin"));
    expect(sendMock.mock.calls[0][0].link.startsWith(`${ORIGIN}/auth/confirm#`)).toBe(true);
  });

  it("rejects a foreign Origin without doing any work", async () => {
    const res = await POST(req({ email: "a@b.co", nonceHash: NONCE }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(generateLinkMock).not.toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it.each([
    ["bad json", "{not json"],
    ["missing email", { nonceHash: NONCE }],
    ["bad email", { email: "nope", nonceHash: NONCE }],
    ["missing nonce", { email: "a@b.co" }],
    ["bad nonce", { email: "a@b.co", nonceHash: "short" }],
  ])("400 on %s", async (_name, body) => {
    const res = await POST(req(body));
    expect(res.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("429 when rate limited, and sends nothing", async () => {
    rateLimitMock.mockResolvedValueOnce({ success: true, remaining: 1 }).mockResolvedValueOnce({ success: false, remaining: 0 });
    const res = await POST(req({ email: "a@b.co", nonceHash: NONCE }));
    expect(res.status).toBe(429);
    expect(generateLinkMock).not.toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("limits per IP and per (normalised) email", async () => {
    await POST(req({ email: "A@B.co", nonceHash: NONCE }, { origin: ORIGIN, "x-forwarded-for": "9.9.9.9, 1.1.1.1" }));
    const keys = rateLimitMock.mock.calls.map((c) => c[0]);
    expect(keys).toContain("signin-ip:9.9.9.9");
    expect(keys).toContain("signin-email:a@b.co");
  });

  it("500 and no email if the token cannot be generated", async () => {
    generateLinkMock.mockResolvedValue({ data: null, error: { message: "boom" } });
    const res = await POST(req({ email: "a@b.co", nonceHash: NONCE }));
    expect(res.status).toBe(500);
    expect(sendMock).not.toHaveBeenCalled();
    expect(JSON.stringify(await res.json())).not.toContain("boom");
  });

  it("502 with a generic message if the email provider fails", async () => {
    sendMock.mockRejectedValue(new Error("Resend send failed (403): secret detail"));
    const res = await POST(req({ email: "a@b.co", nonceHash: NONCE }));
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("secret detail");
  });
});
