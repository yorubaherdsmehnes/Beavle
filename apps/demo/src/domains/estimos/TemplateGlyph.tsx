// Simple line drawings for the ten EstimOS templates. They are used big in the picker preview and small on the option tiles,
// so they are drawn on one 64x48 grid with a shared ground line and take their colour from the surrounding text colour.

const GROUND = <path d="M3 44.5h58" />;

function shapes(id: string) {
  switch (id) {
    case "T03": // 3-bed bungalow: hip roof, door, two windows
      return (
        <>
          <path d="M9 25h46v19H9z" />
          <path d="M5 26 17 12h30l12 14" />
          <path d="M28 44V33h8v11" />
          <path d="M13 30h8v6h-8zM43 30h8v6h-8z" />
        </>
      );
    case "T02": // 2-bed bungalow with a BQ block at the side
      return (
        <>
          <path d="M8 26h32v18H8z" />
          <path d="M5 27 15 14h18l10 13" />
          <path d="M40 34h16v10H40z" />
          <path d="M23 44V34h7v10" />
          <path d="M12 31h7v5h-7z" />
        </>
      );
    case "T01": // 1-bed mini flat: small box, flat roof
      return (
        <>
          <path d="M14 22h36v22H14z" />
          <path d="M11 22h42" />
          <path d="M20 44V32h8v12" />
          <path d="M35 29h9v7h-9z" />
        </>
      );
    case "T04": // 4-bed duplex: two floors under a hip roof
      return (
        <>
          <path d="M12 17h40v27H12z" />
          <path d="M8 18 18 6h28l10 12" />
          <path d="M12 31h40" />
          <path d="M16 22h8v5h-8zM40 22h8v5h-8z" />
          <path d="M16 35h8v5h-8zM40 35h8v5h-8z" />
          <path d="M28 44v-9h8v9" />
        </>
      );
    case "T06": // 5-bed duplex: two floors plus a BQ wing
      return (
        <>
          <path d="M7 17h34v27H7z" />
          <path d="M4 18 13 6h19l9 12" />
          <path d="M7 31h34" />
          <path d="M11 22h7v5h-7zM30 22h7v5h-7z" />
          <path d="M11 35h7v5h-7z" />
          <path d="M41 33h17v11H41z" />
          <path d="M24 44v-9h7v9" />
        </>
      );
    case "T07": // apartment block: tall, grid of windows
      return (
        <>
          <path d="M14 12h36v32H14z" />
          <path d="M10 13 20 5h24l10 8" />
          <path d="M14 28h36" />
          <path d="M19 17h6v6h-6zM29 17h6v6h-6zM39 17h6v6h-6z" />
          <path d="M19 32h6v6h-6zM39 32h6v6h-6z" />
          <path d="M29 44V34h6v10" />
        </>
      );
    case "T05": // terrace: three joined units
      return (
        <>
          <path d="M5 26h54v18H5z" />
          <path d="M3 27 32 11l29 16" />
          <path d="M23 26v18M41 26v18" />
          <path d="M10 44v-8h6v8M28 44v-8h6v8M46 44v-8h6v8" />
          <path d="M10 30h6M28 30h6M46 30h6" />
        </>
      );
    case "T08": // commercial unit: flat roof, shop front
      return (
        <>
          <path d="M8 18h48v26H8z" />
          <path d="M5 18h54" />
          <path d="M14 30h36v14H14z" />
          <path d="M32 30v14" />
          <path d="M12 24h40" />
        </>
      );
    case "T09": // warehouse: wide shed, roller door
      return (
        <>
          <path d="M5 44V25L32 12l27 13v19" />
          <path d="M21 44V29h22v15" />
          <path d="M21 34h22M21 39h22" />
        </>
      );
    case "T10": // fence and gate: pillars, wall, gate
      return (
        <>
          <path d="M5 17h6v27H5zM29 17h6v27h-6zM53 17h6v27h-6z" />
          <path d="M11 32h18M11 38h18" />
          <path d="M39 22v22M44 22v22M49 22v22M35 24h18M35 38h18" />
        </>
      );
    default:
      return <path d="M10 44V22l22-12 22 12v22z" />;
  }
}

export function TemplateGlyph({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {GROUND}
      {shapes(id)}
    </svg>
  );
}

// Isometric Blender renders for every template (sources in scripts/blender). The line drawings remain as the fallback for any id without one.
// `-sm` files are 240px thumbnails for the option tiles; the full-size file feeds the preview.
const RENDERS: Record<string, { file: string; w: number; h: number }> = {
  T01: { file: "house-1", w: 562, h: 362 }, // 1-bed
  T02: { file: "house-2", w: 632, h: 408 }, // 2-bed
  T03: { file: "house-3", w: 775, h: 480 }, // 3-bed
  T04: { file: "duplex-4A", w: 856, h: 613 }, // 4-bed
  T06: { file: "duplex-5A", w: 856, h: 613 }, // 5-bed
  T07: { file: "apartment", w: 1041, h: 680 }, // upper-floor apartment block
  T05: { file: "terrace", w: 993, h: 691 }, // three-unit terrace
  T08: { file: "commercial", w: 762, h: 491 }, // curtain-wall commercial unit
  T09: { file: "warehouse", w: 1209, h: 776 }, // steel-frame warehouse
  T10: { file: "fence", w: 781, h: 339 }, // 30 m fence and gate
};

/** The picture for a template: its render when it has one, otherwise the line drawing. */
export function TemplateArt({ id, variant }: { id: string; variant: "preview" | "tile" }) {
  const r = RENDERS[id];
  if (!r) return <TemplateGlyph id={id} />;
  const big = variant === "preview";
  return (
    <img
      src={`/estimos/${r.file}${big ? "" : "-sm"}.webp`}
      width={r.w}
      height={r.h}
      // Bungalows are drawn to one scale (as in the iDRAW house picker), so a bigger house reads bigger.
      style={big ? { width: Math.round(r.w * 0.258) } : undefined}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
    />
  );
}
