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
  { path: "/solutions", label: "Solutions", priority: 0.9, nav: false },
  { path: "/modules", label: "Suites & Modules", priority: 0.9, nav: false },
  { path: "/engines", label: "Engines", priority: 0.7, nav: false },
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

// Live demos hosted on the demo app (apps/demo), keyed by module slug. The "Try the live demo" button on /modules/<slug>
// goes straight to the matching demo page (<demo base>/<slug>). (The cards on /modules link to /modules/<slug>, not here.)
// Every module has an entry, so each demo page (waves, siteos, orbitos included) must exist on the demo app.
// Locally, set NEXT_PUBLIC_DEMO_URL=http://demo.localhost:3003 to point at the dev server.
const DEMO_BASE = (process.env.NEXT_PUBLIC_DEMO_URL ?? "https://demo.beavle.com").replace(/\/$/, "");
// The account app (sign up, log in, plans). Locally, set NEXT_PUBLIC_ACCOUNT_URL=http://account.localhost:3001.
const ACCOUNT_BASE = (process.env.NEXT_PUBLIC_ACCOUNT_URL ?? "https://account.beavle.com").replace(/\/$/, "");
export const LOGIN_URL = `${ACCOUNT_BASE}/login`;
export const SIGNUP_URL = `${ACCOUNT_BASE}/signup`;
// The demo app home, used by the "Try the demo" button in the header.
export const DEMO_URL = DEMO_BASE;
const demoUrl = (override: string | undefined, path: string) => (override ?? `${DEMO_BASE}${path}`).replace(/\/$/, "");

export const LIVE_DEMOS: Record<string, string> = {
  idraw: demoUrl(process.env.NEXT_PUBLIC_IDRAW_DEMO_URL, "/idraw"),
  estimos: demoUrl(process.env.NEXT_PUBLIC_ESTIMOS_DEMO_URL, "/estimos"),
  loc8d: demoUrl(process.env.NEXT_PUBLIC_LOC8D_DEMO_URL, "/loc8d"),
  waves: demoUrl(process.env.NEXT_PUBLIC_WAVES_DEMO_URL, "/waves"),
  siteos: demoUrl(process.env.NEXT_PUBLIC_SITEOS_DEMO_URL, "/siteos"),
  orbitos: demoUrl(process.env.NEXT_PUBLIC_ORBITOS_DEMO_URL, "/orbitos"),
};

// Screen recordings shown on the module pages (/modules/[slug]). Files live in /public/demos.
// To add one: drop the file in public/demos and add a line here, keyed by the module's slug.
// Animated WebP, both 540x720 (3:4). Change width/height if a new recording has a different shape.
export const DEMO_VIDEOS: Record<string, { src: string; alt: string; width: number; height: number }> = {
  idraw: { src: "/demos/idraw-demo-3x4.webp", alt: "iDRAW demo: pick a house type, then step through the layout in six steps.", width: 540, height: 720 },
  estimos: { src: "/demos/estimos-demo-3x4.webp", alt: "EstimOS demo: choose a building template, review quantities, then see the estimate.", width: 540, height: 720 },
};

// The numbers bar under the home hero. PLACEHOLDER FIGURES: replace with real, current numbers before launch.
// Do not publish usage claims that are not true. Values are plain numbers; the bar formats them (12,345).
export const HOME_STATS: { value: number; label: string }[] = [
  { value: 2480, label: "People using Beavle" },
  { value: 14326, label: "Plans generated" },
];
