// Repo-level contract: every app that should be connected to the shared login still is.
// Reads the source tree so a missing proxy, a wrong slug or a copy-pasted guard fails in CI, not in production.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { APPS, MODULES } from "@beavle/config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");
const has = (rel: string) => existsSync(path.join(root, rel));

const GATED_APPS = ["app", ...MODULES.map((m) => m.slug)];

describe("every gated app is wired to the shared login", () => {
  for (const slug of GATED_APPS) {
    describe(slug, () => {
      it("refreshes the shared session in src/proxy.ts", () => {
        expect(has(`apps/${slug}/src/proxy.ts`)).toBe(true);
        const src = read(`apps/${slug}/src/proxy.ts`);
        expect(src).toContain("updateSessionProxy");
        expect(src).toContain("@beavle/auth/server");
        expect(src).toMatch(/export (async )?function proxy/);
        expect(src).toMatch(/export const config/);
      });
      it("has the cookie variables in its .env.example", () => {
        const env = read(`apps/${slug}/.env.example`);
        for (const v of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_COOKIE_DOMAIN"]) expect(env).toContain(v);
        expect(env).not.toContain("SERVICE_ROLE");
      });
      it("transpiles the shared packages", () => {
        const cfg = read(`apps/${slug}/next.config.ts`);
        for (const p of ["@beavle/auth", "@beavle/access", "@beavle/config"]) expect(cfg).toContain(p);
      });
    });
  }

  for (const m of MODULES) {
    it(`${m.slug}: the home page calls requireModule with its OWN slug and no other`, () => {
      const page = read(`apps/${m.slug}/src/app/page.tsx`);
      expect(page).toContain(`requireModule("${m.slug}")`);
      const others = MODULES.filter((x) => x.slug !== m.slug).filter((x) => page.includes(`requireModule("${x.slug}")`));
      expect(others).toEqual([]);
    });
  }

  it("the launcher reads the user's modules from the access package", () => {
    const page = read("apps/app/src/app/page.tsx");
    expect(page).toContain("getAccess");
    expect(page).toContain("@beavle/access/server");
  });
});

describe("only the account app handles money and the service-role key", () => {
  const nonAccount = APPS.filter((a) => a.slug !== "account");
  for (const a of nonAccount) {
    it(`${a.slug} does not reference payment or service-role secrets`, () => {
      if (!has(`apps/${a.slug}/.env.example`)) return;
      const env = read(`apps/${a.slug}/.env.example`);
      for (const secret of ["SERVICE_ROLE", "PAYSTACK", "FLUTTERWAVE", "RESEND"]) expect(env).not.toContain(secret);
    });
  }
  it("the account app owns the webhooks and checkout", () => {
    for (const f of ["api/webhooks/paystack", "api/webhooks/flutterwave", "api/checkout/init", "api/checkout/verify"]) {
      expect(has(`apps/account/src/app/${f}/route.ts`), f).toBe(true);
    }
  });
  it("no other app has a webhook or checkout route", () => {
    for (const a of nonAccount) {
      expect(has(`apps/${a.slug}/src/app/api/webhooks`), a.slug).toBe(false);
      expect(has(`apps/${a.slug}/src/app/api/checkout`), a.slug).toBe(false);
    }
  });
});

describe("local shared login works in every app", () => {
  for (const a of APPS) {
    it(`${a.slug} lets next dev serve the custom local domain`, () => {
      expect(read(`apps/${a.slug}/next.config.ts`)).toContain("allowedDevOrigins");
    });
  }
});

describe("account app is a real workspace member", () => {
  it("uses the shared packages, not vendored copies", () => {
    expect(has("apps/account/src/vendor")).toBe(false);
    const pkg = JSON.parse(read("apps/account/package.json"));
    expect(pkg.name).toBe("@beavle/account");
    expect(pkg.dependencies["@beavle/auth"]).toBeDefined();
    const tsconfig = read("apps/account/tsconfig.json");
    expect(tsconfig).not.toContain("vendor");
  });
  it("runs on the port the config says", () => {
    const port = APPS.find((a) => a.slug === "account")!.port;
    expect(read("apps/account/package.json")).toContain(`-p ${port}`);
  });
  it("is ignored-for-secrets: .env files are git-ignored", () => {
    expect(read("apps/account/.gitignore")).toContain(".env*");
  });
});

describe("marketing site links into the account app", () => {
  it("the header offers Log in and Sign up", () => {
    const header = read("apps/site/src/components/Header.tsx");
    expect(header).toContain("LOGIN_URL");
    expect(header).toContain("SIGNUP_URL");
    const cfg = read("apps/site/src/config/site.ts");
    expect(cfg).toContain("/login");
    expect(cfg).toContain("/signup");
  });
});

describe("database objects the wiring depends on exist in the migrations", () => {
  const sql = (name: string) => read(`supabase/migrations/${name}`);
  it("creates checkout_attempts locked to the service role", () => {
    const s = sql("20261214000001_checkout_attempts.sql");
    expect(s).toContain("enable row level security");
    expect(s).toContain("revoke all on table public.checkout_attempts from anon, authenticated");
  });
  it("my_active_access only exposes active, in-period subscriptions and excludes anon", () => {
    const s = sql("20261101000002_user_active_access.sql");
    expect(s).toContain("s.status = 'active'");
    expect(s).toContain("revoke select on table public.my_active_access from anon");
  });
  it("subscriptions cannot be written by clients", () => {
    const s = sql("20261101000003_beavle_rls.sql");
    expect(s).toContain("revoke insert, update, delete, truncate on table public.subscriptions from anon, authenticated");
    expect(s).not.toMatch(/on public\.subscriptions\s+for (insert|update|delete|all)/i);
  });
});
