// Repairs app package.json files in the beavle monorepo. Run from the repo root:
//   node scripts/fix/fix-workspaces.mjs --dry-run     (preview)
//   node scripts/fix/fix-workspaces.mjs               (apply; originals saved as package.json.bak)
// Fixes: an app whose package.json is a copy of the ROOT one (name "beavle", dev = "turbo run dev"),
// a standalone-named EstimOS ("estimos" on port 3004 -> "@beavle/estimos" on 3005), and stray per-app lockfiles.
// It keeps every other field (dependencies etc.). It never touches the root package.json.
import { existsSync, readFileSync, readdirSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import path from "node:path";

const DRY = process.argv.includes("--dry-run");
const root = process.cwd();
const appsDir = path.join(root, "apps");
if (!existsSync(appsDir) || !existsSync(path.join(root, "turbo.json"))) {
  console.error("Run this from the beavle repo root (the folder with turbo.json and apps/).");
  process.exit(1);
}
const PORTS = { site: 3000, account: 3001, app: 3002, demo: 3003, idraw: 3004, estimos: 3005, loc8d: 3006, waves: 3007, siteos: 3008, orbitos: 3009 };
const rootPkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));

let changed = 0, warnings = 0;
const say = (m) => console.log(m);
const warn = (m) => { warnings++; console.log("WARNING: " + m); };

for (const d of readdirSync(appsDir, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  const dir = d.name, file = path.join(appsDir, dir, "package.json");
  if (!existsSync(file)) { warn(`apps/${dir} has no package.json`); continue; }
  let pkg;
  try { pkg = JSON.parse(readFileSync(file, "utf8")); } catch { warn(`apps/${dir}/package.json is not valid JSON`); continue; }

  const scripts = { ...(pkg.scripts ?? {}) };
  const usesTurbo = Object.values(scripts).some((v) => typeof v === "string" && /\bturbo\b/.test(v));
  const isRootCopy = pkg.name === rootPkg.name || usesTurbo || Array.isArray(pkg.workspaces);
  const standaloneEstimos = dir === "estimos" && pkg.name === "estimos";
  const wantName = `@beavle/${dir}`;
  const port = PORTS[dir];
  const notes = [];

  if (isRootCopy || standaloneEstimos) {
    if (pkg.name !== wantName) { notes.push(`name "${pkg.name}" -> "${wantName}"`); pkg.name = wantName; }
    if (!port) { warn(`apps/${dir}: no known port for this app, set dev/start scripts by hand`); }
    else {
      const want = { dev: `next dev -p ${port}`, build: "next build", start: `next start -p ${port}` };
      for (const [k, v] of Object.entries(want)) {
        const cur = scripts[k];
        const bad = !cur || /\bturbo\b/.test(cur) || (k !== "build" && /-p\s+\d+/.test(cur) && !cur.includes(`-p ${port}`));
        if (bad) { notes.push(`scripts.${k}: ${cur ? `"${cur}"` : "(missing)"} -> "${v}"`); scripts[k] = v; }
      }
    }
    if (isRootCopy) {
      // Everything else in a copied root file (db:* scripts with root-relative paths, lint, e2e, root devDependencies) is junk here.
      for (const k of Object.keys(scripts)) if (!["dev", "build", "start"].includes(k)) { delete scripts[k]; }
      if (Object.keys(pkg.scripts ?? {}).some((k) => !["dev", "build", "start"].includes(k))) notes.push("removed copied root scripts (db:*, lint, test:e2e, ...)");
      for (const k of ["workspaces", "packageManager", "devDependencies", "engines"]) if (pkg[k] !== undefined) { notes.push(`removed copied "${k}"`); delete pkg[k]; }
      if (pkg.version === rootPkg.version && pkg.description === undefined) { /* keep version */ }
    }
    pkg.scripts = scripts;
    pkg.private = true;
  } else if (pkg.name !== wantName) {
    warn(`apps/${dir}: package name is "${pkg.name}", docs expect "${wantName}" (left alone)`);
  }

  const hasDeps = !!(pkg.dependencies?.next && pkg.dependencies?.react);
  if (!hasDeps) warn(`apps/${dir} has no next/react in dependencies, so it will not run. If its package.json was overwritten, restore it with "git checkout HEAD -- apps/${dir}/package.json" (then re-run this script), or add the dependencies back by hand.`);

  if (notes.length) {
    changed++;
    say(`apps/${dir}/package.json:\n  - ${notes.join("\n  - ")}`);
    if (!DRY) { copyFileSync(file, file + ".bak"); writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n"); }
  }
  const lock = path.join(appsDir, dir, "package-lock.json");
  if (existsSync(lock)) { changed++; say(`apps/${dir}/package-lock.json: delete (only the root lockfile is used)`); if (!DRY) rmSync(lock); }
}

say(`\n${DRY ? "Would change" : "Changed"} ${changed} item(s), ${warnings} warning(s).`);
say("Next: npm install   then   npx turbo run dev --filter=@beavle/account");
