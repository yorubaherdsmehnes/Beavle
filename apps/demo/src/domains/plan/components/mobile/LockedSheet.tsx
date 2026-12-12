import { useId } from "react";
import { Lock } from "lucide-react";

/* A teaser only. The artwork is random line-work from a seed, not a drawing of any plan, so removing the blur reveals nothing. */
function art(seed: number) {
  let s = seed * 7919 + 11;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const tone = () => ["#f6efe0", "#f6efe0", "#e0805f", "#63c1b5"][Math.floor(r() * 4)];
  const out: string[] = [];
  const x = 250 + r() * 160, y = 180 + r() * 90, w = 850 + r() * 200, h = 600 + r() * 90;
  out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#f6efe0" stroke-width="30"/>`);
  for (let i = 0; i < 4; i++) {
    const cx = x + r() * w * 0.75, cy = y + r() * h * 0.7;
    out.push(`<rect x="${cx}" y="${cy}" width="${160 + r() * 300}" height="${130 + r() * 230}" fill="${tone()}" fill-opacity=".3" stroke="${tone()}" stroke-width="18"/>`);
  }
  for (let i = 0; i < 16; i++) out.push(`<path d="M${150 + r() * 1200} ${120 + r() * 800}${r() > 0.5 ? "h" : "v"}${90 + r() * 260}" stroke="${tone()}" stroke-width="12"/>`);
  for (let i = 0; i < 6; i++) out.push(`<circle cx="${200 + r() * 1280}" cy="${150 + r() * 750}" r="${28 + r() * 40}" fill="none" stroke="${tone()}" stroke-width="12"/>`);
  return out.join("");
}

export default function LockedSheet({ n, total }: { n: number; total: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className="ms-sheet ms-lock" role="img" aria-label={`Sheet ${n} of ${total}, part of the full drawing set`}>
      <svg viewBox="0 0 1680 1188" aria-hidden>
        <defs>
          <filter id={`b${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="24" /></filter>
          <pattern id={`g${id}`} width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M60 0H0V60" fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="3" />
          </pattern>
        </defs>
        <rect width="1680" height="1188" fill="#16303f" />
        <rect width="1680" height="1188" fill={`url(#g${id})`} />
        <g filter={`url(#b${id})`} dangerouslySetInnerHTML={{ __html: art(n) }} />
        {/* The frame stays sharp, so it reads as a real sheet that is just out of reach. */}
        <g fill="none" stroke="#f6efe0" strokeOpacity=".55" strokeWidth="4">
          <rect x="48" y="48" width="1584" height="1092" />
          <path d="M48 996H1632M1220 996V1140" />
        </g>
        <g fill="#f6efe0" fillOpacity=".3">
          <rect x="90" y="1034" width="520" height="24" rx="12" />
          <rect x="90" y="1082" width="330" height="18" rx="9" />
        </g>
      </svg>
      <div className="ms-lock-ov">
        <span><Lock strokeWidth={2.2} aria-hidden /></span>
        <b>Sheet {n}</b>
        <small>In the full drawing set</small>
      </div>
      <em aria-hidden>{n} / {total}</em>
    </div>
  );
}
