import type { CSSProperties } from "react";

// The LOC8d wordmark is an SVG mask, so it takes the surrounding text colour.
// The plain name stays in the page as screen-reader text.
const RATIO = 6.509;

export function ModuleWordmark({ name = "LOC8d" }: { name?: "LOC8d" }) {
  const style = { "--wm-src": `url(/wordmarks/${name.toLowerCase()}.svg)`, "--wm-ar": RATIO } as CSSProperties;
  return (
    <span className="wm-wrap">
      <span className="wm" style={style} aria-hidden="true" />
      <span className="sr-only">{name}</span>
    </span>
  );
}
