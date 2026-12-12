// Template picker rules for EstimOS Lite. The demo prices one template (the 2-bed bungalow); every other template is shown
// greyed out and can't be picked.
import { TEMPLATES, VISIBLE_TEMPLATE_IDS, type BuildingTemplate } from "./engine/boqEngine";

export const OPEN_TEMPLATE_IDS: readonly string[] = ["T03"];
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

/** Short card copy for the picker. The engine names stay as they are (they feed the estimate and the PDF). */
const CARD_COPY: Record<string, { title: string; detail: string }> = {
  T01: { title: "3-Bed Bungalow", detail: "Block walls, hip roof" },
  T02: { title: "4-Bed Duplex", detail: "RC frame, 2 floors, hip roof" },
  T03: { title: "2-Bed Bungalow", detail: "Block walls, strip foundation" },
  T04: { title: "1-Bed Mini Flat", detail: "Block walls, strip foundation" },
  T05: { title: "Apartment Block", detail: "4 units, 2 floors, RC frame" },
  T06: { title: "Terrace Unit", detail: "Shared party walls, RC frame" },
  T07: { title: "5-Bed Duplex", detail: "RC frame, hip roof, higher finish" },
  T08: { title: "Commercial Unit", detail: "Block walls, RC columns" },
  T09: { title: "Warehouse Shed", detail: "Steel frame, block dwarf wall" },
  T10: { title: "Fence + Gate", detail: "Block wall, RC pillars" },
};

export const templateCardCopy = (t: BuildingTemplate) => CARD_COPY[t.id] ?? { title: t.name, detail: t.structure };
