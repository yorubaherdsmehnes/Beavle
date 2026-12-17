// A tiny stand-in for Supabase Auth + the one PostgREST view the apps read (my_active_access).
// Only for the end-to-end test: it accepts ANY token_hash on /auth/v1/verify and signs real-looking HS256 JWTs.
// It is not a security reference; the real project is the source of truth.
import http from "node:http";
import { createHmac } from "node:crypto";

const SECRET = "e2e-only-secret";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

export const TEST_USER = {
  id: "11111111-1111-4111-8111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "ada@example.com",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function sign(payload) {
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64(payload);
  return `${head}.${body}.${createHmac("sha256", SECRET).update(`${head}.${body}`).digest("base64url")}`;
}
function verify(token) {
  const [h, b, s] = String(token).split(".");
  if (!h || !b || !s) return null;
  if (createHmac("sha256", SECRET).update(`${h}.${b}`).digest("base64url") !== s) return null;
  const payload = JSON.parse(Buffer.from(b, "base64url").toString());
  return payload.exp * 1000 > Date.now() ? payload : null;
}

export async function startMockSupabase(port = 54399) {
  const state = { modules: new Set(), revoked: new Set(), log: [] };

  const session = () => {
    const now = Math.floor(Date.now() / 1000);
    const access = sign({ sub: TEST_USER.id, aud: "authenticated", role: "authenticated", email: TEST_USER.email, iat: now, exp: now + 3600, session_id: "s1" });
    return { access_token: access, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: `r-${Date.now()}`, user: TEST_USER };
  };

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] || "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

    const url = new URL(req.url, "http://mock");
    state.log.push(`${req.method} ${url.pathname}`);
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(body === undefined ? "" : JSON.stringify(body)); };
    const bearer = (req.headers.authorization || "").replace(/^Bearer /, "");
    const claims = verify(bearer);

    if (url.pathname === "/__access") {            // test control: POST {modules:[...]}
      let raw = ""; for await (const c of req) raw += c;
      state.modules = new Set(JSON.parse(raw || "{}").modules || []);
      return send(200, { modules: [...state.modules] });
    }
    if (url.pathname === "/__log") return send(200, state.log);
    if (url.pathname === "/auth/v1/verify" && req.method === "POST") return send(200, session());
    if (url.pathname === "/auth/v1/token") return send(200, session());
    if (url.pathname === "/auth/v1/user") return claims ? send(200, TEST_USER) : send(401, { msg: "invalid JWT" });
    if (url.pathname === "/auth/v1/logout") { state.log.push("LOGOUT"); return send(204); }
    if (url.pathname === "/rest/v1/my_active_access") {
      if (!claims) return send(401, { message: "JWT required" });
      return send(200, [...state.modules].map((m) => ({ module_slug: m })));
    }
    if (url.pathname.startsWith("/rest/v1/")) return send(200, []);
    return send(404, { msg: `mock has no ${url.pathname}` });
  });

  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${port}`, state, setModules: (m) => state.modules = new Set(m), close: () => new Promise((r) => server.close(r)) };
}
