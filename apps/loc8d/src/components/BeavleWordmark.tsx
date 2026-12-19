import type { CSSProperties } from "react";

// The Beavle wordmark (public/beavle-logo.svg, 384 x 57) as a CSS mask, so it takes the surrounding text colour.
const RATIO = 384 / 57;

export function BeavleWordmark() {
  const style = { "--wm-src": "url(/beavle-logo.svg)", "--wm-ar": RATIO } as CSSProperties;
  return (
    <span className="wm-wrap">
      <span className="wm" style={style} aria-hidden="true" />
      <span className="sr-only">Beavle</span>
    </span>
  );
}
