"use client";

// src/domains/homes/homesShare.ts
//
// Plain-English, WhatsApp/email-friendly summary generator + share helper
// for the Housing Opportunities and Market Evaluation Systems. Replaces the old raw-.json
// export (which was only readable by someone comfortable with JSON) with
// a short human-readable brief, and replaces the old clipboard-only share
// button with a proper fallback chain: native OS share sheet -> clipboard
// -> visible prompt as a last resort.

type CurrencyCode = string;

interface DerivedInputs {
  landCost: { value: number };
  buildCost: { value: number };
  occupancy: { value: number };
  infra: { value: number };
  far: { value: number; source?: string };
  floors: { value: number; source?: string };
}

interface SimResult {
  gfa: number;
  permittedGfa: number;
  utilizationPct: number;
  baselineCost: number;
  p50Npv: number;
  p10Npv: number;
  p90Npv: number;
  p50Roi: number;
  yieldOnCost: number;
  overrunProbability: number;
  positiveNpvProbability: number;
}

interface UnitMix {
  unitType: { label: string; sizeSqm: number };
  unitCount: number;
  parkingSpaces: number;
  tier: string;
  floorsUsed: number;
  maxFloors: number;
}

interface Funding {
  peakGap: number;
  peakMonth: number;
  shortfallMonths: number;
  buildMonths: number;
  presaleStart: number;
}

interface District {
  name: string;
  city: string;
  absorption: string;
}

interface Score {
  overall: number;
}

export interface BuildAiPromptArgs {
  district: District;
  derived: DerivedInputs;
  sim: SimResult;
  unitMix: UnitMix;
  funding: Funding;
  fundingStrategy: string[];
  scenario: string;
  score: Score;
  currency?: CurrencyCode;
}

// Self-contained currency formatting (mirrors the engine's own fmtMoney,
// but this file stays independent of the @ts-nocheck engine module so it
// can be fully typed and checked normally).
const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: "\u20a6",
  USD: "$",
  GBP: "\u00a3",
  EUR: "\u20ac",
};

function fmtMoney(n: number, currency: CurrencyCode = "NGN"): string {
  const sym = CURRENCY_SYMBOLS[currency] || CURRENCY_SYMBOLS.NGN;
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 1e18) return "error";
  if (abs >= 1e15) return `${sign}${sym}${(abs / 1e15).toFixed(2)}Q`;
  if (abs >= 1e12) return `${sign}${sym}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(0)}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

function pct(v: number, digits = 0): string {
  return `${(v * 100).toFixed(digits)}%`;
}

// Builds the plain-English assessment brief shared via WhatsApp/email/AI
// tools. Keep this readable as a standalone message -- no JSON, no jargon
// the recipient would need the app open to decode.
export function buildAiPrompt(args: BuildAiPromptArgs): string {
  const { district, derived, sim, unitMix, funding, fundingStrategy, scenario, score, currency = "NGN" } = args;

  const scenarioLine =
    scenario === "Base" ? `Base case (${district.absorption} absorption)` : `Override: ${scenario} absorption`;

  const lines: string[] = [];
  lines.push(`WaVES District Assessment - ${district.name}, ${district.city}`);
  lines.push(`Scenario: ${scenarioLine}`);
  lines.push(`Overall score: ${Math.round(score.overall)}/100`);
  lines.push("");
  lines.push("Feasibility");
  lines.push(`- Buildable area: ${Math.round(sim.gfa).toLocaleString()} sqm of ${Math.round(sim.permittedGfa).toLocaleString()} sqm permitted (${pct(sim.utilizationPct)} utilized)`);
  lines.push(`- Capital needed: ${fmtMoney(sim.baselineCost, currency)}`);
  lines.push(`- Projected NPV (P50): ${fmtMoney(sim.p50Npv, currency)} (P10 ${fmtMoney(sim.p10Npv, currency)} / P90 ${fmtMoney(sim.p90Npv, currency)})`);
  lines.push(`- ROI (P50): ${pct(sim.p50Roi, 1)}  |  Yield on cost: ${pct(sim.yieldOnCost, 1)}`);
  lines.push(`- Cost overrun risk: ${pct(sim.overrunProbability)}  |  Chance of positive NPV: ${pct(sim.positiveNpvProbability)}`);
  lines.push("");
  lines.push("Suggested unit mix");
  lines.push(`- ${unitMix.unitCount} x ${unitMix.unitType.label} (${unitMix.unitType.sizeSqm} sqm), ${unitMix.tier} tier`);
  lines.push(`- ${unitMix.parkingSpaces} parking spaces, ${unitMix.floorsUsed} of ${unitMix.maxFloors} allowed floors funded`);
  lines.push("");
  lines.push("Funding gap (24-month plan)");
  lines.push(`- Peak gap: ${fmtMoney(funding.peakGap, currency)} around month ${funding.peakMonth}`);
  lines.push(`- Shortfall window: ${funding.shortfallMonths} months  |  Build: ${funding.buildMonths} months  |  Presale starts month ${funding.presaleStart}`);
  if (fundingStrategy?.length) {
    lines.push("");
    lines.push("Funding strategy notes");
    for (const note of fundingStrategy) lines.push(`- ${note}`);
  }
  lines.push("");
  lines.push(`Derived inputs: land ${fmtMoney(derived.landCost.value, currency)}/sqm, build ${fmtMoney(derived.buildCost.value, currency)}/sqm, occupancy ${pct(derived.occupancy.value)}, infra index ${Math.round(derived.infra.value)}, FAR ${derived.far.value}${derived.far.source ? ` (${derived.far.source})` : ""}, max floors ${derived.floors.value}${derived.floors.source ? ` (${derived.floors.source})` : ""}.`);
  lines.push("");
  lines.push("Financial assumptions anchored to the live NCID Console. FAR marked VERIFIED comes from DCID DENSITY_RULES; all other FAR values are Tier-Estimated and unverified -- confirm with the relevant state planning authority before use in submissions.");

  return lines.join("\n");
}

// Share helper -- tries the native OS share sheet first (so on mobile,
// WaVES / ChatGPT / Notes / WhatsApp / whatever's installed shows up as a
// destination), falls back to clipboard, then a visible prompt as a last
// resort so the text is never simply lost. `btn` (if provided) gets brief
// inline feedback so the user isn't left guessing whether it worked.
export async function shareText(text: string, title: string, btn?: HTMLButtonElement | null): Promise<void> {
  const setLabel = (label: string, revertAfterMs = 1500) => {
    if (!btn) return;
    const original = btn.textContent;
    btn.textContent = label;
    if (revertAfterMs > 0) {
      window.setTimeout(() => {
        btn.textContent = original;
      }, revertAfterMs);
    }
  };

  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text });
      return;
    }
  } catch (err) {
    // AbortError = user cancelled the share sheet; treat as a no-op rather
    // than falling through to clipboard/prompt.
    if (err instanceof Error && err.name === "AbortError") return;
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      setLabel("Copied!");
      return;
    }
  } catch {
    // fall through to the prompt below
  }

  if (typeof window !== "undefined") {
    window.prompt("Copy this assessment:", text);
  }
}