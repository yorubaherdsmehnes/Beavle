"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { EstimateData } from "@/domains/estimos/estimateData";
import { buildEstimatePdf } from "@/domains/estimos/estimatePdf";

function formatNaira(amount: number): string {
  return "\u20A6" + Number(amount).toLocaleString("en-US");
}

function formatPdfAmount(currency: string, amount: number): string {
  return `${currency} ${Number(amount).toLocaleString("en-US")}`;
}

const STEPS = ["Template", "Quantities", "Estimates"];

// From BEGiN's 2-bed bungalow template (T03).
const HOUSE_FACTS = [
  ["Bathrooms", "1"],
  ["Kitchens", "1"],
  ["Doors", "5"],
  ["Windows", "10 sqm"],
];

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="est-row">
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function EstimateView({ data, fullAppUrl }: { data: EstimateData; fullAppUrl: string }) {
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [step, setStep] = useState(0);

  function goTo(next: number) {
    setStatusMessage("");
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function handleDownloadPdf() {
    if (busy) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const doc = await buildEstimatePdf(data, HOUSE_FACTS as [string, string][]);
      doc.save("EstimOS-2-bedroom-Abuja.pdf");
      setStatusMessage("Your summary has been downloaded.");
    } catch (error) {
      console.error("PDF download failed", error);
      setStatusMessage("The PDF could not be created. Please try again in Chrome, Edge or Safari.");
    } finally {
      setBusy(false);
    }
  }

  function closeModal() {
    setModal(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!modal) return;
    const dlg = dialogRef.current;
    dlg?.querySelector<HTMLElement>("a,button")?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
      if (e.key !== "Tab" || !dlg) return;
      const f = dlg.querySelectorAll<HTMLElement>("a[href],button:not([disabled])");
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal]);

  return (
    <div className="est">
      <header className="est-head">
        <p className="est-logo">Estim<span>OS</span></p>
        <Link className="est-all" href="/">&larr; All demos</Link>
        <nav aria-label="Steps" className="est-steps">
          {STEPS.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => goTo(i)}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              className={`${i <= step ? "reached" : ""} ${i === step ? "current" : ""}`}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>

      <main className="est-main">
        {step === 0 && (
          <section className="est-card">
            <h1>Building template</h1>
            <button type="button" onClick={() => goTo(1)} className="est-tpl">
              <span className="t">{data.house}</span>
              <span>{data.size}</span>
              <span>Sandcrete block, strip foundation</span>
            </button>
            <div className="est-actions end">
              <button type="button" onClick={() => goTo(1)} className="est-btn primary">Review Quantities</button>
            </div>
          </section>
        )}

        {step === 1 && (
          <>
            <section className="est-card">
              <h1>Quantities</h1>
              <dl className="est-list">
                <Row name="State" value={data.location} />
                <Row name="Finish tier" value={data.finish} />
                <Row name="Size" value={data.size} />
                {HOUSE_FACTS.map(([name, value]) => (
                  <Row key={name} name={name} value={value} />
                ))}
              </dl>
              <div className="est-actions end">
                <button type="button" onClick={() => goTo(2)} className="est-btn primary">Generate Estimate</button>
              </div>
            </section>
            <button type="button" onClick={() => goTo(0)} className="est-back">Back to template</button>
          </>
        )}

        {step === 2 && (
          <>
            <section className="est-card">
              <h1>Your estimate</h1>
              <p className="est-sub">{data.house} &middot; {data.location} &middot; {data.finish}</p>
              <div className="est-total">
                <p>Estimated cost to build</p>
                <p className="n">{formatNaira(data.total)}</p>
              </div>
              <dl className="est-list">
                <Row name="Materials" value={formatNaira(data.materials)} />
                <Row name="Labour" value={formatNaira(data.labour)} />
              </dl>
              <p className="est-fine">
                Rates as of {data.ratesDate}. Early estimate, not a quotation. Excludes land, approvals and professional fees.
              </p>
              <div className="est-actions">
                <button type="button" onClick={handleDownloadPdf} disabled={busy} className="est-btn primary">{busy ? "Preparing PDF…" : "Download summary"}</button>
                <button ref={triggerRef} type="button" onClick={() => setModal(true)} className="est-btn secondary" aria-haspopup="dialog">Get the full estimate</button>
              </div>
              <p className="est-status" role="status">{statusMessage}</p>
            </section>
            <button type="button" onClick={() => goTo(1)} className="est-back">Back to quantities</button>
          </>
        )}
      </main>

      {modal && (
        <div className="est-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
          <div className="est-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="est-dlg-title">
            <p className="est-dlg-kicker">FULL VERSION</p>
            <h2 id="est-dlg-title">Get the full estimate in EstimOS</h2>
            <p className="est-dlg-lede">This demo shows one template. The full EstimOS builds a bill of quantities for your own plan.</p>
            <ul>
              <li>Element-by-element BOQ, not just a total</li>
              <li>Material rates from BMED benchmarks, updated regularly</li>
              <li>Your own sizes, finishes and locations</li>
            </ul>
            <a className="est-btn primary" href={fullAppUrl} target="_blank" rel="noopener noreferrer">Try the full EstimOS</a>
            <button type="button" className="est-btn ghost" onClick={closeModal}>Maybe later</button>
          </div>
        </div>
      )}
    </div>
  );
}
