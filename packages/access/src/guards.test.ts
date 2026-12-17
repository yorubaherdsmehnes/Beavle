// The guards that sit in front of every module: signed out, signed in without the module, signed in with it, and lookup failure.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  rows: [] as Array<{ module_slug: string }>,
  dbError: null as null | { message: string },
  requireUserArgs: [] as unknown[],
}));

class Redirect extends Error {
  constructor(public url: string) {
    super(`REDIRECT ${url}`);
  }
}

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock("@beavle/auth/server", () => ({
  getUser: async () => ({ user: state.user, error: null }),
  requireUser: async (opts: unknown) => {
    state.requireUserArgs.push(opts);
    if (!state.user) throw new Redirect("https://account.beavle.com/login?return_to=x");
    return state.user;
  },
  createServerSupabase: () => ({
    from: (table: string) => ({
      select: async () => (table === "my_active_access" ? { data: state.rows, error: state.dbError } : { data: null, error: { message: "wrong table" } }),
    }),
  }),
}));
vi.mock("@beavle/auth", () => ({
  plansUrl: (m?: string) => `https://account.beavle.com/plans${m ? `?module=${m}` : ""}`,
}));

import { AccessCheckError, checkModule, getAccess, requireModule } from "./server";

beforeEach(() => {
  state.user = null;
  state.rows = [];
  state.dbError = null;
  state.requireUserArgs = [];
});

const signedIn = () => (state.user = { id: "u1", email: "ada@example.com" });

describe("requireModule", () => {
  it("sends a signed-out visitor to account login, asking to come back to this module", async () => {
    await expect(requireModule("idraw")).rejects.toMatchObject({ url: expect.stringContaining("/login") });
    expect(state.requireUserArgs[0]).toMatchObject({ app: "idraw" });
  });

  it("sends a signed-in user without the module to the account plans page", async () => {
    signedIn();
    state.rows = [{ module_slug: "estimos" }];
    await expect(requireModule("idraw")).rejects.toMatchObject({ url: "https://account.beavle.com/plans?module=idraw" });
  });

  it("sends a user with no subscription at all to plans", async () => {
    signedIn();
    await expect(requireModule("waves")).rejects.toMatchObject({ url: "https://account.beavle.com/plans?module=waves" });
  });

  it("lets a user through when the module is in an active subscription", async () => {
    signedIn();
    state.rows = [{ module_slug: "estimos" }, { module_slug: "idraw" }];
    const result = await requireModule("idraw");
    expect(result.user.id).toBe("u1");
    expect(result.modules).toEqual(["idraw", "estimos"]);
  });

  it("every one of the six modules is gated by its own slug", async () => {
    signedIn();
    for (const slug of ["idraw", "estimos", "loc8d", "waves", "siteos", "orbitos"] as const) {
      state.rows = [{ module_slug: slug }];
      await expect(requireModule(slug)).resolves.toBeTruthy();
      state.rows = [{ module_slug: slug === "idraw" ? "waves" : "idraw" }];
      await expect(requireModule(slug)).rejects.toBeInstanceOf(Redirect);
    }
  });

  it("fails closed when the access lookup errors: throws, never lets the user in, never redirects to plans", async () => {
    signedIn();
    state.dbError = { message: "db down" };
    await expect(requireModule("idraw")).rejects.toBeInstanceOf(AccessCheckError);
  });

  it("ignores rows with an unknown module slug", async () => {
    signedIn();
    state.rows = [{ module_slug: "admin" }];
    await expect(requireModule("idraw")).rejects.toBeInstanceOf(Redirect);
  });
});

describe("getAccess (launcher)", () => {
  it("returns the user and their modules, defaulting the return app to the launcher", async () => {
    signedIn();
    state.rows = [{ module_slug: "loc8d" }];
    const r = await getAccess();
    expect(r.modules).toEqual(["loc8d"]);
    expect(state.requireUserArgs[0]).toMatchObject({ app: "app" });
  });
  it("redirects a signed-out user to login", async () => {
    await expect(getAccess()).rejects.toBeInstanceOf(Redirect);
  });
  it("shows an empty list (not an error) for a signed-in user with no plan", async () => {
    signedIn();
    expect((await getAccess()).modules).toEqual([]);
  });
});

describe("checkModule (route handlers)", () => {
  it("signed out -> user null, not allowed, no redirect", async () => {
    expect(await checkModule("idraw")).toEqual({ user: null, allowed: false });
  });
  it("signed in without the module -> not allowed", async () => {
    signedIn();
    state.rows = [{ module_slug: "waves" }];
    expect(await checkModule("idraw")).toMatchObject({ allowed: false });
  });
  it("signed in with the module -> allowed", async () => {
    signedIn();
    state.rows = [{ module_slug: "idraw" }];
    expect(await checkModule("idraw")).toMatchObject({ allowed: true });
  });
  it("lookup failure throws so the caller cannot treat it as allowed", async () => {
    signedIn();
    state.dbError = { message: "db down" };
    await expect(checkModule("idraw")).rejects.toBeInstanceOf(AccessCheckError);
  });
});
