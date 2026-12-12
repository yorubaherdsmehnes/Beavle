"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RATES_DATE, type EstimateData } from "@/domains/estimos/estimateData";
import { buildEstimatePdf } from "@/domains/estimos/estimatePdf";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import {
  PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE,
  TIERS,
  scaleTemplateGeometry,
  type BuildingTemplate,
  type StateName,
  type Tier,
} from "@/domains/estimos/engine/boqEngine";
import { estimateProjectCost } from "@/domains/estimos/engine/estimateCost";
import { DEFAULT_TEMPLATE_ID, PICKER_TEMPLATES, isTemplateOpen, templateFacts } from "@/domains/estimos/templates";
import { BufferSlider, FieldLabel, Segmented, SizeControl } from "@/domains/estimos/EstimateControls";

function formatNaira(amount: number): string {
  return "₦" + Math.round(amount).toLocaleString("en-US");
}

const STEPS = ["Template", "Quantities", "Estimates"];
const STATES: StateName[] = ["Abuja", "Lagos"];
const bufferFor = (id: string) => PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE[id] ?? 5;

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="est-row">
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function EstimateView({ fullAppUrl }: { fullAppUrl: string }) {
  const [busy, setBusy] = useState(false);
  // null = closed. "full" = the generic upsell; a template = the lock on that template.
  const [modal, setModal] = useState<null | { kind: "full" } | { kind: "template"; template: BuildingTemplate }>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [step, setStep] = useState(0);

  const [templateId, setTemplateId] = useState(DEFAULT_TEMPLATE_ID);
  const [state, setState] = useState<StateName>("Abuja");
  const [tier, setTier] = useState<Tier>("Affordable");
  const [buffer, setBuffer] = useState<number>(() => bufferFor(DEFAULT_TEMPLATE_ID));
  // Per-template footprint, so resizing one template never leaks into another.
  const [sqmOverrides, setSqmOverrides] = useState<Record<string, number>>({});

  const baseTemplate = PICKER_TEMPLATES.find((t) => t.id === templateId) ?? PICKER_TEMPLATES[0];
  const sqmOverride = sqmOverrides[templateId];
  const template = useMemo(
    () => (sqmOverride != null ? scaleTemplateGeometry(baseTemplate, sqmOverride) : baseTemplate),
    [baseTemplate, sqmOverride],
  );
  const facts = useMemo(() => templateFacts(template), [template]);
  const cost = useMemo(
    () => estimateProjectCost(template, { state, tier, procurementBufferPct: buffer }),
    [template, state, tier, buffer],
  );
  const data: EstimateData = {
    brand: "EstimOS",
    house: template.name,
    size: template.size,
    location: state,
    finish: tier,
    currency: "NGN",
    total: cost.total,
    materials: cost.materials,
    labour: cost.labour,
    ratesDate: RATES_DATE,
  };

  function goTo(next: number) {
    setStatusMessage("");
    setStep(next);
    window.scrollTo(0, 0);
  }

  function pickTemplate(t: BuildingTemplate, el: HTMLElement) {
    if (!isTemplateOpen(t.id)) {
      openModal({ kind: "template", template: t }, el);
      return;
    }
    setTemplateId(t.id);
    setBuffer(bufferFor(t.id));
    goTo(1);
  }

  async function handleDownloadPdf() {
    if (busy) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const doc = await buildEstimatePdf(data, facts);
      const slug = template.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      doc.save(`EstimOS-${slug}-${state}.pdf`);
      setStatusMessage("Your summary has been downloaded.");
    } catch (error) {
      console.error("PDF download failed", error);
      setStatusMessage("The PDF could not be created. Please try again in Chrome, Edge or Safari.");
    } finally {
      setBusy(false);
    }
  }

  function openModal(next: NonNullable<typeof modal>, el?: HTMLElement | null) {
    triggerRef.current = el ?? (document.activeElement as HTMLElement | null);
    setModal(next);
  }

  function closeModal() {
    setModal(null);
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
        <ModuleEyebrow step={`Step ${step + 1} of ${STEPS.length}`} />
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
            <p className="est-sub">Each template is a fixed room layout and roof design. Pick one, then scale its footprint on the next step.</p>
            <div className="est-tpl-grid">
              {PICKER_TEMPLATES.map((t) => {
                const selected = t.id === templateId;
                const locked = !isTemplateOpen(t.id);
                // Cards no longer show the size; only the bracketed detail ("4 units, ground+1") is kept as a line under the description.
                const [, , sizeNote] = (selected ? template.size : t.size).match(/^([^(]*?)\s*(?:\((.*)\))?$/) ?? [];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={(e) => pickTemplate(t, e.currentTarget)}
                    className={`est-tpl${selected ? " selected" : ""}${locked ? " locked" : ""}`}
                    aria-pressed={locked ? undefined : selected}
                    aria-haspopup={locked ? "dialog" : undefined}
                  >
                    <span className="t">{t.name}</span>
                    <span className="s">{t.structure}</span>
                    {sizeNote && <span className="n">{sizeNote}</span>}
                  </button>
                );
              })}
            </div>
            <div className="est-actions end">
              <button type="button" onClick={() => goTo(1)} className="est-btn primary">Review Quantities</button>
            </div>
          </section>
        )}

        {step === 1 && (
          <>
            <section className="est-card">
              <h1>Quantities</h1>
              <p className="est-sub">{template.name}</p>

              {baseTemplate.geometry && (
                <div className="est-field divided">
                  <SizeControl
                    baseSqm={baseTemplate.geometry.footprintSqm}
                    value={sqmOverride ?? baseTemplate.geometry.footprintSqm}
                    onChange={(n) => setSqmOverrides((prev) => ({ ...prev, [templateId]: n }))}
                    onReset={() => setSqmOverrides((prev) => { const next = { ...prev }; delete next[templateId]; return next; })}
                  />
                </div>
              )}

              <div className="est-fields">
                <Segmented
                  label="State"
                  info="Materials and labour rates are priced separately for Abuja and Lagos. Switching state re-prices the whole takeoff. Template and finish tier stay the same."
                  options={STATES}
                  value={state}
                  onChange={(v) => setState(v as StateName)}
                />
                <Segmented
                  label="Finish tier"
                  info="Tier affects tiles, paint, doors, windows, roofing, and sanitary and electrical fixtures. The structural work (foundation, blockwork, concrete, roof frame) stays the same across tiers."
                  options={TIERS}
                  value={tier}
                  onChange={(v) => setTier(v as Tier)}
                  note="Changes finish quality, not structure."
                />
              </div>

              <dl className="est-list">
                {facts.map(([name, value]) => (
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

              <div className="est-field">
                <FieldLabel info="The template, state and finish tier this cost is based on. Go back to Quantities to change any of them.">Template</FieldLabel>
                <p className="est-tpl-line">{template.name} &middot; {state} &middot; {tier}</p>
                <BufferSlider value={buffer} onChange={setBuffer} />
              </div>

              <div className="est-total">
                <p>Estimated cost to build</p>
                <p className="n">{formatNaira(cost.total)}</p>
              </div>
              <dl className="est-list">
                <Row name="Materials" value={formatNaira(cost.materials)} />
                <Row name="Labour" value={formatNaira(cost.labour)} />
              </dl>
              <p className="est-fine">
                Rates as of {RATES_DATE}. Early estimate, not a quotation. Excludes land, approvals and professional fees.
              </p>
              <div className="est-actions">
                <button type="button" onClick={handleDownloadPdf} disabled={busy} className="est-btn primary">{busy ? "Preparing PDF…" : "Download summary"}</button>
                <button type="button" onClick={(e) => openModal({ kind: "full" }, e.currentTarget)} className="est-btn secondary" aria-haspopup="dialog">Get the full estimate</button>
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
            {modal.kind === "template" ? (
              <>
                <p className="est-dlg-kicker">Enthusiast plan</p>
                <h2 id="est-dlg-title">{modal.template.name} is in the full EstimOS</h2>
                <p className="est-dlg-lede">This demo opens the three starter templates. The full EstimOS opens all ten, including this one.</p>
                <ul>
                  <li>{modal.template.id}: {modal.template.structure}</li>
                  <li>Element-by-element BOQ, not just a total</li>
                  <li>Your own sizes, finishes and locations</li>
                </ul>
              </>
            ) : (
              <>
                <p className="est-dlg-kicker">Full version</p>
                <h2 id="est-dlg-title">Get the full estimate in EstimOS</h2>
                <p className="est-dlg-lede">This demo prices ten templates. The full EstimOS builds a bill of quantities for your own plan.</p>
                <ul>
                  <li>Element-by-element BOQ, not just a total</li>
                  <li>Material rates from BMED benchmarks, updated regularly</li>
                  <li>Your own sizes, finishes and locations</li>
                </ul>
              </>
            )}
            <a className="est-btn primary" href={fullAppUrl} target="_blank" rel="noopener noreferrer">Try the full EstimOS</a>
            <button type="button" className="est-btn ghost" onClick={closeModal}>Maybe later</button>
          </div>
        </div>
      )}
    </div>
  );
}
