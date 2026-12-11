"use client";

import { useCallback, useState } from "react";
import { CONTACT_EMAIL } from "@/config/site";
import { useDialog } from "@/hooks/useDialog";
import { CareersForm } from "./forms";

// The careers call-to-action card. The button opens a modal with the form; the email address stays under it as a fallback.
export function CareersCard() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <div className="intent-card cta-card">
        <div>
          <div className="intent-tag">OPEN APPLICATIONS</div>
          <div className="intent-title">Introduce yourself</div>
          <p className="intent-desc">No roles are listed yet. Tell us what you would like to work on and send your details.</p>
        </div>
        <button type="button" className="cta-card-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          Send your details
        </button>
        <p className="cta-card-alt">
          Prefer email? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      </div>
      {open && <CareersModal onClose={close} />}
    </>
  );
}

function CareersModal({ onClose }: { onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="modal-backdrop cta-backdrop open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="careers-title" className="modal-card cta-modal">
        <div className="cta-modal-head">
          <h2 id="careers-title" className="cta-modal-title">Introduce yourself</h2>
          <button type="button" className="cta-modal-close" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <CareersForm />
      </div>
    </div>
  );
}
