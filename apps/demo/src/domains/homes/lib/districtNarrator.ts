"use client";

// src/domains/homes/districtNarrator.ts
//
// DistrictNarratorAgent
//
// Deterministic engines compute. This agent only narrates.
//
// Converts a district assessment (the same shape homesShare.ts's
// buildAiPrompt takes -- District/DerivedInputs/SimResult/UnitMix/Funding)
// into:
// - A prose PDF narrative ("the honest take")
// - A condensed WhatsApp message with a qualitative verdict
//
// No financial figures are invented here. Values are read from the
// supplied args and formatted for readability. The one new piece this
// adds beyond what homesShare.ts already does is classifyDeal(): a
// strong/marginal/losing/uncertain bucket, driven by ROI + odds of a
// positive NPV, that nothing else in the codebase currently computes.
//
// NOTE: sim.p50Roi / sim.yieldOnCost / sim.overrunProbability /
// sim.positiveNpvProbability are fractions (0-1), matching SimResult in
// homesShare.ts -- NOT already-scaled percentages. Every read of them below
// multiplies by 100 at the point of use.

import type {
  BuildAiPromptArgs,
} from "./shareTextBuilders";
// RATES_FROM_NGN/CurrencyCode come from the shared currency lib.
// CURRENCIES itself isn't exported by
// either currency lib at all -- it's a HOMES-specific table built from
// RATES_FROM_NGN inside homesEngineCore.ts, so it has to come from there.
import { RATES_FROM_NGN, type CurrencyCode } from "@/lib/currency";
import { CURRENCIES } from "./sharedUi";
import { describeStoreys, type StoreysResult } from "@/domains/homes/lib/storeys";

// ---------- Formatting helpers ----------

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const fmtNumber = (value: unknown, decimals = 1): string => {
  if (!isFiniteNumber(value)) return "N/A";
  return value.toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
};

// Every raw financial value flowing through this file is stored in Naira
// (same convention as the rest of the engine). These two helpers used to
// hardcode a ₦ prefix and ignore whatever display currency the user had
// picked -- that's why the narrative page always showed Naira even when
// page 1 was showing USD/EUR/GBP. They now take the display currency,
// convert using the same shared RATES_FROM_NGN table HOMES's card page and
// the simulator both read from, and -- when the currency isn't Naira --
// append the original Naira figure in brackets so nothing is lost, e.g.
// "$9.2K (₦12.4M)".
function convertFromNgn(value: number, currency: CurrencyCode): number {
  const rate = RATES_FROM_NGN[currency] ?? RATES_FROM_NGN.NGN;
  return value * rate;
}

function nairaAside(value: number, currency: CurrencyCode): string {
  if (currency === "NGN") return "";
  return ` (${fmtNaira(value, "NGN")})`;
}

const fmtNaira = (value: unknown, currency: CurrencyCode = "NGN"): string => {
  if (!isFiniteNumber(value)) return "N/A";
  const sym = CURRENCIES[currency]?.symbol ?? CURRENCIES.NGN.symbol;
  const converted = convertFromNgn(value, currency);
  const amount = Math.abs(converted).toLocaleString("en-NG", {
    maximumFractionDigits: 1,
  });
  return `${sym}${amount}${value < 0 ? " (loss)" : ""}${nairaAside(value, currency)}`;
};

const fmtNairaShort = (value: unknown, currency: CurrencyCode = "NGN"): string => {
  if (!isFiniteNumber(value)) return "N/A";
  const sym = CURRENCIES[currency]?.symbol ?? CURRENCIES.NGN.symbol;
  const converted = convertFromNgn(value, currency);
  const abs = Math.abs(converted);
  const sign = value < 0 ? "-" : "";
  let short: string;
  if (abs >= 1_000_000_000) short = `${sign}${sym}${(abs / 1_000_000_000).toFixed(1)}B`;
  else if (abs >= 1_000_000) short = `${sign}${sym}${(abs / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) short = `${sign}${sym}${Math.round(abs / 1_000)}K`;
  else short = `${sign}${sym}${fmtNumber(abs, 0)}`;
  return `${short}${nairaAside(value, currency)}`;
};

// `fraction` is a 0-1 value (e.g. sim.p50Roi), scaled to a percentage here.
const fmtPercentFromFraction = (fraction: unknown, decimals = 1): string =>
  isFiniteNumber(fraction) ? `${fmtNumber(fraction * 100, decimals)}%` : "N/A";

// ---------- Deal verdict ----------

export type DealVerdict = "strong" | "marginal" | "losing" | "uncertain";

export function classifyDeal(sim: BuildAiPromptArgs["sim"]): DealVerdict {
  const roiPct = isFiniteNumber(sim.p50Roi) ? sim.p50Roi * 100 : NaN;
  const chancePct = isFiniteNumber(sim.positiveNpvProbability)
    ? sim.positiveNpvProbability * 100
    : NaN;

  if (roiPct >= 15 && chancePct >= 70) return "strong";
  if (roiPct >= 0 && chancePct >= 50) return "marginal";
  if (roiPct < 0 && chancePct < 30) return "losing";
  return "uncertain";
}

const VERDICT_COPY: Record<DealVerdict, string> = {
  strong: "this deal looks financially attractive in the base case.",
  marginal: "this deal is borderline — it could work, but the margins are thin.",
  losing: "this deal loses money in the base case.",
  uncertain:
    "this deal is uncertain — the available indicators do not point clearly either way.",
};

// A zero-width, unprintable marker prefixed onto the one paragraph in the
// narrative that should render as a bold, prominent callout instead of
// regular body text -- currently the "You're looking at building N units
// ... All-in, you'd need roughly X to get it built" line, which is the
// single most load-bearing figure on the page. generateHomesCardReportPdf.ts
// strips this marker before drawing and switches that paragraph to a
// bold font, larger size, and a highlight box so it can't be missed.
// Exported so the PDF generator (a different file) can recognize it
// without the two files having to agree on paragraph position/index,
// which would silently break if this function's copy ever gets reordered.
export const NARRATIVE_HIGHLIGHT_MARKER = "\u0000HL\u0000";

// ---------- PDF narrative ----------

// Internal tier ids stay "affordable" / "mid" / "luxury" (they drive
// UNIT_TYPES filtering in HomesEngine.tsx). This only relabels tier ids into
// plain English for PDF narration copy -- it's display-only, not a data change.
const TIER_DISPLAY_LABEL: Record<string, string> = {
  affordable: "affordable",
  mid: "standard",
  luxury: "luxury",
};

export function buildPdfNarrative(args: BuildAiPromptArgs): string {
  const { district, derived, sim, unitMix, funding, fundingStrategy = [] } = args;
  const currency: CurrencyCode = (args.currency as CurrencyCode) || "NGN";
  const verdict = classifyDeal(sim);
  const tierLabel = TIER_DISPLAY_LABEL[unitMix.tier] ?? unitMix.tier;

  const hasAreaData = isFiniteNumber(sim.gfa) && isFiniteNumber(sim.permittedGfa) && sim.permittedGfa > 0;
  const utilisationPct = hasAreaData ? Math.round((sim.gfa / sim.permittedGfa) * 100) : null;
  const densityFlag = utilisationPct !== null && utilisationPct < 80;

  const unitLabel = `${(unitMix.unitType.label || "unit").toLowerCase()}${unitMix.unitCount === 1 ? "" : "s"}`;

  const lines: string[] = [];

  lines.push(`${district.name}, ${district.city} — the honest take`);
  lines.push("");

  lines.push(
    `${NARRATIVE_HIGHLIGHT_MARKER}You're looking at building ${unitMix.unitCount} units of a ${unitLabel} ` +
      `(${fmtNumber(unitMix.unitType.sizeSqm, 1)} sqm each), a ${tierLabel}-tier house for this district. ` +
      `All-in, you'd need roughly ${fmtNairaShort(sim.baselineCost, currency)} to get it built.`
  );
  lines.push("");

  lines.push(
    `The bottom line: ${VERDICT_COPY[verdict]} ` +
      `Projected return is ${fmtPercentFromFraction(sim.p50Roi)}, with a ` +
      `${fmtPercentFromFraction(sim.positiveNpvProbability)} modeled chance of a positive NPV. ` +
      `Rental yield is ${fmtPercentFromFraction(sim.yieldOnCost)} against build cost.`
  );
  lines.push("");

  lines.push("Why the numbers look this way:");
  lines.push(
    `- Land runs about ${fmtNaira(derived.landCost.value, currency)}/sqm; ` +
      `building costs about ${fmtNaira(derived.buildCost.value, currency)}/sqm.`
  );

  if (densityFlag) {
    lines.push(
      `- You're using approximately ${utilisationPct}% of the permitted ` +
        `development area (${fmtNumber(sim.gfa, 1)} of ${fmtNumber(sim.permittedGfa, 1)} sqm), ` +
        `leaving density on the table.`
    );
  } else if (utilisationPct !== null) {
    lines.push(`- You're using approximately ${utilisationPct}% of the permitted development area.`);
  }

  lines.push(`- The modeled probability of construction-cost overruns is ${fmtPercentFromFraction(sim.overrunProbability)}.`);

  // FIXED: no blank line before this bullet. splitNarrative() (in
  // generateHomesCardReportPdf.ts) groups a header + its "- " bullets into
  // one paragraph ONLY when nothing separates them; a lines.push("") in
  // between breaks the group and the bullet renders as its own floating,
  // header-less paragraph instead of staying under "Why the numbers look
  // this way:". That's what silently swallowed the previous "move" -- it
  // relocated the *source* of the blank line but kept the break itself, so
  // the caveat kept rendering as an orphan bullet in the same visual spot.
  // Appending it directly (no lines.push("") first) keeps it inside the
  // "Why the numbers look this way" section, right under the bullets it's
  // actually qualifying, and off the funding section entirely.
  if (derived.far.source && derived.far.source !== "VERIFIED") {
    lines.push(
      "- FAR and/or floor-count inputs are unverified estimates. Confirm them " +
        "with the relevant state planning authority before using this in a formal submission."
    );
  }

  lines.push("");
  lines.push("Funding picture:");

  const peakGap = isFiniteNumber(funding.peakGap) ? funding.peakGap : 0;
  if (peakGap <= 0) {
    lines.push("- Your own capital should cover the modeled build without a funding gap.");
  } else {
    lines.push(
      `- Peak funding gap is ${fmtNairaShort(peakGap, currency)} around month ${funding.peakMonth ?? "N/A"}; ` +
        `plan financing around that window.`
    );
  }

  if (isFiniteNumber(funding.presaleStart)) {
    lines.push(
      `- Presale can realistically start around month ${funding.presaleStart}, ` +
        `which may shorten how long your own cash is exposed.`
    );
  }

  if (fundingStrategy.length) {
    lines.push("");
    lines.push("How to fund it:");
    fundingStrategy.forEach((note) => lines.push(`- ${note}`));
  }

  return lines.join("\n");
}

// ---------- WhatsApp narrative ----------

export function buildWhatsAppNarrative(args: BuildAiPromptArgs): string {
  const { district, sim, unitMix } = args;
  const currency: CurrencyCode = (args.currency as CurrencyCode) || "NGN";
  const verdict = classifyDeal(sim);

  const verdictMessage: Record<DealVerdict, string> = {
    strong: "✅ Numbers support moving forward on this plan.",
    marginal: "⚠️ Borderline deal — proceed carefully because margins are thin.",
    losing: "🔴 Numbers say this specific plan loses money — don't build as-is.",
    uncertain: "🟡 The numbers are inconclusive — investigate further before committing.",
  };
  const verdictEmoji: Record<DealVerdict, string> = {
    strong: "✅",
    marginal: "⚠️",
    losing: "🔴",
    uncertain: "🟡",
  };

  const lines: string[] = [];

  lines.push(`*${district.name}, ${district.city}* — WaVES District Check ${verdictEmoji[verdict]}`);
  lines.push(
    `${unitMix.unitCount}x ${unitMix.unitType.label} (${fmtNumber(unitMix.unitType.sizeSqm, 1)} sqm) · ` +
      `Capital needed: ${fmtNairaShort(sim.baselineCost, currency)}`
  );
  lines.push("");
  lines.push(
    `ROI (P50): *${fmtPercentFromFraction(sim.p50Roi)}* | ` +
      `Yield: ${fmtPercentFromFraction(sim.yieldOnCost)} | ` +
      `Overrun risk: ${fmtPercentFromFraction(sim.overrunProbability)}`
  );
  lines.push(`Chance of positive NPV: ${fmtPercentFromFraction(sim.positiveNpvProbability)}`);
  lines.push("");
  lines.push(verdictMessage[verdict]);

  if (args.derived.far.source && args.derived.far.source !== "VERIFIED") {
    lines.push("_FAR/floor inputs are unverified estimates — confirm with the planning authority._");
  }

  lines.push("");
  lines.push("Reply *DETAILS* for the full breakdown, or *TRY* to test a different plot size / unit mix.");

  return lines.join("\n");
}

// ---------- Public entry point ----------

// ---------- Five-track narration (engine11-ranking-tracks-spec.md) ----------
//
// "DistrictNarratorAgent takes a `track` param and reframes language only --
// it never invents a figure." Every number below is read from the ranked
// result object produced by HomesEngine.tsx (rankByBuildingSize,
// rankByPeaceOfMind, rankByFastestPayback, the scoreDistrict-based "Best
// Value" list, or rankByRentalIncome from homesRankingTracks.ts) -- nothing
// here recomputes a score.

export type RankingTrack =
  | "bestValue"
  | "biggerBuilding"
  | "fastestPayout"
  | "peaceOfMind"
  | "rentalIncomeVsCost";

// Loosely typed to match the ranked-result shape HomesEngine.tsx already
// produces for each track (same @ts-nocheck posture as homesRankingTracks.ts
// and HomesEngine.tsx itself).
export interface TrackNarrationInput {
  district: any;
  sim: any;
  funding?: any;
  drawdownPlan?: any;
  storeys?: StoreysResult;
  _rentalYield?: {
    yieldRatio: number;
    annualRentNaira: number;
    monthlyRentNaira: number;
    paybackYears: number;
    isProxy: boolean;
  };
  isProxy?: boolean;
  caveat?: string | null;
  isLowConfidence?: boolean;
}

const FASTEST_PAYOUT_CAVEAT =
  "we're estimating this from unit count, not real sales data, so treat it as a rough guide, not a promise.";
const RENTAL_CAVEAT =
  "we're estimating the rent, not pulling it from real listings yet, so this could shift once we have better numbers.";

/** Narrates a single track for a single district. Client-facing register:
 * plain, short, conversational -- no jargon, caveat only where the input is
 * a proxy (per spec: Best Value and Peace of Mind get none, their inputs are
 * calibrated; Fastest Payout and Rental Income vs Cost get one whenever the
 * underlying figure is an estimate rather than real data). */
export function narrateTrack(
  input: TrackNarrationInput,
  track: RankingTrack,
  currency: CurrencyCode = "NGN",
): string {
  const { district, sim } = input;

  switch (track) {
    case "bestValue": {
      const parts = [`${district.name} is a solid pick.`];
      parts.push(
        `Projected return is ${fmtPercentFromFraction(sim?.p50Roi)}, and the modeled risk is manageable.`,
      );
      if (!input.isLowConfidence) {
        parts.push("And we trust the land price here — it's been checked.");
      } else {
        parts.push(
          "Heads up: the land price here is on the lower-confidence tier, so treat the numbers as a starting point rather than final.",
        );
      }
      return parts.join(" ");
    }

    case "biggerBuilding": {
      const gfa = isFiniteNumber(sim?.gfa) ? Math.round(sim.gfa) : null;
      const storeyPhrase = input.storeys ? describeStoreys(input.storeys) : null;
      const parts = [
        gfa != null
          ? `You can build big here — up to ${fmtNumber(gfa, 0)} sqm on your budget.`
          : `${district.name} lets you build a large development on your budget.`,
      ];
      if (storeyPhrase) {
        parts.push(
          `On your budget, that's ${storeyPhrase}${
            input.storeys?.cappedBy === "legalHeight"
              ? " — that's the legal ceiling here, not a budget constraint."
              : "."
          }`,
        );
      }
      return parts.join(" ");
    }

    case "fastestPayout": {
      const months =
        isFiniteNumber(input.funding?.buildMonths) && isFiniteNumber(input.funding?.sellOutMonths)
          ? Math.round(input.funding.buildMonths + input.funding.sellOutMonths)
          : isFiniteNumber(input.funding?.buildMonths)
            ? Math.round(input.funding.buildMonths)
            : null;
      const base =
        months != null
          ? `This should move fast — sold and finished in about ${months} months.`
          : `${district.name} is one of the quicker-moving districts in the areas we compared.`;
      return `${base} Heads up: ${FASTEST_PAYOUT_CAVEAT}`;
    }

    case "peaceOfMind": {
      const parts = [`This is one of the safer bets on the list.`];
      parts.push(
        `Low risk, and the land price here has been verified.`,
      );
      parts.push("Nothing looks off with the paperwork either.");
      return parts.join(" ");
    }

    case "rentalIncomeVsCost": {
      const y = input._rentalYield;
      if (!y) return `Rental figures aren't available yet for ${district.name}.`;
      const annual = fmtNairaShort(y.annualRentNaira, currency);
      const payback = Number.isFinite(y.paybackYears) ? y.paybackYears.toFixed(0) : "N/A";
      const base = `Rent here could bring in about ${annual} a year, and the property pays for itself in about ${payback} years.`;
      return y.isProxy ? `${base} Heads up: ${RENTAL_CAVEAT}` : base;
    }

    default:
      return "";
  }
}

/** Presentation Mode (spec decision): narrator does not dump all five
 * tracks by default. Single-track mode is standard -- the user selects one
 * primary track, narrator returns that framing only -- EXCEPT Rental Income
 * vs Cost, which always renders alongside whichever primary track was
 * picked, deduped if the user picked Rental directly. Output is always 1 or
 * 2 narration blocks, never all five, never fewer than the mandatory pair
 * when a resale track is selected. */
export function getTrackNarration(
  primaryTrackResult: TrackNarrationInput,
  selectedTrack: RankingTrack,
  rentalTrackResult: TrackNarrationInput = primaryTrackResult,
  currency: CurrencyCode = "NGN",
): { track: RankingTrack; text: string }[] {
  const tracks: RankingTrack[] = [selectedTrack, "rentalIncomeVsCost"];
  const deduped = [...new Set(tracks)];
  return deduped.map((t) => ({
    track: t,
    text: narrateTrack(
      t === "rentalIncomeVsCost" ? rentalTrackResult : primaryTrackResult,
      t,
      currency,
    ),
  }));
}

export function narrateDistrictAssessment(
  args: BuildAiPromptArgs,
  channel: "pdf" | "whatsapp" | "both" = "both"
): { pdf?: string; whatsapp?: string } {
  if (!["pdf", "whatsapp", "both"].includes(channel)) {
    throw new Error(`Invalid channel "${channel}". Use "pdf", "whatsapp", or "both".`);
  }

  const output: { pdf?: string; whatsapp?: string } = {};
  if (channel === "pdf" || channel === "both") output.pdf = buildPdfNarrative(args);
  if (channel === "whatsapp" || channel === "both") output.whatsapp = buildWhatsAppNarrative(args);
  return output;
}
