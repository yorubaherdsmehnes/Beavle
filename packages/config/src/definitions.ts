// Single source of truth for suites, modules, domains and plans.
// Names, codes, blurbs and descriptions are copied verbatim from _source/beavle_site/src/config/landing.ts.
// catalog.ts derives the database seed shape from these definitions; seed.test.ts checks they cannot drift.
import type { ModuleSlug, PlanId, SuiteSlug } from "@beavle/types";

export const VAT_RATE = 0.075;
export const VAT_NOTE = "7.5% VAT";
export const COMPANY = "Beavle";
export const ROLLOUT = "Jan 1, 2027";
export const ROOT_DOMAIN = "beavle.com";
/**
 * Parent domain for local development hosts. Default "localhost" gives idraw.localhost:3004, but browsers refuse to
 * share cookies across *.localhost, so the shared login only works locally when this is a real-looking parent domain
 * (for example NEXT_PUBLIC_LOCAL_DOMAIN=beavle.test plus hosts-file entries; see docs/WIRING.md).
 */
export const LOCAL_DOMAIN = process.env.NEXT_PUBLIC_LOCAL_DOMAIN?.trim() || "localhost";

export type ModuleDef = {
  slug: ModuleSlug; name: string; code: string; desc: string;
  demo: { title: string; detail: string; badge: string };
};

export const MODULES: ModuleDef[] = [
  { slug: "idraw", name: "iDRAW", code: "01 // DESIGN & DRAFTING", desc: "Floor plans and layouts for homes and offices.",
    demo: { title: "iDRAW™ Workflow Preview", badge: "Design & Drafting Module", detail: "Preview structured architectural layout and floor-plan zoning blocks before exporting to BOQ estimation." } },
  { slug: "estimos", name: "EstimOS", code: "02 // BOQ & ESTIMATION", desc: "Bill of quantities and material cost estimates.",
    demo: { title: "EstimOS™ Workflow Preview", badge: "BOQ & Estimation Module", detail: "Preview element-by-element bill-of-quantities structure using BMED-powered material cost benchmarks." } },
  { slug: "loc8d", name: "LOC8d", code: "03 // CORRIDOR & DISTRICT", desc: "Compare districts and screen for risk.",
    demo: { title: "LOC8d™ Workflow Preview", badge: "Corridor & District Module", detail: "Preview district comparison scoring and documentation/title-risk screening indicators without exposing raw internal engines." } },
  { slug: "waves", name: "WaVES", code: "04 // VIABILITY & RISK", desc: "Test feasibility and risk before you build.",
    demo: { title: "WaVES™ Workflow Preview", badge: "Viability & Risk Module", detail: "Preview development feasibility stress-testing, cost contingencies, and scenario trade-offs." } },
  { slug: "siteos", name: "SiteOS", code: "05 // SITE EXECUTION", desc: "Track milestones, site logs and budget against progress.",
    demo: { title: "SiteOS™ Workflow Preview", badge: "Site Execution Module", detail: "Preview milestone checklists, daily site logs, and budget-versus-progress tracking." } },
  { slug: "orbitos", name: "OrbitOS", code: "06 // SPATIAL & GROWTH", desc: "Track growth in an area over time.",
    demo: { title: "OrbitOS™ Workflow Preview", badge: "Spatial & Growth Module", detail: "Preview corridor expansion signals and multi-period spatial development indicators." } },
];

export type SuiteDef = {
  slug: SuiteSlug; name: string; code: string; priceNaira: number; modules: ModuleSlug[]; blurb: string; summary: string;
};

export const SUITES: SuiteDef[] = [
  { slug: "eazybuild", name: "EazyBuild Suite", code: "SUITE 01", priceNaira: 25000, modules: ["idraw", "estimos", "siteos"],
    blurb: "Drafting, cost estimates and site tracking.",
    summary: "Core drafting, BOQ estimation, and site tracking for builders and estimators." },
  { slug: "diaspora", name: "Diaspora Suite", code: "SUITE 02", priceNaira: 35000, modules: ["estimos", "loc8d", "orbitos"],
    blurb: "Remote cost checks, district comparison and growth tracking.",
    summary: "Remote cost benchmarking, corridor screening, and area growth tracking." },
  { slug: "developers", name: "Developers Suite", code: "SUITE 03", priceNaira: 150000, modules: ["idraw", "estimos", "loc8d", "waves", "siteos", "orbitos"],
    blurb: "All six modules.",
    summary: "Full six-module access for development teams and multi-project operators." },
];

/** Plan table. Free reaches demo only; paid plans derive their modules from SUITES so they cannot drift. */
export type PlanDef = { id: PlanId; name: string; priceNaira: number; billing: "none" | "monthly"; modules: ModuleSlug[]; demoOnly: boolean };
export const PLANS: PlanDef[] = [
  { id: "free", name: "Free", priceNaira: 0, billing: "none", modules: [], demoOnly: true },
  ...SUITES.map((s): PlanDef => ({ id: s.slug, name: s.name, priceNaira: s.priceNaira, billing: "monthly", modules: s.modules, demoOnly: false })),
];

export type AppSlug = "site" | "account" | "app" | "demo" | ModuleSlug;
export type AppDef = { slug: AppSlug; name: string; subdomain: string; port: number; kind: "platform" | "module" };

/** Production host = <subdomain>.beavle.com. Local host = <subdomain>.localhost:<port>. */
export const APPS: AppDef[] = [
  { slug: "site", name: "Beavle (marketing site)", subdomain: "www", port: 3000, kind: "platform" },
  { slug: "account", name: "Beavle Account", subdomain: "account", port: 3001, kind: "platform" },
  { slug: "app", name: "Beavle Launcher", subdomain: "app", port: 3002, kind: "platform" },
  { slug: "demo", name: "Beavle Demo", subdomain: "demo", port: 3003, kind: "platform" },
  ...MODULES.map((m, i): AppDef => ({ slug: m.slug, name: m.name, subdomain: m.slug, port: 3004 + i, kind: "module" })),
];

function findApp(slug: AppSlug): AppDef {
  const a = APPS.find((x) => x.slug === slug);
  if (!a) throw new Error(`unknown app: ${slug}`);
  return a;
}
export const prodHost = (slug: AppSlug) => `${findApp(slug).subdomain}.${ROOT_DOMAIN}`;
export const localHost = (slug: AppSlug) => `${findApp(slug).subdomain}.${LOCAL_DOMAIN}:${findApp(slug).port}`;

export const getModule = (slug: ModuleSlug) => MODULES.find((m) => m.slug === slug);
export const getSuite = (slug: SuiteSlug) => SUITES.find((s) => s.slug === slug);
export const suitesForModule = (slug: ModuleSlug) => SUITES.filter((s) => s.modules.includes(slug));
export const priceWithVat = (naira: number) => Math.round(naira * (1 + VAT_RATE));
