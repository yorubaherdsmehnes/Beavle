// The demo registry. The router page (src/app/page.tsx) renders one card per entry; add a demo here and it appears.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.beavle.com").replace(/\/$/, "");

export type DemoDef = {
  slug: "idraw" | "estimos" | "loc8d";
  name: string;
  code: string;
  blurb: string;
  does: string[];
  href: string;       // path inside this app
  fullAppUrl: string; // the paid module
};

export const DEMOS: DemoDef[] = [
  {
    slug: "idraw",
    name: "iDRAW Lite",
    code: "01 // DESIGN & DRAFTING",
    blurb: "Shape a 2-bedroom bungalow in a few taps.",
    does: ["Pick a house shape and edit the plan", "Inspect it in 3D", "Download a 3-page PDF plan"],
    href: "/idraw",
    fullAppUrl: process.env.NEXT_PUBLIC_IDRAW_URL ?? "https://idraw.beavle.com",
  },
  {
    slug: "estimos",
    name: "EstimOS Lite",
    code: "02 // BOQ & ESTIMATION",
    blurb: "See what a 2-bedroom bungalow costs to build in Abuja.",
    does: ["Walk a template through its quantities", "Get a materials and labour split", "Download a one-page summary"],
    href: "/estimos",
    fullAppUrl: process.env.NEXT_PUBLIC_ESTIMOS_URL ?? "https://estimos.beavle.com",
  },
  {
    slug: "loc8d",
    name: "LOC8d Lite",
    code: "03 // CORRIDOR & DISTRICT",
    blurb: "Enter a budget and see how far it builds in Abuja or Lagos.",
    does: ["Check a district against your capital", "See land, build and funding timeline", "Switch between naira and dollars"],
    href: "/loc8d",
    fullAppUrl: process.env.NEXT_PUBLIC_LOC8D_URL ?? "https://loc8d.beavle.com",
  },
];
