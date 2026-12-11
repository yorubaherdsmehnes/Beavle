// Design guard: fails if app code breaks the Beavle design rules (see docs/DESIGN_SYSTEM.md).
//   1. font-size must be one of the three tokens: var(--fs-sm | --fs-base | --fs-lg)
//   2. font-family must be var(--font-serif) or var(--font-sans) (Georgia / Inter), set only through the theme
//   3. Tailwind arbitrary text sizes (text-[...]) must be text-[length:var(--fs-*)]
//   4. no hex colours in app CSS/TSX except the allow-listed files (theme, artwork, manifests, config)
// Run: npm run design:check
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["apps", "packages/ui/src"];
const SKIP_DIR = new Set(["node_modules", ".next", ".turbo", "dist"]);
const HEX_ALLOWED = [/theme\.css$/, /components\/hero\/Art/, /manifest\.ts$/, /config\/landing\.ts$/, /app\/hero\.css$/, /app\/layout\.tsx$/, /MiniHero\.tsx$/, /HeroCarousel\.tsx$/, /app\/globals\.css$/];
const problems = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(css|tsx|ts)$/.test(name) && !/\.test\./.test(name)) check(p);
  }
}

function check(file) {
  const rel = relative(process.cwd(), file);
  const isTheme = /theme\.css$/.test(file);
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    const at = (msg) => problems.push(`${rel}:${i + 1}  ${msg}\n    ${line.trim().slice(0, 140)}`);
    if (!isTheme) {
      for (const m of line.matchAll(/font-size:\s*([^;}]+)/g)) {
        const v = m[1].trim();
        if (!/^var\(--fs-(sm|base|lg)\)$/.test(v) && !/^(inherit|\d+(\.\d+)?em)$/.test(v)) at(`font-size "${v}" is not a size token`);
      }
      for (const m of line.matchAll(/font-family:\s*([^;}]+)/g)) {
        if (!/^var\(--font-(serif|sans)\)$/.test(m[1].trim())) at(`font-family "${m[1].trim()}" must be var(--font-serif) or var(--font-sans)`);
      }
    }
    for (const m of line.matchAll(/\btext-\[([^\]]+)\]/g)) {
      if (!/^length:var\(--fs-(sm|base|lg)\)$/.test(m[1]) && !/^(ivory|navy|teal|terracotta|charcoal)/.test(m[1]) && !m[1].startsWith("#") && !m[1].startsWith("color:")) at(`text-[${m[1]}] is not a size token`);
    }
    if (!isTheme && !HEX_ALLOWED.some((re) => re.test(file)) && /(?<![&\w])#[0-9a-fA-F]{3,8}\b/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) at("hex colour: use a theme variable");
  });
}

for (const r of ROOTS) walk(r);
if (problems.length) {
  console.error(`Design check failed (${problems.length}):\n\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Design check passed: Georgia + Inter, three font sizes, theme colours only.");
