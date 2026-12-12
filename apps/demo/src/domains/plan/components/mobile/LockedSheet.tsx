import { useId } from "react";
import { Lock } from "lucide-react";

/* A teaser only. The artwork is random line-work from a seed, not a drawing of any plan, so removing the blur reveals nothing. */
function art(seed: number) {
  let s = seed * 7919;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const colour = ["#b0533a", "#2f7f7a", "#d9cdb4"];
  const out: string[] = [];
  for (let i = 0; i < 3; i++) out.push(`<rect x="${120 + r() * 900}" y="${100 + r() * 550}" width="${220 + r() * 420}" height="${160 + r() * 300}" fill="${colour[Math.floor(r() * 3)]}" opacity=".55"/>`);
  for (let i = 0; i < 5; i++) out.push(`<rect x="${120 + r() * 900}" y="${100 + r() * 550}" width="${200 + r() * 450}" height="${150 + r() * 300}" fill="none" stroke="#2b2b2e" stroke-width="${10 + r() * 12}"/>`);
  for (let i = 0; i < 24; i++) out.push(`<path d="M${100 + r() * 1300} ${100 + r() * 800}${r() > 0.5 ? "h" : "v"}${60 + r() * 240}" stroke="#2b2b2e" stroke-width="5"/>`);
  for (let i = 0; i < 4; i++) out.push(`<rect x="120" y="${990 + i * 34}" width="${260 + r() * 700}" height="14" fill="#2b2b2e"/>`);
  return out.join("");
}

export default function LockedSheet({ n }: { n: number }) {
  const id = `lk${useId().replace(/:/g, "")}`;
  return (
    <div className="ms-sheet ms-lock" style={{ aspectRatio: "1680 / 1188" }} role="img" aria-label={`Sheet ${n}, part of the full drawing set`}>
      <svg viewBox="0 0 1680 1188" aria-hidden>
        <filter id={id}><feGaussianBlur stdDeviation="30" /></filter>
        <g filter={`url(#${id})`} dangerouslySetInnerHTML={{ __html: art(n) }} />
      </svg>
      <div className="ms-lock-ov">
        <span><Lock size={20} aria-hidden /></span>
        <b>Sheet {n}</b>
        <small>In the full drawing set</small>
      </div>
    </div>
  );
}
