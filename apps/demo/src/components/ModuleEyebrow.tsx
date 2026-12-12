import Link from "next/link";

// The row above every module's title: an outlined back control on the left, "Step 2 of 6" on the right
// with only the current number picked out. Same markup on iDRAW, EstimOS and LOC8d (LOC8d has no steps).
// `step` is the existing string, e.g. "Step 2 of 6".
export function ModuleEyebrow({ step }: { step?: string }) {
  const m = step?.match(/^Step\s+(\d+)\s+of\s+(\d+)$/i);
  return (
    <div className="mod-eyebrow">
      <Link href="/" className="mod-back">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
        All demos
      </Link>
      {step && (
        <p className="mod-step" aria-label={step}>
          {m ? (<>Step <b>{m[1]}</b> of {m[2]}</>) : step}
        </p>
      )}
    </div>
  );
}
