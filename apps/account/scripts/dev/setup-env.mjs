// Reads .env.beavle at the repo root and writes each app's .env.local with only what that app needs.
// Other lines already in an .env.local are kept. Run: npm run setup:env
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = path.join(root, ".env.beavle");
if (!existsSync(source)) {
  console.error("No .env.beavle found. Copy .env.beavle.example to .env.beavle and fill it in.");
  process.exit(1);
}

const values = {};
for (const line of readFileSync(source, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
  const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
  if (match && match[2]) values[match[1]] = match[2];
}

const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"].filter((k) => !values[k]);
if (missing.length) {
  console.error(`Fill these in .env.beavle first: ${missing.join(", ")}`);
  process.exit(1);
}

const shared = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_LOCAL_DOMAIN"];
const perApp = {
  account: [...shared, "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "AUTH_EMAIL_FROM", "AUTH_EMAIL_FROM_NAME",
    "CHECKOUT_ENABLED", "PAYSTACK_SECRET_KEY", "FLUTTERWAVE_SECRET_KEY", "FLUTTERWAVE_WEBHOOK_SECRET_HASH"],
  app: shared, idraw: shared, estimos: shared, loc8d: shared, waves: shared, siteos: shared, orbitos: shared,
  demo: ["NEXT_PUBLIC_LOCAL_DOMAIN", "BEAVLE_API_URL", "BEAVLE_LITE_API_KEY"],
  site: ["NEXT_PUBLIC_LOCAL_DOMAIN"],
};
const domain = values.NEXT_PUBLIC_LOCAL_DOMAIN;

for (const [app, keys] of Object.entries(perApp)) {
  const dir = path.join(root, "apps", app);
  if (!existsSync(dir)) continue;
  const set = Object.fromEntries(keys.filter((k) => values[k]).map((k) => [k, values[k]]));
  if (app === "site") set.NEXT_PUBLIC_ACCOUNT_URL = `http://account.${domain || "localhost"}:3001`;
  const file = path.join(dir, ".env.local");
  const old = existsSync(file) ? readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/) : [];
  const kept = old.filter((l) => l.trim() && !((l.split("=")[0] ?? "").trim() in set));
  writeFileSync(file, [...kept, ...Object.entries(set).map(([k, v]) => `${k}=${v}`), ""].join("\n"));
  console.log(`wrote apps/${app}/.env.local`);
}

if (domain) {
  console.log("\nHosts file lines (once):");
  for (const sub of ["www", "account", "app", "demo", "idraw", "estimos", "loc8d", "waves", "siteos", "orbitos"]) {
    console.log(`127.0.0.1 ${sub}.${domain}`);
  }
  console.log(`\nSupabase redirect URL: http://account.${domain}:3001/auth/callback`);
}
