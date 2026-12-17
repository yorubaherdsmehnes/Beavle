import { describe, expect, it } from "vitest";
import { cookieDomain, sessionCookieOptions, SESSION_COOKIE_NAME } from "../cookie";

describe("cookieDomain: which hosts share one login", () => {
  it("production shares across every beavle.com subdomain", () => {
    expect(cookieDomain({ NODE_ENV: "production" })).toBe(".beavle.com");
  });

  it("an explicit domain wins, from either variable, and blank counts as unset", () => {
    expect(cookieDomain({ NODE_ENV: "production", COOKIE_DOMAIN: ".example.com" })).toBe(".example.com");
    expect(cookieDomain({ NODE_ENV: "production", NEXT_PUBLIC_COOKIE_DOMAIN: ".example.com" })).toBe(".example.com");
    expect(cookieDomain({ NODE_ENV: "production", COOKIE_DOMAIN: "  ", NEXT_PUBLIC_COOKIE_DOMAIN: "" })).toBe(".beavle.com");
  });

  it("server COOKIE_DOMAIN and browser NEXT_PUBLIC_COOKIE_DOMAIN agree when only the public one is set", () => {
    const server = cookieDomain({ NODE_ENV: "production", COOKIE_DOMAIN: undefined, NEXT_PUBLIC_COOKIE_DOMAIN: ".beavle.com" });
    const browser = cookieDomain({ NODE_ENV: "production", NEXT_PUBLIC_COOKIE_DOMAIN: ".beavle.com" });
    expect(server).toBe(browser);
  });

  it("Vercel preview deployments get a host-only cookie (a browser would reject .beavle.com there)", () => {
    expect(cookieDomain({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBeUndefined();
    expect(cookieDomain({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(".beavle.com");
  });

  it("browser on a host outside the derived domain falls back to host-only", () => {
    expect(cookieDomain({ NODE_ENV: "production" }, "my-app-git-x.vercel.app")).toBeUndefined();
    expect(cookieDomain({ NODE_ENV: "production" }, "idraw.beavle.com")).toBe(".beavle.com");
    expect(cookieDomain({ NODE_ENV: "production" }, "beavle.com")).toBe(".beavle.com");
    expect(cookieDomain({ NODE_ENV: "production" }, "evilbeavle.com")).toBeUndefined();
  });

  it("local dev is host-only by default (browsers reject Domain=.localhost)", () => {
    expect(cookieDomain({ NODE_ENV: "development" })).toBeUndefined();
    expect(cookieDomain({ NODE_ENV: "development", NEXT_PUBLIC_LOCAL_DOMAIN: "localhost" })).toBeUndefined();
  });

  it("local dev shares across a custom parent domain", () => {
    expect(cookieDomain({ NODE_ENV: "development", NEXT_PUBLIC_LOCAL_DOMAIN: "beavle.test" })).toBe(".beavle.test");
    expect(cookieDomain({ NODE_ENV: "development", NEXT_PUBLIC_LOCAL_DOMAIN: "beavle.test" }, "idraw.beavle.test")).toBe(".beavle.test");
  });
});

describe("sessionCookieOptions: one definition for browser, server and proxy", () => {
  it("fixes name, path, SameSite and Secure", () => {
    const prod = sessionCookieOptions({ NODE_ENV: "production" });
    expect(prod).toEqual({ name: SESSION_COOKIE_NAME, domain: ".beavle.com", path: "/", sameSite: "lax", secure: true });
    const dev = sessionCookieOptions({ NODE_ENV: "development" });
    expect(dev.secure).toBe(false);
    expect(dev.path).toBe("/");
    expect(dev.sameSite).toBe("lax");
  });
  it("the cookie is named beavle-session", () => {
    expect(SESSION_COOKIE_NAME).toBe("beavle-session");
  });
});
