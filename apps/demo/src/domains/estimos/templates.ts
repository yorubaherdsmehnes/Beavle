// Building picker rules for EstimOS Lite. The demo prices one building (the 2-bed bungalow); every other building is shown
// greyed out and can't be picked.
import { TEMPLATES, VISIBLE_TEMPLATE_IDS, type BuildingTemplate } from "./engine/boqEngine";

export const OPEN_TEMPLATE_IDS: readonly string[] = ["T02"];
export const DEFAULT_TEMPLATE_ID = "T02";

export const isTemplateOpen = (id: string) => OPEN_TEMPLATE_IDS.includes(id);

/** The ten buildings, in the order EstimOS lists them. */
export const PICKER_TEMPLATES: BuildingTemplate[] = VISIBLE_TEMPLATE_IDS
  .map((id) => TEMPLATES.find((t) => t.id === id))
  .filter((t): t is BuildingTemplate => !!t);

/** The fixed counts shown under Quantities, from the building's own geometry. */
export function templateFacts(t: BuildingTemplate): [string, string][] {
  const g = t.geometry;
  if (g) {
    const facts: [string, string][] = [];
    if (g.units > 1) facts.push(["Units", String(g.units)]);
    if (g.storeys > 1) facts.push(["Storeys", String(g.storeys)]);
    facts.push(
      ["Bathrooms", String(g.bathrooms)],
      ["Kitchens", String(g.kitchens)],
      ["Doors", String(g.doors)],
      ["Windows", `${Math.round(g.windowsSqm * 10) / 10} sqm`],
    );
    return facts;
  }
  const f = t.fence;
  if (f) {
    return [
      ["Run length", `${f.runLengthM} m`],
      ["Fence height", `${f.fenceHeightM} m`],
      ["Pillar spacing", `${f.pillarSpacingM} m`],
      ["Gate", `${f.gateWidthM} m wide, ${f.gateHeightM} m high`],
    ];
  }
  return [];
}

/** Picker card wording: the engine's own name and structure, the same wording that feeds the estimate and the PDF. */
export const templateCardCopy = (t: BuildingTemplate) => ({ title: t.name, detail: t.structure });
