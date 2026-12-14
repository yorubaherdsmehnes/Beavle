#!/usr/bin/env node
// Copies the Beavle favicon and icons from /brand into every app under /apps.
//   npm run brand:sync    write the files (and fill an empty `icons: []` in manifest.ts)
//   npm run brand:check   exit 1 if any app is out of date (for CI)
// Edit the files in /brand, then run brand:sync. Do not edit the copies inside apps.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const brand = join(root, "brand");
const check = process.argv.includes("--check");

// brand file -> where it lands inside an app. {app} = src/app or app, whichever the app uses.
const FILES = [
  ["favicon.ico", "{app}/favicon.ico"],
  ["icon.png", "{app}/icon.png"],
  ["apple-icon.png", "{app}/apple-icon.png"],
  ["icon-192.png", "public/icons/icon-192.png"],
  ["icon-512.png", "public/icons/icon-512.png"],
  ["maskable-512.png", "public/icons/maskable-512.png"],
];

const MANIFEST_ICONS = `icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]`;

const appsDir = join(root, "apps");
if (!existsSync(appsDir)) { console.error("No apps/ folder at " + root); process.exit(2); }

let stale = 0;
for (const name of readdirSync(appsDir).sort()) {
  const dir = join(appsDir, name);
  if (!statSync(dir).isDirectory() || !existsSync(join(dir, "package.json"))) continue;
  const appRel = existsSync(join(dir, "src", "app")) ? "src/app" : "app";
  const notes = [];

  for (const [src, target] of FILES) {
    const dest = join(dir, target.replace("{app}", appRel));
    const want = readFileSync(join(brand, src));
    const have = existsSync(dest) ? readFileSync(dest) : null;
    if (have && have.equals(want)) continue;
    stale++;
    notes.push(target.replace("{app}", appRel));
    if (!check) { mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, want); }
  }

  // Placeholder manifests have `icons: []`. Fill them. Manifests that already list icons are left alone.
  const manifest = join(dir, appRel, "manifest.ts");
  if (existsSync(manifest)) {
    const text = readFileSync(manifest, "utf8");
    if (/icons:\s*\[\s*\]/.test(text)) {
      stale++;
      notes.push(`${appRel}/manifest.ts (icons)`);
      if (!check) writeFileSync(manifest, text.replace(/icons:\s*\[\s*\]/, MANIFEST_ICONS));
    }
  }
  console.log(`${name.padEnd(10)} ${notes.length ? (check ? "out of date: " : "updated: ") + notes.join(", ") : "ok"}`);
}
if (check && stale) { console.error(`\n${stale} item(s) out of date. Run: npm run brand:sync`); process.exit(1); }
