// src/lib/supabase/mockSupabaseClient.ts
//
// OFFLINE / DEMO MODE ONLY.
//
// A hand-rolled stand-in for the real @supabase/supabase-js client, just
// wide enough to satisfy how this codebase actually calls it:
//   - auth.getUser() / getSession() / onAuthStateChange() / signInWithPassword()
//     / signOut() / refreshSession()   (see AuthProvider.tsx, useUser.ts, dev-login)
//   - .from(table).select()/.insert()/.upsert()/.delete()/.eq()/.order()/
//     .maybeSingle()/.single()          (see engine-session/client.ts, useEntitlement.ts)
//
// Everything is backed by localStorage so state survives a refresh, and
// every call resolves fast with no network involved, so the whole app can
// be clicked through with zero backend, zero accounts, fully offline.
//
// This file intentionally does NOT try to be a full Postgrest client. If
// you add a new Supabase call somewhere that this mock doesn't support
// yet, the console will tell you loudly (see `unsupported()` below) rather
// than failing silently.

type Row = Record<string, unknown>;

const LS_PREFIX = "mock-supabase:";
const AUTH_USER_KEY = `${LS_PREFIX}auth:user`;

// ── Fake signed-in user ──────────────────────────────────────────────────
// Change `is_pro` / `tier` / `role` here to test different account states
// without touching any component code.
const MOCK_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "demo@offline.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  aud: "authenticated",
  created_at: new Date().toISOString(),
};

const MOCK_CLAIMS = {
  is_pro: true,
  tier: "pro" as const, // "free" | "pro" | "enterprise"
  role: "developer" as const,
};

function makeFakeJwt(claims: Record<string, unknown>): string {
  // Not a real signature, just enough base64url structure for
  // AuthProvider's decodeAccessTokenPayload() to parse successfully.
  const header = btoa(JSON.stringify({ alg: "none", typ: "JWT" }));
  const payload = btoa(JSON.stringify({ app_metadata: claims }));
  return `${header}.${payload}.mock-signature`;
}

function isSignedIn(): boolean {
  return window.localStorage.getItem(AUTH_USER_KEY) !== null;
}

function currentSession() {
  if (!isSignedIn()) return null;
  return {
    access_token: makeFakeJwt(MOCK_CLAIMS),
    refresh_token: "mock-refresh-token",
    expires_in: 3600,
    token_type: "bearer",
    user: MOCK_USER,
  };
}

type AuthListener = (event: string, session: unknown) => void;
const listeners = new Set<AuthListener>();

function notify(event: string) {
  const session = currentSession();
  listeners.forEach((cb) => cb(event, session));
}

function unsupported(label: string) {
  console.warn(
    `[mockSupabaseClient] "${label}" isn't implemented in the offline mock yet. ` +
      `Add it to mockSupabaseClient.ts if a component actually needs it.`,
  );
}

// ── Generic table storage ────────────────────────────────────────────────
function tableKey(table: string) {
  return `${LS_PREFIX}table:${table}`;
}

function readTable(table: string): Row[] {
  try {
    const raw = window.localStorage.getItem(tableKey(table));
    return raw ? (JSON.parse(raw) as Row[]) : [];
  } catch {
    return [];
  }
}

function writeTable(table: string, rows: Row[]) {
  window.localStorage.setItem(tableKey(table), JSON.stringify(rows));
}

// ── Chainable fake query builder ─────────────────────────────────────────
// Supabase's real builder is a thenable: `await supabase.from(x).select(y)`
// works because the builder itself implements `.then()`. We mirror that so
// every existing `await supabase.from(...).select(...).eq(...)` call site
// in the app keeps working unmodified.
class MockQueryBuilder implements PromiseLike<{ data: unknown; error: null }> {
  private table: string;
  private mode: "select" | "insert" | "upsert" | "delete" = "select";
  private payload: Row | Row[] | null = null;
  private filters: Array<[string, unknown]> = [];
  private wantSingle: "single" | "maybeSingle" | null = null;
  private upsertConflictKey: string | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(_columns?: string) {
    if (this.mode === "select") return this;
    // insert/upsert(...).select() -> return the row(s) just written
    return this;
  }

  insert(payload: Row | Row[]) {
    this.mode = "insert";
    this.payload = payload;
    return this;
  }

  upsert(payload: Row | Row[], opts?: { onConflict?: string }) {
    this.mode = "upsert";
    this.payload = payload;
    this.upsertConflictKey = opts?.onConflict ?? null;
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }

  order(_column: string, _opts?: { ascending?: boolean }) {
    // No-op: fine for demo data volumes. Extend if you need real ordering.
    return this;
  }

  limit(_count: number) {
    return this;
  }

  maybeSingle() {
    this.wantSingle = "maybeSingle";
    return this;
  }

  single() {
    this.wantSingle = "single";
    return this;
  }

  private matches(row: Row) {
    return this.filters.every(([col, val]) => row[col] === val);
  }

  private execute(): { data: unknown; error: null } {
    let rows = readTable(this.table);

    if (this.mode === "select") {
      const matched = rows.filter((r) => this.matches(r));
      if (this.wantSingle) {
        return { data: matched[0] ?? null, error: null };
      }
      return { data: matched, error: null };
    }

    if (this.mode === "insert") {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload!];
      const withIds = incoming.map((r) => ({
        id: (r.id as string) ?? crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...r,
      }));
      rows = [...rows, ...withIds];
      writeTable(this.table, rows);
      return { data: this.wantSingle ? withIds[0] : withIds, error: null };
    }

    if (this.mode === "upsert") {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload!];
      const keyCols = this.upsertConflictKey?.split(",") ?? ["id"];
      for (const incomingRow of incoming) {
        const idx = rows.findIndex((r) =>
          keyCols.every((k) => r[k] === incomingRow[k]),
        );
        if (idx >= 0) rows[idx] = { ...rows[idx], ...incomingRow };
        else rows.push({ id: crypto.randomUUID(), ...incomingRow });
      }
      writeTable(this.table, rows);
      return { data: incoming, error: null };
    }

    if (this.mode === "delete") {
      const remaining = rows.filter((r) => !this.matches(r));
      writeTable(this.table, remaining);
      return { data: null, error: null };
    }

    unsupported(`from(${this.table}).<unknown mode>`);
    return { data: null, error: null };
  }

  then<TResult1 = { data: unknown; error: null }, TResult2 = never>(
    onfulfilled?:
      | ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

// ── Public mock client ───────────────────────────────────────────────────
export function createMockSupabaseClient() {
  return {
    auth: {
      async getUser() {
        return { data: { user: isSignedIn() ? MOCK_USER : null }, error: null };
      },
      async getSession() {
        return { data: { session: currentSession() }, error: null };
      },
      onAuthStateChange(callback: AuthListener) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => listeners.delete(callback),
            },
          },
        };
      },
      async signInWithPassword(_creds: { email: string; password: string }) {
        // Any password works in offline mode, this never leaves the browser.
        window.localStorage.setItem(AUTH_USER_KEY, "1");
        notify("SIGNED_IN");
        return { data: { user: MOCK_USER, session: currentSession() }, error: null };
      },
      async signInWithOtp(_opts: unknown) {
        unsupported("auth.signInWithOtp");
        return { data: {}, error: { message: "Not available offline. Use dev-login-style instant sign-in instead." } };
      },
      async signInWithOAuth(_opts: unknown) {
        // Real signInWithOAuth redirects the browser to the provider (Google,
        // etc.) and never really "returns" from the caller's point of view.
        // There's no provider to redirect to offline, so instead of crashing
        // (the original bug) we fail soft with a clear message and no
        // navigation, same shape/behavior as signInWithOtp above.
        unsupported("auth.signInWithOAuth");
        return {
          data: { provider: null, url: null },
          error: { message: "OAuth sign-in isn't available offline. Use dev-login-style instant sign-in instead." },
        };
      },
      async signOut() {
        window.localStorage.removeItem(AUTH_USER_KEY);
        notify("SIGNED_OUT");
        return { error: null };
      },
      async refreshSession() {
        notify("TOKEN_REFRESHED");
        return { data: { session: currentSession() }, error: null };
      },
    },
    from(table: string) {
      return new MockQueryBuilder(table);
    },
    async rpc(fn: string, _args?: Record<string, unknown>) {
      if (fn === "try_record_export") {
        return { data: [{ new_count: 1, allowed: true }], error: null };
      }
      if (fn === "get_export_usage") {
        return { data: 0, error: null };
      }
      unsupported(`rpc(${fn})`);
      return { data: null, error: null };
    },
  };
}

// Convenience for the demo/dev-login page: sign in instantly with no
// email/password prompt at all.
export function mockSignIn() {
  window.localStorage.setItem(AUTH_USER_KEY, "1");
  notify("SIGNED_IN");
}

export function mockSignOut() {
  window.localStorage.removeItem(AUTH_USER_KEY);
  notify("SIGNED_OUT");
}