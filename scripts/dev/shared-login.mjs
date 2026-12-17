// Sets up local development so ONE login works on every app, the same way it does in production.
//
//   node scripts/dev/shared-login.mjs [domain]        (default domain: beavle.test)
//
// Why: browsers refuse a shared cookie across *.localhost, so the apps need a real-looking parent domain.
// This script (1) writes NEXT_PUBLIC_LOCAL_DOMAIN=<domain> into every apps/*/.env.local (keeps other lines),
// (2) prints the hosts-file lines to add, and (3) prints the Supabase redirect URLs to allow.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const domain = (process.argv[2] || "beavle.test").toLowerCase();
if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || domain.endsWith(".localhost")) {
  console.error(`"${domain}" is not usable. Use something like beavle.test (not *.localhost: browsers reject shared cookies there).`);
  process.exit(1);
}

const apps = readdirSync(path.join(root, "apps"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(path.join(root, "apps", d.name, "package.json")))
  .map((d) => {
    const pkg = JSON.parse(readFileSync(path.join(root, "apps", d.name, "package.json"), "utf8"));
    const port = /-p\s+(\d+)/.exec(pkg.scripts?.dev ?? "")?.[1];
    return { dir: d.name, sub: d.name === "site" ? "www" : d.name, port };
  });

for (const a of apps) {
  const file = path.join(root, "apps", a.dir, ".env.local");
  const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
  const kept = lines.filter((l) => !l.startsWith("NEXT_PUBLIC_LOCAL_DOMAIN="));
  while (kept.length && kept[kept.length - 1] === "") kept.pop();
  kept.push(`NEXT_PUBLIC_LOCAL_DOMAIN=${domain}`, "");
  writeFileSync(file, kept.join("\n"));
  console.log(`wrote apps/${a.dir}/.env.local`);
}

console.log(`\nAdd these lines to your hosts file (macOS/Linux: /etc/hosts, Windows: C:\\Windows\\System32\\drivers\\etc\\hosts):\n`);
for (const a of apps) console.log(`127.0.0.1 ${a.sub}.${domain}`);

const account = apps.find((a) => a.dir === "account");
if (account) {
  console.log(`\nIn Supabase (Authentication > URL Configuration) add:\n  http://account.${domain}:${account.port}/auth/callback`);
  console.log(`and in each OAuth provider's console keep the https://<project-ref>.supabase.co/auth/v1/callback URL (it does not change).`);
}
console.log(`\nThen run the apps and open http://account.${domain}:${account?.port ?? 3001}\nNote: crypto.subtle needs https, so the sign-in code uses a built-in fallback on this plain-http domain.`);
