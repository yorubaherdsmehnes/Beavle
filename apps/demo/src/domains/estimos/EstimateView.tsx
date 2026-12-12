"use client";

import { useMemo, useState } from "react";
import { RATES_DATE, type EstimateData } from "@/domains/estimos/estimateData";
import { buildEstimatePdf } from "@/domains/estimos/estimatePdf";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import {
  LABOUR_BY_ID,
  MATERIALS_BY_ID,
  PROCUREMENT_BUFFER_DEFAULT_BY_TEMPLATE,
  TIERS,
  parseNonNegative,
  roundToPracticalUnit,
  scaleTemplateGeometry,
  type BuildingTemplate,
  type StateName,
  type Tier,
} from "@/domains/estimos/engine/boqEngine";
import { buildTakeoff } from "@/domains/estimos/engine/estimateCost";
import { DEFAULT_TEMPLATE_ID, PICKER_TEMPLATES, isTemplateOpen, templateCardCopy, templateFacts } from "@/domains/estimos/templates";
import { TemplateArt } from "@/domains/estimos/TemplateGlyph";
import { BufferSlider, FieldLabel, Select, SizeControl } from "@/domains/estimos/EstimateControls";
import { TakeoffCard, TakeoffView, labourPages, materialPages, usedCount } from "@/domains/estimos/Takeoff";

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
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [step, setStep] = useState(0);
  // Which takeoff is open on its own screen inside the Quantities step (null = the Quantities page itself).
  const [editing, setEditing] = useState<"materials" | "labour" | null>(null);
  const [templateId, setTemplateId] = useState(DEFAULT_TEMPLATE_ID);
  const [state, setState] = useState<StateName>("Abuja");
  const [tier, setTier] = useState<Tier>("Affordable");
  const [buffer, setBuffer] = useState<number>(() => bufferFor(DEFAULT_TEMPLATE_ID));
  // Per-template footprint, so resizing one template never leaks into another.
  const [sqmOverrides, setSqmOverrides] = useState<Record<string, number>>({});
  // Hand-edited quantities, keyed "templateId:itemId" so they too stay with the template they were typed on.
  const [matOverrides, setMatOverrides] = useState<Record<string, number>>({});
  const [labOverrides, setLabOverrides] = useState<Record<string, number>>({});

  const baseTemplate = PICKER_TEMPLATES.find((t) => t.id === templateId) ?? PICKER_TEMPLATES[0];
  const sqmOverride = sqmOverrides[templateId];
  const template = useMemo(
    () => (sqmOverride != null ? scaleTemplateGeometry(baseTemplate, sqmOverride) : baseTemplate),
    [baseTemplate, sqmOverride],
  );
  const facts = useMemo(() => templateFacts(template), [template]);
  // This template's own edits, unprefixed, in the shape the engine takes.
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
  const cost = useMemo(
    () => buildTakeoff(template, { state, tier, procurementBufferPct: buffer, overrides }),
    [template, state, tier, buffer, overrides],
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
    setEditing(null);
    setStep(next);
    window.scrollTo(0, 0);
  }

  // Picking only selects: the preview updates and "Review Quantities" moves on. Locked templates can't be picked in the demo.
  function pickTemplate(t: BuildingTemplate) {
    if (!isTemplateOpen(t.id)) return;
    setTemplateId(t.id);
    setBuffer(bufferFor(t.id));
  }

  // A typed quantity snaps up to a unit you could actually order (whole bags, half-tons, 5 kg), as in EstimOS.
  function updateMatQty(itemId: string, value: string) {
    const rounded = roundToPracticalUnit(parseNonNegative(value), MATERIALS_BY_ID.get(itemId)?.unit);
    setMatOverrides((prev) => ({ ...prev, [`${templateId}:${itemId}`]: rounded }));
  }
  function updateLabDays(tradeId: string, value: string) {
    const rounded = roundToPracticalUnit(parseNonNegative(value), LABOUR_BY_ID.get(tradeId)?.unit);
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
          <section className="est-card flat">
            <h1>Building template</h1>
            <p className="est-sub">Pick a layout. You can scale its size next.</p>
            <div className="est-preview" key={templateId} aria-live="polite">
              <span className="g"><TemplateArt id={baseTemplate.id} variant="preview" /></span>
              <span className="t">{templateCardCopy(baseTemplate).title}</span>
              <span className="s">{templateCardCopy(baseTemplate).detail}</span>
            </div>
            <div className="est-opts" role="group" aria-label="Building templates">
              {PICKER_TEMPLATES.map((t) => {
                const selected = t.id === templateId;
                const locked = !isTemplateOpen(t.id); // greyed out and unselectable
                const title = templateCardCopy(t).title;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickTemplate(t)}
                    className={`est-opt${selected ? " selected" : ""}`}
                    aria-label={title}
                    title={title}
                    disabled={locked}
                    aria-pressed={locked ? undefined : selected}
                  >
                    <TemplateArt id={t.id} variant="tile" />
                  </button>
                );
              })}
            </div>
            <div className="est-actions end">
              <button type="button" onClick={() => goTo(1)} className="est-btn primary">Review Quantities</button>
            </div>
          </section>
        )}

        {step === 1 && editing && (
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

        {step === 1 && !editing && (
          <>
            <section className="est-card flat">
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
                <Select
                  label="State"
                  info="Materials and labour rates are priced separately for Abuja and Lagos. Switching state re-prices the whole takeoff. Template and finish tier stay the same."
                  options={STATES}
                  value={state}
                  onChange={(v) => setState(v as StateName)}
                />
                <Select
                  label="Finish tier"
                  info="Changes finish quality, not structure. Tier affects tiles, paint, doors, windows, roofing, and sanitary and electrical fixtures. The foundation, blockwork, concrete and roof frame stay the same across tiers."
                  options={TIERS}
                  value={tier}
                  onChange={(v) => setTier(v as Tier)}
                />
              </div>

              <ul className="est-facts" aria-label="Fixed counts for this template">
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

              <div className="est-running">
                <div>
                  <p>Running total</p>
                  <p className="n">{formatNaira(cost.total)}</p>
                </div>
                {editedCount > 0 && (
                  <button type="button" className="est-link" onClick={resetQuantities}>
                    Reset {editedCount} edit{editedCount === 1 ? "" : "s"}
                  </button>
                )}
              </div>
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
                {editedCount > 0 && ` Includes ${editedCount} quantit${editedCount === 1 ? "y" : "ies"} you edited.`}
              </p>
              <div className="est-actions">
                <button type="button" onClick={handleDownloadPdf} disabled={busy} className="est-btn primary">{busy ? "Preparing PDF…" : "Download summary"}</button>
                <a className="est-btn secondary" href={fullAppUrl} target="_blank" rel="noopener noreferrer">Get the full estimate</a>
              </div>
              <p className="est-status" role="status">{statusMessage}</p>
            </section>
            <button type="button" onClick={() => goTo(1)} className="est-back">Back to quantities</button>
          </>
        )}
      </main>
    </div>
  );
}
