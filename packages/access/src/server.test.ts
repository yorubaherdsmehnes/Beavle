import { describe, expect, it } from "vitest";
import { AccessCheckError, getActiveModules } from "./server";

function fakeSupabase(result: { data: unknown; error: unknown }) {
  return { from: () => ({ select: async () => result }) } as never;
}

describe("getActiveModules", () => {
  it("returns the modules from my_active_access", async () => {
    const sb = fakeSupabase({ data: [{ module_slug: "waves" }, { module_slug: "siteos" }], error: null });
    expect(await getActiveModules(sb)).toEqual(["waves", "siteos"]);
  });
  it("throws AccessCheckError when the lookup fails, never returning an empty allow", async () => {
    const sb = fakeSupabase({ data: null, error: { message: "boom" } });
    await expect(getActiveModules(sb)).rejects.toBeInstanceOf(AccessCheckError);
  });
  it("gives an empty list for a user with no subscription", async () => {
    expect(await getActiveModules(fakeSupabase({ data: [], error: null }))).toEqual([]);
  });
});
