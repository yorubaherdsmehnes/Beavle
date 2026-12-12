import type { Beds } from "./HouseSteps";

const PX: Record<Beds | "duplex", [number, number]> = { 1: [562, 362], 2: [632, 408], 3: [775, 480], duplex: [359, 242] };
const REF_W = PX[3][0];

export default function HouseArt({ beds }: { beds: Beds | "duplex" }) {
  const [w, h] = PX[beds];
  return (
    <img
      className="mf-house-art"
      src={`/mobile/houses/house-${beds}.webp`}
      width={w / 2}
      height={h / 2}
      alt=""
      aria-hidden
      decoding="async"
      style={{ width: beds === "duplex" ? "78%" : `${(w / REF_W) * 100}%` }}
    />
  );
}
