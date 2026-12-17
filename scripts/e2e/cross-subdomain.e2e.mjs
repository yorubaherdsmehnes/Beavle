// End-to-end: ONE sign-in on the account app signs the user in on every other app subdomain.
// Real browser (Chromium), real Next.js dev servers for account + launcher + two modules, a mock Supabase.
//
//   npm run test:e2e
//
// Needs: `npm i -D playwright && npx playwright install chromium` (not a repo dependency, so installs stay light).
// Uses the parent domain beavle.test, which the browser is told to resolve to 127.0.0.1 (no hosts-file edit needed here).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startMockSupabase } from "./mock-supabase.mjs";

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require("playwright"); } catch { /* fall through */ }
  const globalRoot = execSync("npm root -g", { encoding: "utf8" }).trim();
  return require(path.join(globalRoot, "playwright"));
}
const { chromium } = loadPlaywright();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DOMAIN = "beavle.test";
const APPS = { account: 3001, app: 3002, idraw: 3004, waves: 3007 };
const host = (slug) => `${slug === "account" ? "account" : slug}.${DOMAIN}:${APPS[slug]}`;
const origin = (slug) => `http://${host(slug)}`;

const results = [];
let failed = false;
function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `\n      ${detail}`}`);
}

const children = [];
async function startApp(slug, env) {
  const child = spawn("npx", ["next", "dev", "-p", String(APPS[slug])], {
    cwd: path.join(root, "apps", slug),
    env: { ...process.env, ...env, NEXT_TELEMETRY_DISABLED: "1", PORT: String(APPS[slug]) },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true, // own process group, so stopAll() can kill next-server too
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  children.push(child);
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (/Ready in/.test(log)) return { child, log: () => log };
    if (child.exitCode !== null) throw new Error(`${slug} dev server exited:\n${log}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${slug} dev server did not start:\n${log}`);
}

async function warm(slug) {
  // First request compiles the route; give it time and ignore the redirect.
  await fetch(`http://127.0.0.1:${APPS[slug]}/`, { redirect: "manual", headers: { host: host(slug) } }).catch(() => {});
}

async function main() {
  const mock = await startMockSupabase(54399);
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: mock.url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-anon",
    NEXT_PUBLIC_LOCAL_DOMAIN: DOMAIN,
    NODE_ENV: "development",
  };
  // The one variable pair that makes the login shared locally. Nothing else is set: no COOKIE_DOMAIN.
  delete env.NODE_ENV;

  console.log("starting dev servers (first run compiles, this takes a minute)...");
  for (const slug of Object.keys(APPS)) await startApp(slug, env);
  for (const slug of Object.keys(APPS)) await warm(slug);

  const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP *.${DOMAIN} 127.0.0.1`, "--proxy-server=direct://"] });
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    // 1. Signed out: a module sends you to the account app's login, carrying the way back.
    await page.goto(origin("idraw"), { waitUntil: "domcontentloaded" });
    let u = new URL(page.url());
    check("signed-out visit to idraw redirects to account /login", u.host === host("account") && u.pathname === "/login", page.url());
    check("login carries return_to back to idraw", u.searchParams.get("return_to")?.startsWith(origin("idraw")) === true, page.url());

    // 2. Sign in once on the account app (the emailed-link landing page, same browser).
    await page.goto(`${origin("account")}/login`, { waitUntil: "domcontentloaded" });
    // runs inside the browser page, so `window` is a browser global
    // eslint-disable-next-line no-undef
    await page.evaluate(() => window.localStorage.setItem("beavle_signin_nonce", "e2e-nonce"));
    const hash = createHash("sha256").update("e2e-nonce").digest("hex");
    const rt = encodeURIComponent(`${origin("idraw")}/`);
    await page.goto(`${origin("account")}/auth/confirm#th=e2e-token-hash&c=123456&b=${hash}&rt=${rt}`);
    // Not subscribed yet, so after sign-in idraw sends the user to the plans page: proof idraw SAW the session.
    await page.waitForURL((url) => url.host === host("account") && url.pathname === "/plans", { timeout: 60_000 }).catch(() => {});
    u = new URL(page.url());
    check("after one sign-in, idraw recognises the user and sends them (signed in, no plan) to /plans", u.host === host("account") && u.pathname === "/plans" && u.searchParams.get("module") === "idraw", page.url());

    // 3. The cookie that makes this possible.
    const cookies = (await ctx.cookies()).filter((c) => c.name.startsWith("beavle-session"));
    check("one beavle-session cookie exists", cookies.length >= 1);
    check("its Domain is the shared parent (.beavle.test)", cookies.length > 0 && cookies.every((c) => c.domain === `.${DOMAIN}`), JSON.stringify(cookies.map((c) => c.domain)));
    check("it is a persistent cookie (survives closing the browser), not a session cookie", cookies.length > 0 && cookies.every((c) => c.expires > Date.now() / 1000 + 86400 * 30), JSON.stringify(cookies.map((c) => c.expires)));
    check("Path=/ and SameSite=Lax", cookies.every((c) => c.path === "/" && c.sameSite === "Lax"));

    // 4. Subscribe (mock) and every gated app lets the same session in with no second login.
    mock.setModules(["idraw"]);
    await page.goto(origin("idraw"), { waitUntil: "domcontentloaded" });
    const idrawText = await page.textContent("body");
    check("with idraw in the plan, idraw opens and shows the signed-in user", page.url().startsWith(origin("idraw")) && /ada@example\.com/.test(idrawText ?? ""), page.url());

    await page.goto(origin("waves"), { waitUntil: "domcontentloaded" });
    u = new URL(page.url());
    check("waves (not in the plan) goes to plans, not login: it saw the same session", u.host === host("account") && u.pathname === "/plans" && u.searchParams.get("module") === "waves", page.url());

    await page.goto(origin("app"), { waitUntil: "domcontentloaded" });
    const launcher = await page.textContent("body");
    check("launcher shows the signed-in user", /ada@example\.com/.test(launcher ?? ""));
    check("launcher offers to open iDRAW and not WaVES", /Open iDRAW/.test(launcher ?? "") && /Not in your plan/.test(launcher ?? "") && !/Open WaVES/.test(launcher ?? ""));

    // 5. Restart the browser: the persistent cookie alone restores the login.
    const saved = await ctx.storageState();
    await ctx.close();
    const ctx2 = await browser.newContext({ storageState: { cookies: saved.cookies, origins: [] } });
    const page2 = await ctx2.newPage();
    await page2.goto(origin("idraw"), { waitUntil: "domcontentloaded" });
    check("after a browser restart (cookies only, no localStorage) idraw is still signed in", /ada@example\.com/.test((await page2.textContent("body")) ?? ""), page2.url());

    // 6. Sign out once (from the launcher) and every app is signed out.
    await page2.goto(origin("app"), { waitUntil: "domcontentloaded" });
    await page2.click("text=Sign out");
    // sign-out redirects back to the launcher, which (now signed out) redirects to the account login
    await page2.waitForURL((url) => url.host === host("account") && url.pathname === "/login", { timeout: 60_000 }).catch(() => {});
    const left = (await ctx2.cookies()).filter((c) => c.name.startsWith("beavle-session"));
    check("sign out clears the shared cookie", left.length === 0, JSON.stringify(left.map((c) => c.name)));
    await page2.goto(origin("idraw"), { waitUntil: "domcontentloaded" });
    u = new URL(page2.url());
    check("after sign out, idraw asks for login again", u.host === host("account") && u.pathname === "/login", page2.url());
    await ctx2.close();

    check("no uncaught browser errors", errors.length === 0, errors.join("\n"));
  } finally {
    await browser.close();
    await mock.close();
  }
}

function stopAll() {
  for (const c of children) {
    try { process.kill(-c.pid, "SIGKILL"); } catch { try { c.kill("SIGKILL"); } catch { /* ignore */ } }
  }
}
process.on("SIGINT", () => { stopAll(); process.exit(130); });

try {
  await main();
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  stopAll();
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
