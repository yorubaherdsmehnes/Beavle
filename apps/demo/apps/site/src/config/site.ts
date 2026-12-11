// One place for every name, URL and route on the site. Change things here.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.beavle.com").replace(/\/$/, "");
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://app.beavle.com").replace(/\/$/, "");
// The installable Beavle PWA. The "Install app" button opens its /install page.
export const APP_INSTALL_URL = (process.env.NEXT_PUBLIC_PWA_URL ?? "https://app.beavle.com").replace(/\/$/, "");
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@beavle.com";

export const SITE = {
  name: "Beavle",
  tagline: "Know where to build, and whether it pays.",
  description:
    "Beavle gives property investors and builders in Nigeria clear answers before they spend on land. Rank districts, split your capital, and test whether a build is allowed, viable and fundable.",
  locale: "en_NG",
} as const;

// Public pages. Used by the header, footer and sitemap.
export const PAGES = [
  { path: "/", label: "Home", priority: 1.0, nav: false },
  { path: "/suites", label: "Suites", priority: 0.9, nav: false },
  { path: "/modules", label: "Modules & Engines", priority: 0.9, nav: false },
  { path: "/news", label: "News", priority: 0.5, nav: false },
  { path: "/careers", label: "Careers", priority: 0.4, nav: false },
  { path: "/adverts", label: "Adverts", priority: 0.5, nav: false },
  { path: "/help", label: "Help", priority: 0.5, nav: false },
  { path: "/contact", label: "Contact", priority: 0.4, nav: false },
  { path: "/data-security", label: "Data Security", priority: 0.2, nav: false },
  { path: "/data-governance", label: "Data Governance", priority: 0.2, nav: false },
  { path: "/privacy", label: "Privacy", priority: 0.2, nav: false },
  { path: "/terms", label: "Terms", priority: 0.2, nav: false },
  { path: "/cookies", label: "Cookies", priority: 0.2, nav: false },
] as const;

// Links into the live tools. Used by the plots and waves pages.
export const TOOLS = {
  homes: process.env.NEXT_PUBLIC_HOMES_URL ?? APP_URL,
  waves: process.env.NEXT_PUBLIC_WAVES_URL ?? APP_URL,
  compliance: process.env.NEXT_PUBLIC_COMPLIANCE_URL ?? APP_URL,
  risk: process.env.NEXT_PUBLIC_RISK_URL ?? APP_URL,
  funding: process.env.NEXT_PUBLIC_FUNDING_URL ?? APP_URL,
  ncid: process.env.NEXT_PUBLIC_NCID_URL ?? APP_URL,
} as const;

// Live demos hosted on the demo app (apps/demo), keyed by module slug. Modules not listed here use their /modules/<slug> preview page.
export const LIVE_DEMOS: Record<string, string> = {
  loc8d: (process.env.NEXT_PUBLIC_LOC8D_DEMO_URL ?? "https://demo.beavle.com/loc8d").replace(/\/$/, ""),
};
