// The demo registry. The router page (src/app/page.tsx) renders one card per entry, and the shared navbar's demo dropdown lists them too.
// Add a demo here and it appears on both.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.beavle.com").replace(/\/$/, "");

// The module wordmark shown for each demo. Keys match the SVGs in /public/wordmarks.
export type WordmarkName = "iDRAW" | "EstimOS" | "LOC8d" | "SiteOS";

export type DemoDef = {
  slug: "idraw" | "estimos" | "loc8d" | "siteos";
  name: string;
  wordmark: WordmarkName;
  code: string;
  blurb: string;
  does: string[];
  href: string;       // path inside this app
  fullAppUrl: string; // the paid module
};

export const DEMOS: DemoDef[] = [
  {
    slug: "idraw",
    name: "iDRAW Demo",
    wordmark: "iDRAW",
    code: "01 // DESIGN & DRAFTING",
    blurb: "Shape a 2-bedroom bungalow in a few taps.",
    does: ["Pick a house shape and edit the plan", "Inspect it in 3D", "Download a 4-page PDF plan"],
    href: "/idraw",
    fullAppUrl: process.env.NEXT_PUBLIC_IDRAW_URL ?? "https://idraw.beavle.com",
  },
  {
    slug: "estimos",
    name: "EstimOS Demo",
    wordmark: "EstimOS",
    code: "02 // BOQ & ESTIMATION",
    blurb: "See what a bungalow, duplex or fence costs to build in Abuja or Lagos.",
    does: ["Pick a building, then set its size, state and finish", "Get a materials and labour split", "Download a one-page summary"],
    href: "/estimos",
    fullAppUrl: process.env.NEXT_PUBLIC_ESTIMOS_URL ?? "https://estimos.beavle.com",
  },
  {
    slug: "loc8d",
    name: "LOC8d Demo",
    wordmark: "LOC8d",
    code: "03 // CORRIDOR & DISTRICT",
    blurb: "Enter a budget and see how far it builds in Abuja or Lagos.",
    does: ["Check a district against your capital", "See land, build and funding timeline", "Switch between naira and dollars"],
    href: "/loc8d",
    fullAppUrl: process.env.NEXT_PUBLIC_LOC8D_URL ?? "https://loc8d.beavle.com",
  },
  {
    slug: "siteos",
    name: "SiteOS Demo",
    wordmark: "SiteOS",
    code: "04 // SITE EXECUTION",
    blurb: "Run a bungalow build as the owner: review photos, approve payments, certify stages.",
    does: ["Review site photos for each of six stages", "Approve or send back payment requests", "Certify finished stages and check the audit record"],
    href: "/siteos",
    fullAppUrl: process.env.NEXT_PUBLIC_SITEOS_URL ?? "https://siteos.beavle.com",
  },
];
