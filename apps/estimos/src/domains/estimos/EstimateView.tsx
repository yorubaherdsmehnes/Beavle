"use client";

import { useEffect, useMemo, useState } from "react";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import { fetchSnapshot } from "@/lib/engine/boqApi";
import { downloadXlsx, snapshotToXlsx } from "@/lib/engine/xlsx";
import { loadSavedEstimate, saveEstimate } from "@/lib/engine/savedEstimate";
import type { BoqCatalogue, BoqTakeoffRequest, CatalogueTemplate, StateName, Tier } from "@/lib/engine/boqTypes";
import { parseNonNegative, roundToPracticalUnit } from "@/lib/engine/units";
import { useCatalogue, useTakeoff } from "@/lib/engine/useBoq";
import { buildingFacts } from "@/domains/estimos/buildingFacts";
import { TemplateArt } from "@/domains/estimos/TemplateGlyph";
import { BufferSlider, FieldLabel, InfoTip, Select, SizeControl } from "@/domains/estimos/EstimateControls";
import { TakeoffCard, TakeoffView, labourPages, materialPages, usedCount } from "@/domains/estimos/Takeoff";

function formatNaira(amount: number): string {
  return "₦" + Math.round(amount).toLocaleString("en-US");
}

const STEPS = ["Building", "Quantities", "Estimates"];
const fileSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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
  return <EstimateFlow catalogue={catalogue} />;
}

function EstimateFlow({ catalogue }: { catalogue: BoqCatalogue }) {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [step, setStep] = useState(0);
  // Which takeoff is open on its own screen inside the Quantities step (null = the Quantities page itself).
  const [editing, setEditing] = useState<"materials" | "labour" | null>(null);
  const [templateId, setTemplateId] = useState(catalogue.defaultTemplateId);
  // What this visitor may pick comes from the API (the plan decides), not from this app.
  const states = useMemo(() => catalogue.states.filter((s) => s.open).map((s) => s.value), [catalogue]);
  const tiers = useMemo(() => catalogue.finishes.filter((f) => f.open).map((f) => f.value), [catalogue]);
  const [state, setState] = useState<StateName>(() => states[0] ?? "Abuja");
  const [tier, setTier] = useState<Tier>(() => tiers[0] ?? "Affordable");
  const bufferLocked = catalogue.limits.lockedBufferPct != null;
  const notes = Object.entries(catalogue.verificationNotes ?? {});
  // Saved in this browser (inputs only; the API recomputes every number).
  const [hasSaved, setHasSaved] = useState(false);
  useEffect(() => { setHasSaved(loadSavedEstimate(catalogue) !== null); }, [catalogue]);
  const [buffer, setBuffer] = useState<number>(() => catalogue.templates.find((t) => t.id === catalogue.defaultTemplateId)?.defaultBufferPct ?? 5);
  // Per-building footprint, so resizing one building never leaks into another.
  const [sqmOverrides, setSqmOverrides] = useState<Record<string, number>>({});
  // Hand-edited quantities, keyed "templateId:itemId" so they too stay with the building they were typed on.
  const [matOverrides, setMatOverrides] = useState<Record<string, number>>({});
  const [labOverrides, setLabOverrides] = useState<Record<string, number>>({});

  const baseTemplate: CatalogueTemplate = catalogue.templates.find((t) => t.id === templateId) ?? catalogue.templates[0];
  const sqmOverride = sqmOverrides[templateId];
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
      procurementBufferPct: buffer,
      overrides,
    }),
    [templateId, sqmOverride, state, tier, buffer, overrides],
  );
  // The pricing and quantity model runs on the Beavle engine API; this is only its latest answer for these inputs.
  const { data: takeoff, error: takeoffError, loading, retry: retryTakeoff } = useTakeoff(request);
  const cost = takeoff && takeoff.templateId === templateId ? takeoff : null; // never show another building's numbers
  const facts = cost ? buildingFacts(templateId, cost, cost.sqm ?? sqmOverride ?? baseTemplate.footprintSqm) : [];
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
    setBuffer(t.defaultBufferPct);
  }

  // A typed quantity snaps up to a unit you could actually order (whole bags, half-tons, 5 kg), as in EstimOS.
  function updateMatQty(itemId: string, value: string) {
    const rounded = roundToPracticalUnit(parseNonNegative(value), cost?.materialRows.find((r) => r.id === itemId)?.unit);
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
      // The exact generator BEGiN uses (pdf-lib, shared brand kit), loaded on demand so it stays out of the first page load.
      const { generateBoQReportPdf, downloadBoQReportPdf } = await import("@/domains/estimos/pdf/generateBoQReportPdf");
      const snapshot = await fetchSnapshot(request);
      const bytes = await generateBoQReportPdf(snapshot);
      downloadBoQReportPdf(bytes, `EstimOS-${fileSlug(snapshot.templateName)}-${state}-${tier}.pdf`);
      setStatusMessage("Your summary has been downloaded.");
    } catch (error) {
      console.error("PDF download failed", error);
      setStatusMessage(error instanceof Error && error.name === "BoqApiError" ? error.message : "The PDF could not be created. Please try again in Chrome, Edge or Safari.");
    } finally {
      setBusy(false);
    }
  }

  function handleSave() {
    setStatusMessage(saveEstimate({ templateId, state, tier, buffer, sqmOverrides, matOverrides, labOverrides }) ? "Estimate saved in this browser." : "This browser would not let us save the estimate.");
    setHasSaved(loadSavedEstimate(catalogue) !== null);
  }

  function handleLoad() {
    const saved = loadSavedEstimate(catalogue);
    if (!saved) { setStatusMessage("There is no saved estimate to load."); setHasSaved(false); return; }
    setTemplateId(saved.templateId);
    setState(saved.state);
    setTier(saved.tier);
    setBuffer(saved.buffer);
    setSqmOverrides(saved.sqmOverrides);
    setMatOverrides(saved.matOverrides);
    setLabOverrides(saved.labOverrides);
    setEditing(null);
    setStatusMessage("Saved estimate loaded.");
  }

  async function handleDownloadSpreadsheet() {
    if (busy) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const snapshot = await fetchSnapshot(request);
      downloadXlsx(await snapshotToXlsx(snapshot), `EstimOS-${fileSlug(snapshot.templateName)}-${state}-${tier}.xlsx`);
      setStatusMessage("Your spreadsheet has been downloaded.");
    } catch (error) {
      console.error("Spreadsheet download failed", error);
      setStatusMessage(error instanceof Error && error.name === "BoqApiError" ? error.message : "The spreadsheet could not be created. Please try again.");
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
                ? materialPages(cost.materialRows, editedMat, updateMatQty)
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
                    onChange={(n) => setSqmOverrides((prev) => ({ ...prev, [templateId]: n }))}
                    onReset={() => setSqmOverrides((prev) => { const next = { ...prev }; delete next[templateId]; return next; })}
                    min={catalogue.limits.sizeMin}
                    max={catalogue.limits.sizeMax}
                  />
                </div>
              )}

              <div className="est-fields">
                <Select
                  label="State"
                  info="Materials and labour rates are priced separately for Abuja and Lagos. Switching state re-prices the whole takeoff. Building and finish tier stay the same."
                  options={states}
                  value={state}
                  onChange={(v) => setState(v as StateName)}
                />
                <Select
                  label="Finish tier"
                  info="Changes finish quality, not structure. Tier affects tiles, paint, doors, windows, roofing, and sanitary and electrical fixtures. The foundation, blockwork, concrete and roof frame stay the same across tiers."
                  options={tiers}
                  value={tier}
                  onChange={(v) => setTier(v as Tier)}
                />
              </div>

              <ul className={`est-facts${facts.length > 4 ? " many" : ""}`} aria-label="Key figures for this building">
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
                  meta={`${usedCount(cost.labourRows.filter((r) => r.cost === undefined))} trades`}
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

              {cost.breakdown && (
                <details className="est-more">
                  <summary>Cost by stage</summary>
                  <dl className="est-stages">
                    {cost.breakdown.stages.map((g) => (
                      <div className="est-stage" key={g.name}>
                        <dt>{g.name}</dt>
                        <dd>{formatNaira(g.subtotal)}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="est-note">Included in the stages above:</p>
                  <dl className="est-stages sub">
                    <div className="est-stage"><dt>Wastage allowance</dt><dd>{formatNaira(cost.breakdown.wastage)}</dd></div>
                    <div className="est-stage"><dt>Procurement buffer ({cost.appliedBufferPct}%)</dt><dd>{formatNaira(cost.breakdown.buffer)}</dd></div>
                    <div className="est-stage"><dt>Logistics &amp; haulage</dt><dd>{formatNaira(cost.breakdown.logistics)}</dd></div>
                  </dl>
                </details>
              )}

              {!bufferLocked && (
                <div className="est-field">
                  <BufferSlider value={buffer} onChange={setBuffer} />
                </div>
              )}

              {notes.length > 0 && (
                <details className="est-more">
                  <summary>Material verification checklist</summary>
                  <p className="est-note">Dimensional and strength shortfalls are not fixed by ordering more. Check these before you accept a delivery.</p>
                  <ul className="est-checks">
                    {notes.map(([category, note]) => (
                      <li key={category}><b>{category}</b><span>{note}</span></li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="est-actions">
                <button type="button" onClick={handleDownloadPdf} disabled={busy} className="est-btn primary">{busy ? "Preparing PDF…" : "Download summary"}</button>
                <button type="button" onClick={handleDownloadSpreadsheet} disabled={busy} className="est-btn secondary">Download spreadsheet (Excel)</button>
              </div>
              <div className="est-tools">
                <button type="button" className="est-link" onClick={handleSave}>Save estimate</button>
                {hasSaved && <button type="button" className="est-link" onClick={handleLoad}>Load saved estimate</button>}
              </div>
              <p className="est-status" role="status">{statusMessage}</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
