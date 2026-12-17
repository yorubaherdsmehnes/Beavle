import type { CSSProperties } from "react";
import type { WordmarkName } from "@/config/demos";

// Module wordmarks and the Beavle logo are SVG masks, so they take the surrounding text colour. Nothing here sets a colour:
// the page's own tokens decide it. The plain name stays in the page as screen-reader text.
const RATIOS: Record<WordmarkName, number> = { EstimOS: 7.549 };

export function ModuleWordmark({ name }: { name: WordmarkName }) {
  const style = {
    "--wm-src": `url(/wordmarks/${name.toLowerCase()}.svg)`,
    "--wm-ar": RATIOS[name],
  } as CSSProperties;
  return (
    <span className="wm-wrap">
      <span className="wm" style={style} aria-hidden="true" />
      <span className="sr-only">{name}</span>
    </span>
  );
}

// The Beavle logo: the same mask technique, so it can sit on the ivory bar and take the bar's text colour.
export function BeavleMark() {
  const style = { "--wm-src": "url(/beavle-logo.svg)", "--wm-ar": 384 / 57 } as CSSProperties;
  return (
    <span className="wm-wrap bv-mark">
      <span className="wm" style={style} aria-hidden="true" />
      <span className="sr-only">Beavle</span>
    </span>
  );
}

// A module's wordmark. Used wherever a module is named: the navbar, cards, drawer and headings.
export function ModuleBadge({ name }: { name: WordmarkName }) {
  return (
    <span className="mod-badge">
      <ModuleWordmark name={name} />
    </span>
  );
}
