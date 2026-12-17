// Proves the persistence design: ONE sign-in on the account app is visible on every other subdomain, because the
// session lives in a cookie (beavle-session) whose Domain is the shared parent. Uses the real @supabase/ssr clients
// with a fake Supabase Auth behind fetch, and a cookie jar that applies browser rules (Domain matching, host-only, Secure, deletion).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { createServerSupabase, getUser, type CookieStoreLike } from "../client";

const SUPABASE = "http://supabase.test";
const KEY = "anon-key";

// ---- minimal browser cookie jar ------------------------------------------------------------------------------
type Stored = { name: string; value: string; domain: string | null; host: string; secure: boolean };
class Jar {
  cookies: Stored[] = [];
  storeFor(host: string, https = true): CookieStoreLike & { set(n: string, v: string, o?: Record<string, unknown>): void } {
    return {
      getAll: () =>
        this.cookies
          .filter((c) => (c.domain ? host === c.domain.replace(/^\./, "") || host.endsWith(c.domain.startsWith(".") ? c.domain : `.${c.domain}`) : c.host === host))
          .filter((c) => !c.secure || https)
          .map(({ name, value }) => ({ name, value })),
      set: (name, value, options = {}) => {
        const domain = (options.domain as string | undefined) ?? null;
        // A browser rejects a Domain the page is not on.
        if (domain && !(host === domain.replace(/^\./, "") || host.endsWith(`.${domain.replace(/^\./, "")}`))) return;
        this.cookies = this.cookies.filter((c) => !(c.name === name && c.domain === domain && c.host === (domain ? "" : host)));
        const expired = value === "" || (typeof options.maxAge === "number" && options.maxAge <= 0);
        if (!expired) this.cookies.push({ name, value, domain, host: domain ? "" : host, secure: options.secure === true });
      },
    };
  }
  names() { return this.cookies.map((c) => c.name).sort(); }
}

// ---- fake Supabase Auth ----------------------------------------------------------------------------------------
const SECRET = "test-secret";
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(sub: string, expSeconds: number) {
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64({ sub, aud: "authenticated", role: "authenticated", exp: expSeconds, iat: expSeconds - 3600, email: "ada@example.com" });
  const sig = createHmac("sha256", SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
const USER = (extra: object = {}) => ({ id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "ada@example.com", app_metadata: {}, user_metadata: extra, created_at: "2026-01-01T00:00:00Z" });

function installFakeSupabase(opts: { metadata?: object } = {}) {
  const calls: string[] = [];
  const fake = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    calls.push(`${init?.method ?? "GET"} ${url.pathname}`);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.pathname === "/auth/v1/verify") {
      const now = Math.floor(Date.now() / 1000);
      return json({ access_token: jwt(USER().id, now + 3600), refresh_token: "r-1", expires_in: 3600, expires_at: now + 3600, token_type: "bearer", user: USER(opts.metadata) });
    }
    if (url.pathname === "/auth/v1/user") {
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? "";
      return auth.startsWith("Bearer ") ? json(USER(opts.metadata)) : json({ msg: "no token" }, 401);
    }
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
    return json({ msg: `unhandled ${url.pathname}` }, 404);
  });
  vi.stubGlobal("fetch", fake);
  return calls;
}

const prodEnv = { supabaseUrl: SUPABASE, supabaseAnonKey: KEY, nodeEnv: "production" };

beforeEach(() => {
  vi.stubEnv("COOKIE_DOMAIN", "");
  vi.stubEnv("NEXT_PUBLIC_COOKIE_DOMAIN", "");
  vi.stubEnv("VERCEL_ENV", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function signInOnAccount(jar: Jar) {
  const account = createServerSupabase(jar.storeFor("account.beavle.com"), prodEnv);
  const { error } = await account.auth.verifyOtp({ token_hash: "hash", type: "email" });
  expect(error).toBeNull();
}

describe("one sign-in, every subdomain", () => {
  it("a session created on account.beavle.com is read on every other Beavle subdomain", async () => {
    installFakeSupabase();
    const jar = new Jar();
    await signInOnAccount(jar);

    expect(jar.cookies.length).toBeGreaterThan(0);
    expect(jar.cookies.every((c) => c.domain === ".beavle.com" && c.secure)).toBe(true);
    expect(jar.names()[0]).toMatch(/^beavle-session/);

    for (const host of ["www.beavle.com", "app.beavle.com", "idraw.beavle.com", "estimos.beavle.com", "loc8d.beavle.com", "waves.beavle.com", "siteos.beavle.com", "orbitos.beavle.com", "demo.beavle.com"]) {
      const { user, error } = await getUser(jar.storeFor(host), prodEnv);
      expect(error, host).toBeNull();
      expect(user?.email, host).toBe("ada@example.com");
    }
  });

  it("a domain that is not a Beavle subdomain never sees the session", async () => {
    installFakeSupabase();
    const jar = new Jar();
    await signInOnAccount(jar);
    for (const host of ["beavle.com.evil.example", "evilbeavle.com", "localhost"]) {
      const { user } = await getUser(jar.storeFor(host), prodEnv);
      expect(user, host).toBeNull();
    }
  });

  it("a large session is split into chunks and still reassembles on another subdomain", async () => {
    installFakeSupabase({ metadata: { bio: "x".repeat(9000) } });
    const jar = new Jar();
    await signInOnAccount(jar);
    expect(jar.names().length).toBeGreaterThan(1);
    const { user } = await getUser(jar.storeFor("idraw.beavle.com"), prodEnv);
    expect(user?.id).toBe(USER().id);
  });

  it("signing out on the account app signs the user out everywhere", async () => {
    installFakeSupabase();
    const jar = new Jar();
    await signInOnAccount(jar);
    const account = createServerSupabase(jar.storeFor("account.beavle.com"), prodEnv);
    await account.auth.signOut();
    expect(jar.cookies).toHaveLength(0);
    const { user } = await getUser(jar.storeFor("idraw.beavle.com"), prodEnv);
    expect(user).toBeNull();
  });

  it("without a shared Domain (the wrong setup) the session stays on one host: this is what the Domain attribute fixes", async () => {
    installFakeSupabase();
    const jar = new Jar();
    const hostOnly = { ...prodEnv, cookieDomain: "" };
    // NODE_ENV=development with no local domain gives a host-only cookie.
    const dev = { ...hostOnly, nodeEnv: "development" };
    const account = createServerSupabase(jar.storeFor("account.localhost"), dev);
    await account.auth.verifyOtp({ token_hash: "h", type: "email" });
    expect((await getUser(jar.storeFor("account.localhost"), dev)).user).not.toBeNull();
    expect((await getUser(jar.storeFor("idraw.localhost"), dev)).user).toBeNull();
  });

  it("a custom local parent domain shares the login in development", async () => {
    installFakeSupabase();
    vi.stubEnv("NEXT_PUBLIC_LOCAL_DOMAIN", "beavle.test");
    const jar = new Jar();
    const dev = { supabaseUrl: SUPABASE, supabaseAnonKey: KEY, nodeEnv: "development" };
    await createServerSupabase(jar.storeFor("account.beavle.test", false), dev).auth.verifyOtp({ token_hash: "h", type: "email" });
    expect(jar.cookies.every((c) => c.domain === ".beavle.test" && !c.secure)).toBe(true);
    expect((await getUser(jar.storeFor("idraw.beavle.test", false), dev)).user?.email).toBe("ada@example.com");
  });
});
