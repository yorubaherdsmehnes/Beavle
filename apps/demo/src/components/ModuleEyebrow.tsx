import type { ReactNode } from "react";

// The row above every module's title. For stepped modules (iDRAW, EstimOS) it is the step navigation:
// Back on the left, "Step 2 of 6" in the middle (only the current number picked out), Next on the right.
// There is deliberately no "All demos" link here: the site nav already has it, and next to Back it read as
// a second back button. LOC8d has no steps and passes nothing, so it renders nothing.
// `step` is the existing string, e.g. "Step 2 of 6".
export interface EyebrowAction {
  label: string;
  onClick: () => void;
  /** Replaces the default arrow, e.g. an eye for "Preview". */
  icon?: ReactNode;
  ariaLabel?: string;
}

const arrow = (d: string) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function ModuleEyebrow({ step, back, next }: { step?: string; back?: EyebrowAction; next?: EyebrowAction }) {
  if (!step && !back && !next) return null;
  const m = step?.match(/^Step\s+(\d+)\s+of\s+(\d+)$/i);
  return (
    <div className="mod-eyebrow">
      <div className="mod-slot start">
        {back && (
          <button type="button" className="mod-nav mod-nav-back" onClick={back.onClick} aria-label={back.ariaLabel ?? back.label}>
            {back.icon ?? arrow("M19 12H5M11 6l-6 6 6 6")}
            <span className="mod-nav-label">{back.label}</span>
          </button>
        )}
      </div>
      {step ? (
        <p className="mod-step" aria-label={step}>
          {m ? (<><span className="mod-step-word">Step </span><b>{m[1]}</b> of {m[2]}</>) : step}
        </p>
      ) : <span />}
      <div className="mod-slot end">
        {next && (
          <button type="button" className="mod-nav mod-nav-next" onClick={next.onClick} aria-label={next.ariaLabel ?? next.label}>
            <span className="mod-nav-label">{next.label}</span>
            {next.icon ?? arrow("M5 12h14M13 6l6 6-6 6")}
          </button>
        )}
      </div>
    </div>
  );
}
