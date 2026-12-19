// @ts-nocheck
"use client";
// Part of the HomesEngine module split (see HomesEngine.tsx for the entry
// point). Theming, mobile breakpoint hook, currency / land-unit constants,
// NCID indicator plumbing, per-district derivation helpers (land cost,
// build cost, occupancy, infra, FAR, floors, unit mix), and the shared
// financial-assumption / RNG getters.
import { useState, useEffect, useLayoutEffect, useContext, createContext } from "react";
import { RATES_FROM_NGN } from "@/lib/currency";

export const THEME_LIGHT = {
  bg: "#faf6ec",
  surf: "#fffdf8",
  raised: "#fffdf8",
  border: "#cdc2ad",
  borderCard: "#e6ded0",
  borderLight: "#e6ded0",
  pri: "#303438",
  sec: "#44494e",
  dim: "#62676c",
  accent: "#b0533a",
  accentOn: "#ffffff",
  green: "#3f7a62",
  red: "#a23b2a",
  amber: "#8a6420",
  blue: "#1e6a66",
  purple: "#7d6478",
  mono: "var(--font-inter), system-ui, sans-serif",
  display: "Georgia, 'Times New Roman', serif",
  // Cards: iDRAW's hairline card border + EstimOS's soft lift.
  shadowCard:
    "0 0 0 1px color-mix(in srgb, #9c8f7c 35%, transparent), 0 1px 3px rgba(20, 20, 15, 0.05), 0 10px 28px -14px rgba(20, 20, 15, 0.14)",
  shadowButton:
    "0 1px 1px rgba(255, 255, 255, 0.25) inset, 0 1px 2px rgba(20, 20, 15, 0.08), 0 4px 10px rgba(20, 20, 15, 0.10)",
  shadowButtonActive: "0 1px 2px rgba(20, 20, 15, 0.12) inset",
  shadowInputInset:
    "inset 0 1.5px 3px rgba(30, 50, 48, 0.09), inset 0 -1px 0 rgba(255, 255, 255, 0.5)",
  shadowPanelInset: "inset 0 0 0 1px rgba(20, 20, 15, 0.05)",
  // ---------- Floating-surface system ----------
  // Inputs/cards/buttons no longer carry a hard 1px border; instead they
  // sit on the background via a soft ambient shadow (rest state) that
  // firms up slightly on focus/hover, so surfaces read as "raised off the
  // page" (Apple-style) rather than "boxed in". radius.* is the shared
  // corner scale every surface should pull from -- sm for pills/chips,
  // md for inputs, lg for cards -- so corners stay consistent site-wide.
  radius: { sm: 10, md: 14, lg: 16, pill: 999 }, // EstimOS: control 14, card 16, pill
  shadowFloat: "0 0 0 1px #cdc2ad, 0 1px 2px rgba(20, 20, 15, 0.06)", // EstimOS control: 1px line-strong edge
  shadowFloatFocus: "0 0 0 1px #1e6a66, 0 0 0 2px rgba(30, 106, 102, 0.25)", // teal edge, as EstimOS
  shadowFloatError: "0 0 0 1.5px #b0533a", // EstimOS invalid = terracotta edge
  // Used by ToastStack to pick a solid, opaque toast color that stands
  // out against this theme's background -- see the comment there.
  isLight: true,
};
// Exact copy of HOMES's light theme. Used only by the LOC8d inputs panel
// (city / budget / land size / run button) so it matches HOMES pixel for pixel.
export const INPUTS_THEME = {
  bg: "#f4f2fa",
  surf: "#fcfbff",
  raised: "#fcfbff",
  border: "#8b95ad",
  borderCard: "color-mix(in srgb, #8b95ad 35%, transparent)",
  borderLight: "#dcd9cf",
  pri: "#0f1b38",
  sec: "#2a3a63",
  dim: "#6f7a94",
  accent: "#1f66f0",
  accentOn: "#fcfbff",
  green: "#6b7a52",
  red: "#9b4a3d",
  amber: "#a98544",
  blue: "#5b6b78",
  purple: "#7d6478",
  mono: "'JetBrains Mono', monospace",
  display: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  shadowCard:
    "0 1px 3px rgba(20, 20, 15, 0.05), 0 8px 24px rgba(20, 20, 15, 0.06)",
  shadowButton:
    "0 1px 1px rgba(255, 255, 255, 0.25) inset, 0 1px 2px rgba(20, 20, 15, 0.08), 0 4px 10px rgba(20, 20, 15, 0.10)",
  shadowButtonActive: "0 1px 2px rgba(20, 20, 15, 0.12) inset",
  shadowInputInset:
    "inset 0 1.5px 3px rgba(30, 50, 48, 0.09), inset 0 -1px 0 rgba(255, 255, 255, 0.5)",
  shadowPanelInset: "inset 0 0 0 1px rgba(20, 20, 15, 0.05)",
  // ---------- Floating-surface system ----------
  // Inputs/cards/buttons no longer carry a hard 1px border; instead they
  // sit on the background via a soft ambient shadow (rest state) that
  // firms up slightly on focus/hover, so surfaces read as "raised off the
  // page" (Apple-style) rather than "boxed in". radius.* is the shared
  // corner scale every surface should pull from -- sm for pills/chips,
  // md for inputs, lg for cards -- so corners stay consistent site-wide.
  radius: { sm: 12, md: 20, lg: 28, pill: 999 },
  shadowFloat: "0 1px 1px rgba(20, 20, 15, 0.03), 0 10px 28px -8px rgba(20, 20, 15, 0.09)",
  shadowFloatFocus: "0 1px 1px rgba(20, 20, 15, 0.03), 0 10px 30px -8px rgba(31, 102, 240, 0.18), 0 0 0 1.5px rgba(31, 102, 240, 0.5)",
  shadowFloatError: "0 1px 1px rgba(20, 20, 15, 0.03), 0 10px 26px -8px rgba(20, 20, 15, 0.09)",
  // Used by ToastStack to pick a solid, opaque toast color that stands
  // out against this theme's background -- see the comment there.
  isLight: true,
};
export const THEME_DARK = {
  // Dark is its own design, not an inverted light theme. Depth comes from
  // LIGHTNESS STEPS (bg < surf < raised), each surface carrying a 1px
  // top-edge highlight so it reads as a lit plane, instead of from
  // shadows (which are invisible on near-black). Neutrals are a cool
  // blue-grey; the old lilac-tinted borders/fog gave everything a dull
  // mauve cast. One saturated accent does the work, with a glow.
  bg: "#1d2022",
  surf: "#272b2e",
  raised: "#303438",
  border: "rgba(230, 222, 208, 0.28)",
  borderCard: "rgba(230, 222, 208, 0.16)",
  borderLight: "rgba(230, 222, 208, 0.10)",
  pri: "#faf6ec",
  sec: "#d9d2c4",
  dim: "#a8a498",
  accent: "#e0805f",
  accentOn: "#1d2022",
  green: "#6fbf9a",
  red: "#f08a7a",
  amber: "#e0b45c",
  blue: "#6cbcb5",
  purple: "#c0a3bb",
  mono: "var(--font-inter), system-ui, sans-serif",
  display: "Georgia, 'Times New Roman', serif",
  shadowCard:
    "inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 0 0 1px rgba(148, 172, 224, 0.10), 0 16px 34px -16px rgba(0, 0, 0, 0.75)",
  shadowButton: "0 6px 18px -8px rgba(0, 0, 0, 0.6)",
  shadowButtonActive: "inset 0 2px 6px rgba(0, 0, 0, 0.45)",
  shadowInputInset:
    "inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 0 0 1px rgba(148, 172, 224, 0.10)",
  shadowPanelInset: "inset 0 0 0 1px rgba(148, 172, 224, 0.10)",
  radius: { sm: 14, md: 22, lg: 22, pill: 999 },
  shadowFloat:
    "inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 0 0 1px rgba(148, 172, 224, 0.12), 0 14px 30px -14px rgba(0, 0, 0, 0.75)",
  shadowFloatFocus: "0 0 0 1.5px #6cbcb5",
  shadowFloatError:
    "inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 0 0 1px rgba(255, 122, 112, 0.55), 0 12px 28px -12px rgba(255, 122, 112, 0.25)",
  isLight: false,
};
export const ThemeContext = createContext(THEME_DARK);

// ---------- Squircle geometry (fixed-radius, per-corner "G2 chamfer") ----------
// The old SQUIRCLE/SQUIRCLE_SOFT constants below fit a superellipse to the
// element's bounding-box *percentage*, which only reads as a true continuous
// (G2) corner on roughly square elements. On a wide/short surface -- e.g. a
// 340x220 card -- that percentage-based curve gets stretched so thin near
// each corner it collapses visually back into an ordinary circular (G1)
// radius. Apple's real continuous corners use a *fixed pixel radius* per
// corner, independent of the box's aspect ratio, so the curve looks the same
// whether the surface is a button or a wide card.
//
// squircleCornerPath builds an absolute `path(...)` string for a given
// measured width/height/radius: straight edges, with each corner traced by
// a superellipse arc of that fixed radius (exponent ~4, Apple's approximate
// curvature). Use via the `useSquircle` hook below, which measures the real
// element size with ResizeObserver and returns a ready `clip-path` value.
function squircleCornerPath(width, height, radius, n = 4, stepsPerCorner = 16) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r <= 0) {
    return `path("M0 0 H${width} V${height} H0 Z")`;
  }
  const corner = (cx, cy, startDeg, endDeg) => {
    const pts = [];
    for (let i = 0; i <= stepsPerCorner; i++) {
      const t = ((startDeg + (endDeg - startDeg) * (i / stepsPerCorner)) * Math.PI) / 180;
      const c = Math.cos(t), s = Math.sin(t);
      const x = cx + r * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const y = cy + r * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      pts.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
    }
    return pts;
  };
  const tl = corner(r, r, 180, 270);
  const tr = corner(width - r, r, 270, 360);
  const br = corner(width - r, height - r, 0, 90);
  const bl = corner(r, height - r, 90, 180);
  const all = [...tl, ...tr, ...br, ...bl];
  return `path("M${all[0]} ${all.slice(1).map((p) => `L${p}`).join(" ")} Z")`;
}
// Measures the element via ResizeObserver and returns a `clip-path` value
// using a fixed pixel corner radius -- pass this straight into a style prop:
//   const ref = useRef(null);
//   const clipPath = useSquircle(ref, 20);
//   <div ref={ref} style={{ clipPath }}>...</div>
// Returns undefined until the first measurement lands (SSR/first paint),
// so the element briefly renders with whatever borderRadius is set as a
// fallback -- always pair this with a matching borderRadius for that reason.
export function useSquircle(ref, radius = 20, n = 4) {
  const [path, setPath] = useState(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setPath(squircleCornerPath(width, height, radius, n));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, radius, n]);
  return path;
}

// ---------- Squircle geometry, legacy bbox-percentage version ("G2 chamfer") ----------
// Kept for small/near-square surfaces (badges, pickers) where bbox-percentage
// distortion is negligible. For cards, buttons, and anything wide/short,
// prefer useSquircle() above instead.
// Plain CSS border-radius is a circular arc (G1): curvature jumps
// discontinuously where the arc meets the straight edge, which reads as
// subtly mechanical up close. Apple's corners are a continuous-curvature
// superellipse -- the curve eases into the straight edge with no kink.
// This is a squircle clip-path (superellipse, exponent ~4) as an inline
// SVG path percentage string, usable directly as a CSS clip-path value.
// Reserved for larger surfaces (buttons, pickers, cards) -- at small
// sizes (badges, close buttons) a squircle reads as fussy, so those
// should keep ordinary border-radius.
function squirclePath(n = 4, steps = 64) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const x = 50 + 50 * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = 50 + 50 * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${pts.join(", ")})`;
}
export const SQUIRCLE = squirclePath(4, 64);
// Slightly gentler curvature for elongated pill-ish surfaces (the main
// CTA), where a tight superellipse would look pinched at the short ends.
export const SQUIRCLE_SOFT = squirclePath(5, 64);
// Caveat: clip-path polygon % coordinates scale to the element's own
// bounding box, not a fixed pixel radius -- so on a wide, short element
// (a full-width input row) this over-rounds the short edges. Use it on
// roughly square-to-pill surfaces (buttons, icon-sized pickers, cards
// with real height); leave wide single-line rows on ordinary
// border-radius (T.radius.md/lg), just pushed slightly larger than
// before for a softer, more continuous-reading corner at a glance.

export const T = THEME_DARK; // module-scope fallback for helpers evaluated outside components (docx export, confidence tiers)

export const CONF_STYLE = {
  5: { label: "CONFIRMED", color: T.green },
  4: { label: "GOOD ESTIMATE", color: T.blue },
  3: { label: "FAIR ESTIMATE", color: T.amber },
  2: { label: "ROUGH ESTIMATE", color: T.red },
};

// ---------- Aggregate confidence (UX-only summary of the 4 CONF_STYLE tiers) ----------
// Rolls derived.landCost/buildCost/occupancy/infra/far/floors confidences into
// a single glyph so the ranking table & card header don't require opening the
// card and reading every individual badge to sense-check a pick.
// ---------- Responsive breakpoint (item 19) ----------
// A single shared breakpoint the layout branches on: below it, inputs stack
// to one column and comparison views (radar/table/head-to-head) become an
// explicit secondary mode rather than sitting inline in the default scroll
// path. This is presentation-only, it doesn't touch what's computed.
export const MOBILE_BREAKPOINT = 640;
export function useIsMobile() {
  // Always start `false` so the very first client render matches what the
  // server rendered (server has no `window`, so it can only ever render the
  // desktop layout). We then measure the real viewport in an effect, which
  // only runs after hydration, this trades one unavoidable post-mount
  // layout flip on mobile devices for zero hydration mismatches.
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return isMobile;
}

// ---------- Input-mode primitives (mobile: swipe primary, tap secondary; ----------
// desktop: click primary, keyboard/Enter secondary). Every gesture/keyboard
// affordance in the module should be built on these two hooks so the
// swipe-vs-click split stays consistent instead of each component rolling
// its own touch math.

// useSwipe: raw single-axis swipe detector. Fires at most one of the four
// callbacks per gesture, whichever axis moved further past `threshold`
// (px). Attach the returned handlers to the element that should own the
// gesture -- e.g. a card's header row, not the whole page, so it doesn't
// fight the browser's native scroll.
export function useSwipe({ onSwipeUp, onSwipeDown, onSwipeLeft, onSwipeRight, threshold = 40 } = {}) {
  const startRef = useState(() => ({ x: 0, y: 0, active: false }))[0];
  return {
    onTouchStart: (e) => {
      const t = e.touches[0];
      startRef.x = t.clientX;
      startRef.y = t.clientY;
      startRef.active = true;
    },
    onTouchEnd: (e) => {
      if (!startRef.active) return;
      startRef.active = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - startRef.x;
      const dy = t.clientY - startRef.y;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      if (Math.max(absDx, absDy) < threshold) return; // tap, not a swipe -- let onClick handle it
      if (absDx > absDy) {
        if (dx < 0) onSwipeLeft?.();
        else onSwipeRight?.();
      } else {
        if (dy < 0) onSwipeUp?.();
        else onSwipeDown?.();
      }
    },
  };
}

// useSwipeableTabs: cycles an ordered list of tab values on left/right
// swipe (mobile) while leaving the same value settable by direct tap/click
// (desktop) via the returned `set`. One hook covers both input modes for
// any tab strip (compare view, scenario picker, etc.).
export function useSwipeableTabs(values, current, onChange) {
  const idx = Math.max(0, values.indexOf(current));
  const goTo = (i) => onChange(values[Math.max(0, Math.min(values.length - 1, i))]);
  const swipeHandlers = useSwipe({
    onSwipeLeft: () => goTo(idx + 1),
    onSwipeRight: () => goTo(idx - 1),
  });
  return { swipeHandlers, set: onChange };
}

// onEnterKey: desktop secondary-input helper. Wire to onKeyDown on a text
// field so Enter triggers the same action the primary click button does;
// no-op for every other key, and never attached on mobile (Enter isn't a
// meaningful input there -- tap the button instead).
export function onEnterKey(action) {
  return (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      action();
    }
  };
}

export function aggregateConfidence(derived, T = THEME_DARK) {
  const tiers = [
    derived.landCost,
    derived.buildCost,
    derived.occupancy,
    derived.infra,
    derived.far,
    derived.floors,
  ].map((x) => x.confidence);
  const min = Math.min(...tiers);
  const hasRough = tiers.includes(2);
  if (min >= 5)
    return {
      color: T.green,
      tone: "solid",
      note: "All figures behind this pick are confirmed.",
    };
  if (hasRough)
    return {
      color: T.red,
      tone: "solid",
      note: `${tiers.filter((t) => t === 2).length} of ${tiers.length} figures behind this pick is a rough estimate, expand for details.`,
    };
  return {
    color: T.blue,
    tone: "solid",
    note: "Mix of confirmed and estimated figures behind this pick, expand for details.",
  };
}

export function ConfidenceDot({ derived, size = 8 }) {
  const T = useContext(ThemeContext);
  const c = aggregateConfidence(derived, T);
  return (
    <span
      title={c.note}
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        background: c.color,
        flexShrink: 0,
      }}
    />
  );
}

// ---------- Land unit conversion ----------
// "plot" and "acre" are conventions, not statutory units, they vary by state.
// DEFAULT_PLOT_SQM is the generic Nigerian convention (1 plot = 648 m²) used
// as a fallback. PLOT_SQM_BY_CITY overrides it where the local convention is
// known to differ; extend this map as verified per-city data comes in.
export const DEFAULT_PLOT_SQM = 648;
export const PLOT_SQM_BY_CITY = {
  // "Lagos": 648,
  // "Abuja": 648,
};

export function getPlotSqm(city) {
  return PLOT_SQM_BY_CITY[city] ?? DEFAULT_PLOT_SQM;
}

export function getLandUnits(city) {
  const plotSqm = getPlotSqm(city);
  return {
    sqm: { label: "m²", toSqm: 1 },
    ha: { label: "ha", toSqm: 10000 },
    plot: { label: `plot (${plotSqm.toLocaleString()} m²)`, toSqm: plotSqm },
    acre: {
      label: `acre (6 × ${plotSqm.toLocaleString()} m²)`,
      toSqm: plotSqm * 6,
    },
  };
}

// Item 13, format a m² value in whichever land unit is currently selected,
// so every echoed land-size figure on the page stays in sync with the unit switcher.
export function formatLandSize(sqm, unit, city) {
  const units = getLandUnits(city);
  const u = units[unit] || units.sqm;
  const v = sqm / u.toSqm;
  const rounded =
    v >= 100
      ? Math.round(v).toLocaleString()
      : (Math.round(v * 100) / 100).toLocaleString();
  return `${rounded} ${u.label}`;
}

// ---------- Currency conversion ----------
// Rates come from src/lib/currency.ts, the one place in the
// project that fetches and holds the NGN exchange table (see that file:
// it's now populated from a live FX API and refreshed daily, replacing the
// old manually-updated static table). HOMES used to keep its own separate
// hardcoded copy here (USD 1500 / EUR 1750 / GBP 2000), which had already
// drifted from the simulator's numbers (USD 1550 / EUR 1680 / GBP 1960),
// two sources of truth silently disagreeing. Reading from the shared table
// means HOMES and the simulator always quote the same rate, and there's one
// place the live fetch needs to land instead of several.
//
// IMPORTANT: `toNgn` below is a getter, not a plain number. currency.ts's
// live rates arrive asynchronously (after a Supabase round-trip) and
// mutate RATES_FROM_NGN *in place* once they land -- if these were plain
// values computed once at module-evaluation time (`1 / RATES_FROM_NGN.USD`
// as a static property), they'd permanently freeze whatever rate happened
// to be in RATES_FROM_NGN at the instant this module was first imported
// (almost always the hardcoded fallback, since that import happens
// synchronously and the live fetch hasn't resolved yet) and never update
// even after a successful refresh. Getters make every `CURRENCIES[code]
// .toNgn` read go back to RATES_FROM_NGN live, at zero cost to the ~8
// existing call sites across HOMES, none of which need to change since
// property access (`.toNgn`) and getter access look identical to callers.
export const CURRENCIES = {
  NGN: { label: "NGN", symbol: "₦", get toNgn() { return 1; } },
  USD: { label: "USD", symbol: "$", get toNgn() { return 1 / RATES_FROM_NGN.USD; } },
  EUR: { label: "EUR", symbol: "€", get toNgn() { return 1 / RATES_FROM_NGN.EUR; } },
  GBP: { label: "GBP", symbol: "£", get toNgn() { return 1 / RATES_FROM_NGN.GBP; } },
};

// ---------- Soft capital ceiling ----------
// HOMES is a quick screener for a single build/plot, not a portfolio-scale
// underwriting tool. Above this ceiling the input stops being a realistic
// "one project" budget and the right tool is WaVES's Viability Engine, which
// is built for that scale. The ceiling is expressed in USD terms ($3,000,000)
// and converted through the same shared rate table CURRENCIES already reads
// from, so it means the same real amount no matter which currency the user
// typed in. When it's crossed, the engine deliberately never runs the
// Monte Carlo / scoring pipeline below -- there's nothing to compute, only
// a redirect.
//
// Same live-rate concern as CURRENCIES above applies here: this has to be
// computed fresh on every read, not once at import time, or it freezes on
// the fallback rate forever. A plain exported `const` can't do that (ESM
// bindings aren't re-evaluated on each import), so this is a function --
// its one call site (HomesEngine.tsx) calls it instead of reading a value.
// Default ceiling: $3,000,000, matching HOMES. Budgets at or above it get the WaVES redirect instead of a report.
// NEXT_PUBLIC_MAX_CAPITAL_USD overrides it: a positive number sets a different ceiling; 0, "none", "off" or
// "unlimited" removes it. Unset or empty keeps the $3M default.
const DEFAULT_CEILING_USD = 3_000_000;
function resolveCeilingUsd(): number {
  const raw = (process.env.NEXT_PUBLIC_MAX_CAPITAL_USD ?? "").trim().toLowerCase();
  if (raw === "") return DEFAULT_CEILING_USD;
  if (["0", "none", "off", "unlimited"].includes(raw)) return Infinity;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_CEILING_USD;
}
export const SOFT_CAPITAL_CEILING_USD: number = resolveCeilingUsd();
/** Where the over-ceiling screen sends people. Override with NEXT_PUBLIC_WAVES_URL. */
export const WAVES_VIABILITY_URL: string =
  process.env.NEXT_PUBLIC_WAVES_URL || "https://app.beavle.com/viability";
export function getSoftCapitalCeilingNgn(): number {
  return SOFT_CAPITAL_CEILING_USD / RATES_FROM_NGN.USD;
}
/** Top of the budget gauge in the inputs panel. Finite on purpose: the gauge is a log scale, so it uses $3M when there is no cap. */
export const GAUGE_REFERENCE_USD = 3_000_000;
export function getGaugeCeilingNgn(): number {
  return Math.min(SOFT_CAPITAL_CEILING_USD, GAUGE_REFERENCE_USD) / RATES_FROM_NGN.USD;
}

// Free-tier capital paywall removed (2026-09-15): HOMES results are no
// longer gated by capital size -- see exportGate.ts for the only gate
// left (export count, not viewing). The $3M SOFT_CAPITAL_CEILING_USD
// compute guard above is UNCHANGED, it's a cost guard, not a
// monetization gate.
