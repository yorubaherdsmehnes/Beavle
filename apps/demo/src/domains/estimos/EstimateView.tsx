"use client";

import { useMemo, useState } from "react";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import type { BoqCatalogue, BoqTakeoffRequest, CatalogueTemplate, StateName, Tier } from "@/lib/engine/boqTypes";
import { parseNonNegative, roundToPracticalUnit } from "@/lib/engine/units";
import { useCatalogue, useTakeoff } from "@/lib/engine/useBoq";
import { TemplateArt } from "@/domains/estimos/TemplateGlyph";
import { BufferSlider, FieldLabel, InfoTip, Select, SizeControl } from "@/domains/estimos/EstimateControls";
import { TakeoffCard, TakeoffView, labourPages, materialPages, usedCount } from "@/domains/estimos/Takeoff";

function formatNaira(amount: number): string {
  return "₦" + Math.round(amount).toLocaleString("en-US");
}

const STEPS = ["Building", "Quantities", "Estimates"];

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="est-row">
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function EstimateView({ fullAppUrl }: { fullAppUrl: string }) {
  const { data: catalogue, error, retry } = useCatalogue();
  if (!catalogue) {
    return (
      <div className="est">
        <main className="est-main">
          <section className="est-card flat" role="status" aria-live="polite">
            {error ? (
              <>
                <h1>Estimate unavailable</h1>
                <p className="est-sub">{error}</p>
                <div className="est-actions"><button type="button" className="est-btn primary" onClick={retry}>Try again</button></div>
              </>
            ) : (
              <p className="est-sub">Loading…</p>
            )}
          </section>
        </main>
      </div>
    );
  }
  return <EstimateFlow catalogue={catalogue} fullAppUrl={fullAppUrl} />;
}

function EstimateFlow({ catalogue, fullAppUrl }: { catalogue: BoqCatalogue; fullAppUrl: string }) {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [step, setStep] = useState(0);
  // Which takeoff is open on its own screen inside the Quantities step (null = the Quantities page itself).
  const [editing, setEditing] = useState<"materials" | "labour" | null>(null);
  const [templateId, setTemplateId] = useState(catalogue.defaultTemplateId);
  const [state, setState] = useState<StateName>("Abuja");
  const [tier, setTier] = useState<Tier>("Affordable");
    // Per-building footprint, so resizing one building never leaks into another.
  const [sqmOverrides, setSqmOverrides] = useState<Record<string, number>>({});
  // Hand-edited quantities, keyed "templateId:itemId" so they too stay with the building they were typed on.
  const [matOverrides, setMatOverrides] = useState<Record<string, number>>({});
  const [labOverrides, setLabOverrides] = useState<Record<string, number>>({});

  const baseTemplate: CatalogueTemplate = catalogue.templates.find((t) => t.id === templateId) ?? catalogue.templates[0];
  const { sizeMin, sizeMax, editRangePct } = catalogue.limits;
  const clampSize = (n: number) => Math.min(sizeMax ?? Infinity, Math.max(sizeMin ?? 0, n));
  const baseSqm = baseTemplate.footprintSqm;
  // Always inside the allowed range, even if the building's own footprint is outside it (the server enforces the same range).
  const sqmOverride = sqmOverrides[templateId] ?? (baseSqm != null && ((sizeMin != null && baseSqm < sizeMin) || (sizeMax != null && baseSqm > sizeMax)) ? clampSize(baseSqm) : undefined);
  // This building's own edits, unprefixed, in the shape the API takes.
  const overrides = useMemo(() => {
    const pick = (all: Record<string, number>) => {
      const out: Record<string, number> = {};
      for (const [key, v] of Object.entries(all)) if (key.startsWith(`${templateId}:`)) out[key.slice(templateId.length + 1)] = v;
      return out;
    };
    return { materials: pick(matOverrides), labour: pick(labOverrides) };
  }, [matOverrides, labOverrides, templateId]);
  const editedMat = useMemo(() => new Set(Object.keys(overrides.materials)), [overrides]);
  const editedLab = useMemo(() => new Set(Object.keys(overrides.labour)), [overrides]);
  const editedCount = editedMat.size + editedLab.size;
  const request = useMemo<BoqTakeoffRequest>(
    () => ({
      templateId,
      ...(sqmOverride != null ? { sqm: sqmOverride } : {}),
      state,
      finish: tier,
      overrides,
    }),
    [templateId, sqmOverride, state, tier, overrides],
  );
  // The pricing and quantity model runs on the Beavle engine API; this is only its latest answer for these inputs.
  const { data: takeoff, error: takeoffError, loading, retry: retryTakeoff } = useTakeoff(request);
  const cost = takeoff && takeoff.templateId === templateId ? takeoff : null; // never show another building's numbers
  const facts = cost?.facts ?? [];
  const template = { name: cost?.templateName ?? baseTemplate.name };

  function goTo(next: number) {
    setStatusMessage("");
    setEditing(null);
    setStep(next);
    window.scrollTo(0, 0);
  }

  // Tapping a new building selects it (the preview updates). Tapping the building that is already selected acts as Next,
  // so select + tap again moves on without reaching for the top button. Locked buildings can't be picked in the demo.
  function pickTemplate(t: CatalogueTemplate) {
    if (!t.open) return;
    if (t.id === templateId) {
      goTo(1);
      return;
    }
    setTemplateId(t.id);
  }

  // A typed quantity snaps up to a unit you could actually order (whole bags, half-tons, 5 kg), as in EstimOS.
  function updateMatQty(itemId: string, value: string) {
    const lim = cost?.editLimits?.[itemId];
    let rounded = roundToPracticalUnit(parseNonNegative(value), cost?.materialRows.find((r) => r.id === itemId)?.unit);
    if (lim) rounded = Math.min(lim.max, Math.max(lim.min, rounded));
    setMatOverrides((prev) => ({ ...prev, [`${templateId}:${itemId}`]: rounded }));
  }
  function updateLabDays(tradeId: string, value: string) {
    const rounded = roundToPracticalUnit(parseNonNegative(value), cost?.labourRows.find((r) => r.id === tradeId)?.unit);
    setLabOverrides((prev) => ({ ...prev, [`${templateId}:${tradeId}`]: rounded }));
  }
  function resetQuantities() {
    const without = (prev: Record<string, number>) => {
      const next: Record<string, number> = {};
      for (const [key, v] of Object.entries(prev)) if (!key.startsWith(`${templateId}:`)) next[key] = v;
      return next;
    };
    setMatOverrides(without);
    setLabOverrides(without);
  }

  function openTakeoff(which: "materials" | "labour") {
    setEditing(which);
    window.scrollTo(0, 0);
  }
  function closeTakeoff() {
    setEditing(null);
    window.scrollTo(0, 0);
  }

  async function handleDownloadPdf() {
    if (busy) return;
    setBusy(true);
    setStatusMessage("");
    try {
      // The one-page EstimOS Lite summary (plus the blurred teaser pages), loaded on demand so it stays out of the first page load.
      const { buildEstimatePdf } = await import("@/domains/estimos/estimatePdf");
      if (!cost) throw new Error("No estimate yet");
      const doc = await buildEstimatePdf(
        {
          brand: "EstimOS",
          house: cost.templateName,
          size: `${Math.round(cost.sqm ?? 0)} sqm`,
          location: state,
          finish: tier,
          currency: "NGN",
          total: cost.total,
          materials: cost.materials,
          labour: cost.labour,
          ratesDate: catalogue.ratesDate,
        },
        facts,
      );
      const slug = cost.templateName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      doc.save(`EstimOS-${slug}-${state}.pdf`);
      setStatusMessage("Your summary has been downloaded.");
    } catch (error) {
      console.error("PDF download failed", error);
      setStatusMessage("The PDF could not be created. Please try again in Chrome, Edge or Safari.");
    } finally {
      setBusy(false);
    }
  }

  // Quantities and the estimate need the API's answer; show a calm state instead of zeros while it loads or if it fails.
  if (step > 0 && !cost) {
    return (
      <div className="est">
        <main className="est-main">
          <section className="est-card flat" role="status" aria-live="polite">
            {takeoffError ? (
              <>
                <h1>Estimate unavailable</h1>
                <p className="est-sub">{takeoffError}</p>
                <div className="est-actions">
                  <button type="button" className="est-btn primary" onClick={retryTakeoff}>Try again</button>
                  <button type="button" className="est-btn secondary" onClick={() => goTo(0)}>Back to buildings</button>
                </div>
              </>
            ) : (
              <p className="est-sub">{loading ? "Calculating…" : "Loading…"}</p>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="est">
      <header className="est-head">
        <ModuleEyebrow
          step={`Step ${step + 1} of ${STEPS.length}`}
          back={step > 0 ? { label: "Back", onClick: () => goTo(step - 1), ariaLabel: `Back to ${STEPS[step - 1]}` } : undefined}
          next={step < STEPS.length - 1 ? { label: step === 1 ? "Estimate" : "Next", onClick: () => goTo(step + 1), ariaLabel: `Next: ${STEPS[step + 1]}` } : undefined}
        />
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
          <section className="est-card flat">
            <h1>Building</h1>
            <p className="est-sub">Pick a layout. You can scale its size next.</p>
            <div className="est-preview" key={templateId} aria-live="polite">
              <span className="g"><TemplateArt id={baseTemplate.id} variant="preview" /></span>
              <span className="t">{baseTemplate.name}</span>
              <span className="s">{baseTemplate.structure}</span>
            </div>
            <div className="est-opts" role="group" aria-label="Buildings">
              {catalogue.templates.map((t) => {
                const selected = t.id === templateId;
                const locked = !t.open; // greyed out and unselectable
                const title = t.name;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickTemplate(t)}
                    className={`est-opt${selected ? " selected" : ""}`}
                    aria-label={selected ? `${title} (selected, tap again to continue)` : title}
                    title={title}
                    disabled={locked}
                    aria-pressed={locked ? undefined : selected}
                  >
                    <TemplateArt id={t.id} variant="tile" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {cost && step === 1 && editing && (
          <section className="est-card flat est-take">
            <TakeoffView
              key={editing}
              title={editing === "materials" ? "Materials" : "Labour"}
              subtotal={formatNaira(editing === "materials" ? cost.materials : cost.labour)}
              total={formatNaira(cost.total)}
              pages={editing === "materials"
                ? materialPages(cost.materialRows, editedMat, updateMatQty, cost.editLimits ?? {}, editRangePct ?? undefined)
                : labourPages(cost.labourRows, editedLab, updateLabDays)}
              onBack={closeTakeoff}
            />
          </section>
        )}

        {cost && step === 1 && !editing && (
          <>
            <section className="est-card flat">
              <h1>Quantities</h1>
              <p className="est-sub">{template.name}</p>

              <div className="est-running">
                <div className="est-running-top">
                  <p className="est-running-label">Running total</p>
                  {editedCount > 0 && (
                    <button type="button" className="est-reset" onClick={resetQuantities}>
                      Reset {editedCount} edit{editedCount === 1 ? "" : "s"}
                    </button>
                  )}
                </div>
                <p className="n" aria-live="polite">{formatNaira(cost.total)}</p>
              </div>

              {baseTemplate.footprintSqm != null && (
                <div className="est-field divided">
                  <SizeControl
                    baseSqm={baseTemplate.footprintSqm}
                    value={sqmOverride ?? baseTemplate.footprintSqm}
                    min={sizeMin ?? undefined}
                    max={sizeMax ?? undefined}
                    onChange={(n) => setSqmOverrides((prev) => ({ ...prev, [templateId]: clampSize(n) }))}
                    onReset={() => setSqmOverrides((prev) => { const next = { ...prev }; delete next[templateId]; return next; })}
                  />
                </div>
              )}

              <div className="est-fields">
                <Select
                  label="State"
                  info="Materials and labour rates are priced separately for Abuja and Lagos. Switching state re-prices the whole takeoff. Building and finish tier stay the same."
                  options={catalogue.states.map((o) => ({ value: o.value, disabled: !o.open }))}
                  value={state}
                  onChange={(v) => setState(v as StateName)}
                />
                <Select
                  label="Finish tier"
                  info="Changes finish quality, not structure. Tier affects tiles, paint, doors, windows, roofing, and sanitary and electrical fixtures. The foundation, blockwork, concrete and roof frame stay the same across tiers."
                  options={catalogue.finishes.map((o) => ({ value: o.value, disabled: !o.open }))}
                  value={tier}
                  onChange={(v) => setTier(v as Tier)}
                />
              </div>

              <ul className="est-facts" aria-label="Fixed counts for this building">
                {facts.map(([name, value]) => (
                  <li key={name}><b>{value}</b><span>{name}</span></li>
                ))}
              </ul>

              <div className="est-tcards">
                <TakeoffCard
                  title="Materials"
                  meta={`${usedCount(cost.materialRows)} items`}
                  subtotal={cost.materials}
                  editedCount={editedMat.size}
                  onOpen={() => openTakeoff("materials")}
                />
                <TakeoffCard
                  title="Labour"
                  meta={`${usedCount(cost.labourRows.filter((r) => r.id !== "L10"))} trades`}
                  subtotal={cost.labour}
                  editedCount={editedLab.size}
                  onOpen={() => openTakeoff("labour")}
                />
              </div>

            </section>
          </>
        )}

        {cost && step === 2 && (
          <>
            <section className="est-card flat est-final">
              <h1>Your estimate</h1>

              <div className="est-total">
                <p>Estimated cost to build</p>
                <p className="n">{formatNaira(cost.total)}</p>
                <p className="est-basis-line">
                  <span>{template.name} &middot; {state} &middot; {tier}</span>
                  <InfoTip text="The building, state and finish tier this cost is based on. Go back to Quantities to change any of them." />
                </p>
              </div>
              <dl className="est-list">
                <Row name="Materials" value={formatNaira(cost.materials)} />
                <Row name="Labour" value={formatNaira(cost.labour)} />
              </dl>

              <div className="est-field">
                <BufferSlider />
              </div>

              <div className="est-actions">
                <button type="button" onClick={handleDownloadPdf} disabled={busy} className="est-btn primary">{busy ? "Preparing PDF…" : "Download summary"}</button>
                <a className="est-btn secondary" href={fullAppUrl} target="_blank" rel="noopener noreferrer">Get the full estimate</a>
              </div>
              <p className="est-status" role="status">{statusMessage}</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
