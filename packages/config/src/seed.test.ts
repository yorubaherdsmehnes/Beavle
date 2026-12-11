import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CATALOG_MODULES as MODULES, CATALOG_SUITES as SUITES } from "./catalog";
import { buildCatalogSeedSql, DEFAULT_SEED_MIGRATION_REL_PATH } from "../../../scripts/db/generate-catalog-seed";

function parseSeedLinksFromSql(sql: string): Array<[string, string]> {
  const sectionMatch = sql.match(
    /insert into public\.suite_modules\s*\(suite_id,\s*module_id\)\s*values\s*([\s\S]*?)on conflict/i
  );
  if (!sectionMatch) {
    throw new Error("Could not find suite_modules insert block in generated SQL");
  }
  const pairs: Array<[string, string]> = [];
  const rowRegex = /\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = rowRegex.exec(sectionMatch[1])) !== null) {
    pairs.push([m[1], m[2]]);
  }
  return pairs;
}

describe("catalog seed matches packages/config", () => {
  it("generates SQL matching MODULES, SUITES, prices, and links from packages/config", () => {
    const sql = buildCatalogSeedSql(MODULES, SUITES);
    for (const mod of MODULES) {
      expect(sql).toContain(`'${mod.id}'`);
      expect(sql).toContain(`'${mod.name}'`);
    }
    for (const suite of SUITES) {
      expect(sql).toContain(`'${suite.id}'`);
      expect(sql).toContain(`, ${suite.priceNairaExVat},`);
    }

    const expectedLinks = SUITES.flatMap((s) => s.moduleIds.map((mId): [string, string] => [s.id, mId]));
    expect(parseSeedLinksFromSql(sql)).toEqual(expectedLinks);
  });

  it("matches the committed seed migration file on disk", () => {
    const repoRoot = path.resolve(__dirname, "../../..");
    const onDiskSql = fs.readFileSync(path.join(repoRoot, DEFAULT_SEED_MIGRATION_REL_PATH), "utf8");
    expect(onDiskSql).toBe(buildCatalogSeedSql(MODULES, SUITES));
  });

  it("detects drift when suite pricing or links change relative to config", () => {
    const driftedSuites = SUITES.map((s) =>
      s.id === "eazybuild" ? { ...s, priceNairaExVat: 99999 } : s
    );
    const driftedSql = buildCatalogSeedSql(MODULES, driftedSuites);
    expect(driftedSql).not.toBe(buildCatalogSeedSql(MODULES, SUITES));
  });
});
