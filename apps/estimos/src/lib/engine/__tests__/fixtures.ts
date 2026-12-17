// Synthetic API answers: the right SHAPE with made-up numbers. No real rates, quantities or costs live in this repo.
import type { BoqSnapshot } from "../boqTypes";

export const CATALOGUE = {
  accessTier: "full", defaultTemplateId: "T02",
  templates: [
    { id: "T02", name: "Test bungalow", structure: "Test structure", shortTitle: "Bungalow", shortDetail: "Detail", kind: "building", footprintSqm: 100, defaultBufferPct: 0, open: true },
    { id: "T10", name: "Test fence", structure: "Test fence structure", shortTitle: "Fence", shortDetail: "Detail", kind: "fence", footprintSqm: null, defaultBufferPct: 5, open: true },
    { id: "T04", name: "Test duplex", structure: "Test duplex structure", shortTitle: "Duplex", shortDetail: "Detail", kind: "building", footprintSqm: 200, defaultBufferPct: 5, open: false },
  ],
  states: [{ value: "Abuja", open: true }, { value: "Lagos", open: true }],
  finishes: [{ value: "Affordable", open: true }, { value: "Standard", open: true }, { value: "Premium", open: false }],
  limits: { sizeMin: null, sizeMax: null, lockedBufferPct: null, editRangePct: null, editableCategories: null, labourEditable: true, breakdown: true },
  verificationNotes: { Reinforcement: "Check bar diameter.", Roofing: "Check sheet gauge." },
  ratesDate: "January 2000",
};

export const TAKEOFF = {
  accessTier: "full", templateId: "T02", templateName: "Test bungalow", state: "Abuja", finish: "Affordable", appliedBufferPct: 0, sqm: 100,
  materials: 1000, labour: 500, total: 1500,
  facts: [["Doors", "3"], ["Windows", "9 sqm"]],
  materialRows: [{ id: "M01", category: "Cement & Concrete", name: "Test material", unit: "bag", qty: 10 }],
  labourRows: [{ id: "L01", name: "Test trade", unit: "day", days: 4 }, { id: "L10", name: "Supervisor", unit: "% of build cost", days: 5, cost: 75 }],
  breakdown: { stages: [{ name: "Stage one", subtotal: 900 }, { name: "Supervision", subtotal: 600 }], wastage: 10, buffer: 0, logistics: 20 },
  geometrySource: "template",
};

export const SNAPSHOT: BoqSnapshot = {
  templateName: "Test bungalow", geometrySource: "template", state: "Abuja", tier: "Affordable", generatedAt: 1_700_000_000_000,
  stageGroups: [
    { name: "Stage one", lines: [{ name: "Test material", unit: "bag", qty: "10", fracLabel: "100%", cost: 900 }], subtotal: 900 },
    { name: "Supervision", lines: [{ name: "Supervisor", unit: "% of build cost", qty: "5", fracLabel: "100%", cost: 600 }], subtotal: 600 },
  ],
  wastageTotal: 10, bufferTotal: 0, procurementBufferPct: 0, logisticsTotal: 20, grandTotal: 1500,
  verificationNotes: { Reinforcement: "Check bar diameter." },
};

export const BODY = { templateId: "T02", state: "Abuja", finish: "Affordable" };
