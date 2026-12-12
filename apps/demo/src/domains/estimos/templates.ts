// Template picker rules for EstimOS Lite. Mirrors app.beavle's access rules (src/domains/begin/access/boqAccess.ts):
// the first three templates are open to everyone, every other one is an Enthusiast-plan template. In the demo a locked
// template opens the "get the full EstimOS" dialog instead of a plan screen.
import { TEMPLATES, VISIBLE_TEMPLATE_IDS, type BuildingTemplate } from "./engine/boqEngine";

export const OPEN_TEMPLATE_IDS: readonly string[] = ["T04", "T03", "T01"];
export const DEFAULT_TEMPLATE_ID = "T03";

export const isTemplateOpen = (id: string) => OPEN_TEMPLATE_IDS.includes(id);

/** The ten templates, in the order EstimOS lists them. */
export const PICKER_TEMPLATES: BuildingTemplate[] = VISIBLE_TEMPLATE_IDS
  .map((id) => TEMPLATES.find((t) => t.id === id))
  .filter((t): t is BuildingTemplate => !!t);

/** The fixed counts shown under Quantities, from the template's own geometry. */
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
