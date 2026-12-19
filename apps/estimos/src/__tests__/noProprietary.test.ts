import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// EstimOS is a public site. These checks fail if anything that belongs to the engine API (rates, formulas, quantity
// ratios, building templates, catalogue ids) or a way around the proxy (a public key variable, a direct API address)
// finds its way back into the repo.
const ROOT = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const sources = walk(join(ROOT, "src")).filter((f) => /\.(ts|tsx|css|json)$/.test(f) && !f.includes("__tests__"));
const text = (f: string) => readFileSync(f, "utf8");
const rel = (f: string) => relative(ROOT, f);

describe("nothing proprietary in EstimOS", () => {
  it("has none of the engine, template or rate files", () => {
    for (const p of ["src/domains/estimos/engine", "src/domains/estimos/templates.ts", "src/config/constants", "src/config/constants/begin.json", "scripts/blender"]) {
      expect(existsSync(join(ROOT, p)), p).toBe(false);
    }
  });

  it("has no JSON data files in src (rates and templates were JSON)", () => {
    expect(walk(join(ROOT, "src")).filter((f) => f.endsWith(".json"))).toEqual([]);
  });

  it("never imports or mentions the engine's files or constants", () => {
    const bad = /begin\.json|estimos\/engine|estimos\/templates|boqEngine|estimateCost|beginConstants|wastagePct|tierMultiplier|logisticsPct|rebarKgPerM|materialQuantityMultiplier/;
    for (const f of sources) expect(text(f), rel(f)).not.toMatch(bad);
  });

  it("carries no material or labour catalogue ids (M01.., L01..) in source", () => {
    for (const f of sources) expect(text(f), rel(f)).not.toMatch(/["'`](?:M|L)\d{2}["'`]/);
  });

  it("carries no per-state rate tables", () => {
    for (const f of sources) expect(text(f), rel(f)).not.toMatch(/\b(?:abuja|lagos)\s*:\s*\d{3,}/i);
  });

  it("never exposes the engine address or key to the browser", () => {
    for (const f of sources) {
      const t = text(f);
      expect(t, rel(f)).not.toMatch(/NEXT_PUBLIC_BEAVLE|NEXT_PUBLIC_[A-Z_]*API_KEY/);
      expect(t, rel(f)).not.toMatch(/api\.beavle\.com/);
      if (!rel(f).includes("api/engine")) expect(t, rel(f)).not.toMatch(/BEAVLE_API_(?:URL|KEY)/);
    }
  });

  it("only the proxy route talks to the engine", () => {
    for (const f of sources) {
      if (rel(f).includes("api/engine")) continue;
      expect(text(f), rel(f)).not.toMatch(/\/api\/v1\//);
    }
  });

  it("names no other Beavle product, package or internal document", () => {
    for (const f of sources) expect(text(f), rel(f)).not.toMatch(/Manifest \d|@beavle\/|engine_pdf_|supabase|apps\/estimos|packages\/core/i);
    expect(existsSync(join(ROOT, "src/shared")), "src/shared").toBe(false);
  });

  it("keeps secrets out of tracked files", () => {
    const ignore = readFileSync(join(ROOT, ".gitignore"), "utf8");
    expect(ignore).toMatch(/^\.env$/m);
    expect(ignore).toMatch(/^\.env\.\*$/m);
    const example = readFileSync(join(ROOT, ".env.example"), "utf8");
    expect(example).not.toMatch(/[A-Za-z0-9]{32,}/);
  });
});
