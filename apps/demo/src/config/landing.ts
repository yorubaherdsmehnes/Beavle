// Content for the home page, lifted from the landing page design. Edit copy and prices here.

export const VAT_NOTE = "7.5% VAT";
export const COMPANY = "Beavle";
export const ROLLOUT = "Jan 1, 2027";

export type Slide = { kicker: string; title: string; copy: string; rgb: string; accent: string; accentText: string };

export const SLIDES: Slide[] = [
  {
    kicker: "01 // JAN 1, 2027 ROLLOUT",
    title: "A Smarter Way to Property Development",
    copy: "Structured feasibility, cost estimation, and district risk screening for property builders, diaspora buyers, and development teams.",
    accent: "#e07a2d", accentText: "#f39c58", rgb: "224, 122, 45",
  },
  {
    kicker: "02 // CORRIDOR & VIABILITY",
    title: "Stress-Test Before You Break Ground.",
    copy: "Compare districts in LOC8d™, evaluate development scenarios in WaVES™, and track spatial growth with OrbitOS™ backed by proprietary backend intelligence.",
    accent: "#2f6fed", accentText: "#79a6ff", rgb: "47, 111, 237",
  },
  {
    kicker: "03 // MODULAR SUITE STACK",
    title: "The EazyBuild & Beavle Stack.",
    copy: "Move seamlessly from iDRAW™ and EstimOS™ to SiteOS™ across the EazyBuild, JV Desk, and PD Viability suites built for Nigerian construction realities.",
    accent: "#169c6b", accentText: "#55d4a4", rgb: "22, 156, 107",
  },
];
export const SLIDE_TABS = ["01 Rollout", "02 Corridor & Viability", "03 Suite Stack"];

export type SuiteName = "EazyBuild" | "JV Desk" | "PD Viability";

export const SUITES: { name: SuiteName; code: string; price: string; modules: string[]; blurb: string; summary: string }[] = [
  {
    name: "EazyBuild", code: "SUITE 01", price: "₦25,000 / month",
    modules: ["iDRAW", "EstimOS", "SiteOS"],
    blurb: "Drafting, cost estimates and site tracking.",
    summary: "Core drafting, BOQ estimation, and site tracking for builders and estimators.",
  },
  {
    name: "JV Desk", code: "SUITE 02", price: "₦35,000 / month",
    modules: ["EstimOS", "LOC8d", "OrbitOS"],
    blurb: "Remote cost checks, district comparison and growth tracking.",
    summary: "Remote cost benchmarking, corridor screening, and area growth tracking.",
  },
  {
    name: "PD Viability", code: "SUITE 03", price: "₦150,000 / month",
    modules: ["iDRAW", "EstimOS", "LOC8d", "WaVES", "SiteOS", "OrbitOS"],
    blurb: "All six modules.",
    summary: "Full six-module access for development teams and multi-project operators.",
  },
];

export const MODULES: {
  name: string; code: string; desc: string; plans: string;
  demo: { title: string; detail: string; badge: string };
}[] = [
  { name: "iDRAW", code: "01 // DESIGN & DRAFTING", plans: "EazyBuild & PD Viability",
    desc: "Floor plans and layouts for homes and offices.",
    demo: { title: "iDRAW™ Workflow Preview", badge: "Design & Drafting Module", detail: "Preview structured architectural layout and floor-plan zoning blocks before exporting to BOQ estimation." } },
  { name: "EstimOS", code: "02 // BOQ & ESTIMATION", plans: "EazyBuild, JV Desk & PD Viability",
    desc: "Bill of quantities and material cost estimates.",
    demo: { title: "EstimOS™ Workflow Preview", badge: "BOQ & Estimation Module", detail: "Preview element-by-element bill-of-quantities structure using BMED-powered material cost benchmarks." } },
  { name: "LOC8d", code: "03 // CORRIDOR & DISTRICT", plans: "JV Desk & PD Viability",
    desc: "Compare districts and screen for risk.",
    demo: { title: "LOC8d™ Workflow Preview", badge: "Corridor & District Module", detail: "Preview district comparison scoring and documentation/title-risk screening indicators without exposing raw internal engines." } },
  { name: "WaVES", code: "04 // VIABILITY & RISK", plans: "PD Viability",
    desc: "Test feasibility and risk before you build.",
    demo: { title: "WaVES™ Workflow Preview", badge: "Viability & Risk Module", detail: "Preview development feasibility stress-testing, cost contingencies, and scenario trade-offs." } },
  { name: "SiteOS", code: "05 // SITE EXECUTION", plans: "EazyBuild & PD Viability",
    desc: "Track milestones, site logs and budget against progress.",
    demo: { title: "SiteOS™ Workflow Preview", badge: "Site Execution Module", detail: "Preview milestone checklists, daily site logs, and budget-versus-progress tracking." } },
  { name: "OrbitOS", code: "06 // SPATIAL & GROWTH", plans: "JV Desk & PD Viability",
    desc: "Track growth in an area over time.",
    demo: { title: "OrbitOS™ Workflow Preview", badge: "Spatial & Growth Module", detail: "Preview corridor expansion signals and multi-period spatial development indicators." } },
];

export const ENGINES = [
  { name: "NCID", desc: "Construction activity and timeline data." },
  { name: "DCID", desc: "Planning control benchmarks. Permits come from the planning authority." },
  { name: "BMED", desc: "Building material price benchmarks, updated often." },
] as const;

export const NON_RELIANCE =
  "BEAVLE outputs, district comparisons, cost benchmarks, and documentation risk indicators are private decision-support tools. They do not constitute legal opinions, statutory land-registry searches, architectural or quantity-surveying sign-off, or guaranteed investment or development outcomes.";

export const ADVERT_TIERS = [
  { code: "TIER 01 // WORKFLOW BANNER", price: "₦250,000 / month", desc: "Persistent bottom strip inside free-tier sessions of iDRAW, EstimOS, and LOC8d." },
  { code: "TIER 02 // INTELLIGENCE SPONSOR", price: "₦500,000 / month", desc: "Featured Category Sponsor placement inside LOC8d, WaVES, or downloadable EstimOS dossiers. Subject to category availability and Sponsorship Agreement." },
  { code: "TIER 03 // ECOSYSTEM PARTNER", price: "₦1,200,000 / quarter", desc: "Headline partner across Jan 1, 2027 rollout briefings, workshops, and diaspora showcases. Subject to category availability and Sponsorship Agreement." },
];

export const ADVERT_INTERESTS = [
  { value: "₦250k Workflow Banner", label: "Free-Tier Workflow Banner (₦250,000 / month)", checked: true },
  { value: "₦500k Dossier Sponsor", label: "Module & Dossier Sponsor (₦500,000 / month)", checked: false },
  { value: "₦1.2M Ecosystem Partner", label: "Ecosystem Launch Partner (₦1,200,000 / quarter)", checked: false },
  { value: "Diaspora & Briefing Showcase", label: "Diaspora & Jan 1, 2027 Briefings", checked: false },
];

export const HELP_TOPICS = ["CONTACT", "SUPPORT", "REPORT"] as const;
export type HelpTopic = (typeof HELP_TOPICS)[number];
export const HELP_LABELS: Record<HelpTopic, string> = {
  CONTACT: "CONTACT — Partnerships & General Inquiries",
  SUPPORT: "SUPPORT — Suite, Module & Account Assistance",
  REPORT: "REPORT — Bug, Data Accuracy or Abuse Report",
};

export const GOVERNANCE_TITLES = ["Privacy Policy", "Terms of Use", "Data Security", "Data Governance"] as const;
export type GovernanceTitle = (typeof GOVERNANCE_TITLES)[number];
export const GOVERNANCE_TEXTS: Record<GovernanceTitle, string> = {
  "Privacy Policy": "Beavle collects only contact and workflow information voluntarily submitted or necessary to deliver requested services, in accordance with the Nigeria Data Protection Act (NDPA) 2023. Users may request access, correction, or deletion of personal data where applicable.",
  "Terms of Use": "BEAVLE provides decision-support software tools and analytical benchmarks. All estimates, corridor comparisons, and risk indicators are non-statutory and must not replace independent legal due diligence, official land registry searches, or licensed professional sign-off. Paid suite and sponsorship fees exclude 7.5% VAT.",
  "Data Security": "We apply access controls, encrypted transport, and role-based restrictions to protect platform accounts and restrict access to proprietary backend intelligence systems.",
  "Data Governance": "Proprietary backend engines (NCID, DCID, BMED) remain strictly internal to protect intellectual property and data integrity. Public and commercial outputs are scoped to authorized user workflows without exposing raw internal datasets.",
};

// URL slugs for the individual pages (/suites/[slug], /modules/[slug], /help/[topic]).
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
export const suiteSlug = (name: string) => slugify(name); // eazybuild, jv-desk, pd-viability
export const moduleSlug = (name: string) => slugify(name); // idraw, estimos, loc8d, waves, siteos, orbitos
export const helpSlug = (t: HelpTopic) => t.toLowerCase(); // contact, support, report
export const governanceSlug = (t: GovernanceTitle) => slugify(t); // privacy-policy, terms-of-use, data-security, data-governance

// A suite is "coming soon" when its price isn't a real amount yet (e.g. "Upcoming" or "TBA"): no digits means no price.
export const isComingSoon = (price: string) => !/\d/.test(price);
