// EstimOS as its own project. SiteNav reads this one entry for its wordmark link and the "full" link.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.beavle.com").replace(/\/$/, "");

export type WordmarkName = "EstimOS";

export type DemoDef = {
  slug: "estimos";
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
    slug: "estimos",
    name: "EstimOS",
    wordmark: "EstimOS",
    code: "02 // BOQ & ESTIMATION",
    blurb: "See what a bungalow, duplex or fence costs to build in Abuja or Lagos.",
    does: ["Pick a building, then set its size, state and finish", "Get a materials and labour split", "Download a full cost estimate"],
    href: "/",
    fullAppUrl: process.env.NEXT_PUBLIC_ESTIMOS_URL ?? "https://estimos.beavle.com",
  },
];
