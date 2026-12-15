// Shapes returned by the Beavle engine API (api.beavle /api/v1/boq/*). Types only: no rates, rules or templates live in this app.

export type StateName = "Abuja" | "Lagos";
export type Tier = "Affordable" | "Standard" | "Premium";

export interface CatalogueTemplate {
  id: string;
  name: string;
  structure: string;
  shortTitle: string;
  shortDetail: string;
  kind: "building" | "fence";
  footprintSqm: number | null;
  defaultBufferPct: number;
  open: boolean;
}

export interface BoqCatalogue {
  accessTier: "lite" | "full";
  defaultTemplateId: string;
  templates: CatalogueTemplate[];
  states: { value: StateName; open: boolean }[];
  finishes: { value: Tier; open: boolean }[];
  limits: {
    sizeMin: number | null;
    sizeMax: number | null;
    lockedBufferPct: number | null;
    editRangePct: number | null;
    editableCategories: string[] | null;
    labourEditable: boolean;
  };
  ratesDate: string;
}

export interface MaterialRow { id: string; category: string; name: string; unit: string; qty: number }
export interface LabourRow { id: string; name: string; unit: string; days: number; cost?: number }

export interface BoqTakeoffRequest {
  templateId: string;
  sqm?: number;
  state: StateName;
  finish: Tier;
  procurementBufferPct?: number;
  overrides?: { materials?: Record<string, number>; labour?: Record<string, number> };
}

export interface BoqTakeoff {
  accessTier: "lite" | "full";
  templateId: string;
  templateName: string;
  state: StateName;
  finish: Tier;
  appliedBufferPct: number;
  sqm: number | null;
  materials: number;
  labour: number;
  total: number;
  facts: [string, string][];
  materialRows: MaterialRow[];
  labourRows: LabourRow[];
  editLimits?: Record<string, { min: number; max: number }>;
}

export interface BoqSnapshot {
  templateName: string;
  geometrySource?: "template" | "survey";
  state: string;
  tier: string;
  generatedAt: number;
  stageGroups: { name: string; lines: { name: string; unit: string; qty: string; fracLabel: string; cost: number }[]; subtotal: number }[];
  wastageTotal: number;
  bufferTotal: number;
  procurementBufferPct: number;
  logisticsTotal: number;
  grandTotal: number;
  verificationNotes: Record<string, string>;
}
