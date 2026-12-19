import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// The demo is public. These checks fail if the LOC8d engine, its market data or the platform's billing and database
// plumbing find their way back into the repo.
const ROOT = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const sources = walk(join(ROOT, "src")).filter((f) => /\.(ts|tsx|css|json)$/.test(f) && !f.includes("__tests__"));
const text = (f: string) => readFileSync(f, "utf8");
const rel = (f: string) => relative(ROOT, f);

describe("nothing proprietary in the demo", () => {
  it("has none of the LOC8d engine, data, billing or account files", () => {
    for (const p of [
      "src/data", "src/domains/ncid", "src/domains/viability", "src/domains/reports", "src/lib/domain-data", "src/lib/supabase",
      "src/core/auth", "src/core/access", "src/core/navigation", "src/config/constants", "src/instrumentation.ts", "src/hooks/useUserHooks.ts",
      "src/domains/homes/lib/data.ts", "src/domains/homes/lib/engine.ts", "src/domains/homes/lib/fundingSimulation.ts",
      "src/domains/homes/lib/portfolioScoring.ts", "src/domains/homes/lib/rankingAlgorithms.ts", "src/domains/homes/lib/densityRules.ts",
      "scripts/export-domain-data.mjs", "scripts/blender", "LOC8D_RESTORE_NOTES.md",
    ]) expect(existsSync(join(ROOT, p)), p).toBe(false);
  });

  it("has no JSON data files in src", () => {
    expect(walk(join(ROOT, "src")).filter((f) => f.endsWith(".json"))).toEqual([]);
  });

  it("names no database table or billing rule, and does not describe how districts are scored", () => {
    const bad = /engine_current_state|engine_saved_sessions|engine_report_exports|export_feedback_ratings|homes_shares|supabase|marketerCommission|priceNaira|Monte Carlo|Markowitz|efficient frontier|runPortfolioOptimization|findBestLandSize|Manifest \d/i;
    const engines = /\b(?:NCID|DCID|BMED|DENSITY_RULES)\b/;
    for (const f of sources) {
      if (rel(f).endsWith("manifest.ts")) continue;
      expect(text(f), rel(f)).not.toMatch(bad);
      expect(text(f), rel(f)).not.toMatch(engines);
    }
  });

  it("never exposes the engine address or key to the browser", () => {
    for (const f of sources) {
      const t = text(f);
      expect(t, rel(f)).not.toMatch(/NEXT_PUBLIC_BEAVLE|NEXT_PUBLIC_[A-Z_]*API_KEY|api\.beavle\.com/);
      if (!rel(f).includes("api/engine")) expect(t, rel(f)).not.toMatch(/BEAVLE_(?:API_URL|LITE_API_KEY|API_KEY)|\/api\/v1\//);
    }
  });
});
