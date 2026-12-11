const W = 320, H = 200;

export const SHAPE_KEYS = ["R", "L", "T", "U"] as const;

export function ShapeArt({ k, size = "hero" }: { k: string; size?: "hero" | "thumb" }) {
  const key = (SHAPE_KEYS as readonly string[]).includes(k) ? k : "R";
  return (
    <img
      className={`mf-iso-img mf-shape-art ${size === "hero" ? "is-hero" : "is-thumb"}`}
      src={`/mobile/shapes/shape-${key}.webp`}
      width={W}
      height={H}
      alt=""
      aria-hidden
      decoding="async"
      draggable={false}
    />
  );
}
