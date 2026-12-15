import type { CSSProperties } from "react";
import { SiteosWordmark } from "./SiteosWordmark";

// The six module wordmarks and the three engine wordmarks. Each module one has its TM mark at the top right (drawn into the SVG, in the same face). Each one is an SVG in /public/wordmarks, drawn in the current text colour
// (CSS mask), so it reads on ivory and on charcoal without a second file. The plain name stays in the
// page as screen-reader text, so search, copy and paste and assistive tech still see the word.
export const WORDMARKS = {
  iDRAW: { slug: "idraw", ratio: 6.568 },
  EstimOS: { slug: "estimos", ratio: 7.549 },
  LOC8d: { slug: "loc8d", ratio: 6.509 },
  WaVES: { slug: "waves", ratio: 6.862 },
  SiteOS: { slug: "siteos", ratio: 6.494 },
  OrbitOS: { slug: "orbitos", ratio: 7.19 },
  // The three engines. Same mechanism, but no TM mark: these are internal engine names, not products.
  NCID: { slug: "ncid", ratio: 3.907 },
  DCID: { slug: "dcid", ratio: 3.958 },
  BMED: { slug: "bmed", ratio: 5.149 },
} as const;

export type ModuleName = keyof typeof WORDMARKS;

export function ModuleWordmark({ name }: { name: ModuleName }) {
  const w = WORDMARKS[name];
  const style = { "--wm-src": `url(/wordmarks/${w.slug}.svg)`, "--wm-ar": w.ratio } as CSSProperties;
  if (name === "SiteOS") {
    return (
      <span className="wm-wrap">
        <SiteosWordmark className="wm wm-svg" style={style} />
        <span className="sr-only">{name}</span>
      </span>
    );
  }
  return (
    <span className="wm-wrap">
      <span className="wm" style={style} aria-hidden="true" />
      <span className="sr-only">{name}</span>
    </span>
  );
}
