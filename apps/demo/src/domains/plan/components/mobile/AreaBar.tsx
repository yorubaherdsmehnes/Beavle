"use client";

export type Unit = "m" | "ft";
export type AreaInfo = { a: number; w: number; d: number; u: Unit; s?: string };

const FT = 3.28084, FT2 = 10.7639;

export const lenText = (m: number, u: Unit = "m", dp = 2) => `${(u === "ft" ? m * FT : m).toFixed(dp)} ${u}`;
const nf = (n: number, dp = 1) => n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });

export default function AreaBar({ info }: { info: AreaInfo | null }) {
  const u: Unit = info?.u ?? "m";
  const big = info ? (u === "ft" ? Math.round(info.a * FT2).toLocaleString("en-US") : nf(info.a)) : "—";
  return (
    <div className="mf-area" role="status" aria-live="polite">
      <div className="mf-area-val" aria-label="Built area">
        <span className="mf-area-num"><b className={info ? "" : "dim"}>{big}</b><span>{u}²</span></span>
      </div>
    </div>
  );
}
