// Database-shaped view of the catalog (modules, suites, suite_modules).
// This is DERIVED from ./definitions, which is the single source of truth.
// scripts/db/generate-catalog-seed.ts turns this into supabase/migrations/20261101000004_seed_catalog.sql,
// and seed.test.ts fails if the committed SQL no longer matches.
// Prices are integer Naira excluding 7.5% VAT.
import { MODULES, SUITES } from "./definitions";
import type { ModuleSlug } from "@beavle/types";

export interface CatalogModule {
  id: string;
  slug: string;
  name: string;
  code: string;
  description: string;
  plansLabel: string;
  sortOrder: number;
}

export interface CatalogSuite {
  id: string;
  slug: string;
  name: string;
  code: string;
  priceNairaExVat: number;
  blurb: string;
  summary: string;
  moduleIds: string[];
  sortOrder: number;
}

/** "EazyBuild & Developers Suites", "EazyBuild, Diaspora & Developers Suites", "Developers Suite". */
function plansLabelFor(slug: ModuleSlug): string {
  const names = SUITES.filter((s) => s.modules.includes(slug)).map((s) => s.name.replace(/ Suite$/, ""));
  if (names.length === 0) return "";
  const joined = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  return `${joined} ${names.length === 1 ? "Suite" : "Suites"}`;
}

export const CATALOG_MODULES: CatalogModule[] = MODULES.map((m, i) => ({
  id: m.slug,
  slug: m.slug,
  name: m.name,
  code: m.code,
  description: m.desc,
  plansLabel: plansLabelFor(m.slug),
  sortOrder: i + 1,
}));

export const CATALOG_SUITES: CatalogSuite[] = SUITES.map((s, i) => ({
  id: s.slug,
  slug: s.slug,
  name: s.name,
  code: s.code,
  priceNairaExVat: s.priceNaira,
  blurb: s.blurb,
  summary: s.summary,
  moduleIds: [...s.modules],
  sortOrder: i + 1,
}));
