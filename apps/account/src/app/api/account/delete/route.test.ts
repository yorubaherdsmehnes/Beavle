import { afterEach, describe, expect, it, vi } from "vitest";

const getUserMock = vi.fn();
const createAdminSupabaseMock = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
    set: () => {},
  }),
}));

vi.mock("@beavle/auth/server", () => ({
  getUser: (...args: unknown[]) => getUserMock(...args),
  createAdminSupabase: (...args: unknown[]) => createAdminSupabaseMock(...args),
}));

const VALID_SCHEMA: Record<string, Set<string>> = {
  siteos_estimate_baselines: new Set(["created_by"]),
  siteos_milestones: new Set(["certified_by"]),
  siteos_evidence: new Set(["reviewed_by"]),
  subscriptions: new Set(["user_id"]),
  checkout_attempts: new Set(["user_id"]),
};

function createSchemaValidatingAdmin(opts: {
  blocking?: Record<string, number>;
  missingTables?: Set<string>;
  errorOnTable?: Record<string, { code: string; message: string }>;
  deleteUserImpl?: (id: string) => Promise<{ error: unknown }>;
}) {
  const deleteUserMock = vi.fn(
    opts.deleteUserImpl ?? (async () => ({ error: null })),
  );

  const client = {
    from: (table: string) => {
      const allowedCols = VALID_SCHEMA[table];
      if (!allowedCols) {
        throw new Error(`Invalid table queried in test: ${table}`);
      }
      return {
        select: (column: string) => {
          if (!allowedCols.has(column)) {
            throw new Error(`Invalid column "${column}" queried on table "${table}"`);
          }
          return {
            eq: async () => {
              if (opts.errorOnTable?.[table]) {
                return { count: null, error: opts.errorOnTable[table] };
              }
              if (opts.missingTables?.has(table)) {
                return { count: null, error: { code: "42P01", message: "relation does not exist" } };
              }
              return { count: opts.blocking?.[table] ?? 0, error: null };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        deleteUser: deleteUserMock,
      },
    },
  };

  return { client, deleteUserMock };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/account/delete", () => {
  it("blocks with 409 when siteos_milestones.certified_by has rows", async () => {
    getUserMock.mockResolvedValue({ user: { id: "u-cert" }, error: null });
    const { client, deleteUserMock } = createSchemaValidatingAdmin({
      blocking: { siteos_milestones: 1 },
    });
    createAdminSupabaseMock.mockReturnValue(client);

    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(409);
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("blocks with 409 when siteos_evidence.reviewed_by has rows", async () => {
    getUserMock.mockResolvedValue({ user: { id: "u-rev" }, error: null });
    const { client, deleteUserMock } = createSchemaValidatingAdmin({
      blocking: { siteos_evidence: 2 },
    });
    createAdminSupabaseMock.mockReturnValue(client);

    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(409);
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("blocks with 409 when subscriptions has retained rows", async () => {
    getUserMock.mockResolvedValue({ user: { id: "u-sub" }, error: null });
    const { client, deleteUserMock } = createSchemaValidatingAdmin({
      blocking: { subscriptions: 1 },
    });
    createAdminSupabaseMock.mockReturnValue(client);

    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(409);
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("fails closed with 500 on unexpected database errors and never deletes", async () => {
    getUserMock.mockResolvedValue({ user: { id: "u-err" }, error: null });
    const { client, deleteUserMock } = createSchemaValidatingAdmin({
      errorOnTable: {
        siteos_estimate_baselines: { code: "XX000", message: "internal error" },
      },
    });
    createAdminSupabaseMock.mockReturnValue(client);

    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(500);
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("ignores 42P01/PGRST205 missing tables and deletes clean user", async () => {
    getUserMock.mockResolvedValue({ user: { id: "u-clean" }, error: null });
    const { client, deleteUserMock } = createSchemaValidatingAdmin({
      missingTables: new Set(["siteos_estimate_baselines"]),
    });
    createAdminSupabaseMock.mockReturnValue(client);

    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(200);
    expect(deleteUserMock).toHaveBeenCalledWith("u-clean");
  });
});
