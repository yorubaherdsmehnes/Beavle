// @ts-nocheck
// Part of the HomesEngine module split. Money/land formatting, ranking
// helpers, and the share-summary / PDF export builders.
import { CURRENCIES, T, formatLandSize, DENSITY_RULES } from "./sharedUi";
import { logHomesShare, logReportExport } from "@/lib/engine-session/client";
import { hardExcludeLowConfidence } from "./rankingAlgorithms";
import { buildWhatsAppNarrative } from "./districtNarrator";
import { buildAiPrompt, shareText } from "./shareTextBuilders";
import { fetchHomesPdfAd } from "../reports/fetchHomesPdfAd";

export function sanitizeForFileName(str) {
  return String(str)
    .replace(/[₦$€£]/g, "")
    .replace(/\./g, "-")
    .replace(/[^a-zA-Z0-9-]+/g, "");
}

export function buildDreExportFileName({ district, sim, displayCurrency, recommendedLandSizeSqm }) {
  const location = String(district?.name || "district").replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "");
  const cashAmount = sanitizeForFileName(fmtMoney(sim.baselineCost, displayCurrency));
  const landSize = `${Math.round(recommendedLandSizeSqm || 0)}sqm`;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${location}_${cashAmount}${displayCurrency}_${landSize}_${timestamp}.pdf`;
}

export function fmtMoney(n, currency = "NGN") {
  const c = CURRENCIES[currency] || CURRENCIES.NGN;
  const converted = n / c.toNgn;
  const sign = converted < 0 ? "-" : "";
  const abs = Math.abs(converted);
  const sym = c.symbol;
  if (abs >= 1e18) return "error";
  if (abs >= 1e15) return `${sign}${sym}${(abs / 1e15).toFixed(2)}Q`;
  if (abs >= 1e12) return `${sign}${sym}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(0)}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}
// Kept for the handful of internal/back-compat spots that genuinely want
// Naira regardless of what the user picked (e.g. raw JSON export payloads).
export function fmtNaira(n) {
  return fmtMoney(n, "NGN");
}

export const LABEL_COLORS = {
  Balanced: T.accent,
  Upside: T.green,
  Defensive: T.blue,
  "Max Build": T.purple,
  "Big Build": T.green,
  "Solid Build": T.blue,
  "Safest Bet": T.green,
  "Very Safe": T.blue,
  "Low Risk": T.accent,
  "Fastest Payback": T.amber,
  "Quick Payback": T.green,
  "Steady Payback": T.blue,
};

// ---------- Alternative ranking: prioritise building size over land cost ----------
// Same eligible pool (same land size + same capital) as the primary "Best Value"
// scenario, only the ranking priority changes. Instead of optimizing for the
// blended 8-indicator score (which rewards cheap land and capital headroom),
// this ranks districts by how much of the permitted building they let you
// actually build: highest % of permitted GFA used first, then largest
// absolute GFA as a tiebreaker. A district with pricier land but a much
// bigger buildable structure for the same budget/land size will outrank a
// cheaper-land district that only supports a smaller building.
export function rankByBuildingSize(scored) {
  const sorted = [...scored].sort((a, b) => {
    const utilDiff = b.sim.utilizationPct - a.sim.utilizationPct;
    if (Math.abs(utilDiff) > 0.005) return utilDiff;
    if (b.sim.gfa !== a.sim.gfa) return b.sim.gfa - a.sim.gfa;
    return b.score.overall - a.score.overall;
  });
  const labels = ["Max Build", "Big Build", "Solid Build"];
  return sorted.slice(0, 3).map((r, i) => ({ ...r, label: labels[i] }));
}

// ---------- Alternative ranking: peace of mind (lowest perceived risk) ----------
// Diaspora clients are financing a project they can't personally walk out to
// inspect, for that audience, "will I lose this money" usually outweighs
// "how much could I make." This ranks the same eligible pool by the safety
// side of the simulation: highest odds of a positive outcome, lowest odds of
// a budget overrun, and the smallest peak funding gap, i.e. the fewest,
// smallest surprises over the life of the project.
export function rankByPeaceOfMind(scored) {
  // Spec: Peace of Mind hard-excludes low-confidence districts (not a soft
  // weight like Best Value) -- a "safe" pick on bad data defeats the track's
  // purpose.
  const eligible = hardExcludeLowConfidence(scored);
  const sorted = [...eligible].sort((a, b) => {
    const downsideDiff =
      b.score.indicators["Safety Margin"] - a.score.indicators["Safety Margin"];
    if (Math.abs(downsideDiff) > 0.5) return downsideDiff;
    const overrunDiff = a.sim.overrunProbability - b.sim.overrunProbability;
    if (Math.abs(overrunDiff) > 0.005) return overrunDiff;
    return a.funding.peakGap - b.funding.peakGap;
  });
  const labels = ["Safest Bet", "Very Safe", "Low Risk"];
  return sorted.slice(0, 3).map((r, i) => ({ ...r, label: labels[i] }));
}

// ---------- Alternative ranking: fastest payback (soonest cash back) ----------
// A remote, hands-off investor typically wants to see money moving sooner
// rather than later, every extra month of exposure is a month of trusting a
// site they can't visit. This ranks by how quickly the project turns cash
// positive: faster-absorption markets first, then shorter build timelines,
// then the smallest peak funding gap to carry in the meantime.
export function rankByFastestPayback(scored) {
  const absorptionRank = { Fast: 0, Moderate: 1, Slow: 2 };
  const sorted = [...scored].sort((a, b) => {
    const absDiff =
      (absorptionRank[a.district.absorption] ?? 1) -
      (absorptionRank[b.district.absorption] ?? 1);
    if (absDiff !== 0) return absDiff;
    const buildDiff = a.funding.buildMonths - b.funding.buildMonths;
    if (buildDiff !== 0) return buildDiff;
    return a.funding.peakGap - b.funding.peakGap;
  });
  const labels = ["Fastest Payback", "Quick Payback", "Steady Payback"];
  return sorted.slice(0, 3).map((r, i) => ({ ...r, label: labels[i] }));
}

export const SCENARIO_OPTIONS = ["Base", "Fast", "Moderate", "Slow"];

// Turns a 0–100 score into a plain-English traffic-light so non-technical
// users don't have to interpret raw numbers.
export function scoreLight(v) {
  if (v >= 70) return { emoji: "🟢", label: "Strong", color: T.green };
  if (v >= 45) return { emoji: "🟡", label: "Fair", color: T.amber };
  return { emoji: "🔴", label: "Weak", color: T.red };
}

// Plain-English, WhatsApp/email-friendly summary, replaces the raw .json
// export, which was only readable by someone comfortable with JSON.
export function buildShareSummary({
  district,
  derived,
  sim,
  unitMix,
  funding,
  fundingStrategy,
  scenario,
  score,
  currency = "NGN",
}) {
  return buildAiPrompt({
    district,
    derived,
    sim,
    unitMix,
    funding,
    fundingStrategy,
    scenario,
    score,
    currency,
  });
}

// Share button handler, tries the native OS share sheet first (so on
// mobile, WaVES / ChatGPT / Notes / WhatsApp / whatever's installed shows
// up as a destination), falls back to clipboard, then a visible prompt as
// a last resort. See ./homesShare.ts for the fallback chain itself.
export async function shareSummary(
  {
    district,
    derived,
    sim,
    unitMix,
    funding,
    fundingStrategy,
    scenario,
    score,
    displayCurrency,
  },
  btn,
  userId,
) {
  // Shared text is the narrator's condensed, verdict-led WhatsApp message
  // (DistrictNarratorAgent, ./districtNarrator.ts) rather than the full
  // buildAiPrompt brief -- this button is specifically the WhatsApp/email
  // share action, and a short qualitative "should I move forward" readout
  // travels better over a share sheet than the full line-item brief.
  const narratorArgs = { district, derived, sim, unitMix, funding, fundingStrategy, scenario, score, currency: displayCurrency };
  const text = buildWhatsAppNarrative(narratorArgs);
  await shareText(
    text,
    `${district.name} \u2014 WaVES District Assessment`,
    btn,
  );

  // Audit log stores the full buildAiPrompt brief (not the condensed
  // share text) so the audit trail keeps the complete line-item numbers
  // even though the user's share sheet only saw the short verdict.
  // HOMES sits outside src/app/(app), so it never goes through
  // EngineActionsMenu's logging path the six real engines use. Page is
  // gated to signed-in users (src/app/homes/page.tsx), so userId is always
  // present here; still guard in case a caller ever changes that.
  // Fire-and-forget: the share sheet/clipboard action already completed.
  if (userId) {
    const auditText = buildAiPrompt(narratorArgs);
    void logHomesShare(
      userId,
      district.name,
      district.city ?? null,
      scenario ?? null,
      auditText,
    );
  }
}

export function exportAssessment({
  district,
  derived,
  sim,
  unitMix,
  funding,
  fundingStrategy,
  scenario,
}) {
  const payload = {
    generatedAt: new Date().toISOString(),
    district: district.name,
    city: district.city,
    scenario:
      scenario === "Base"
        ? `Base (${district.absorption})`
        : `Override: ${scenario} absorption`,
    derivedInputs: {
      landCostPerSqm: derived.landCost.value,
      buildCostPerSqm: derived.buildCost.value,
      occupancyPct: Math.round(derived.occupancy.value * 100),
      infraIndex: Math.round(derived.infra.value),
      far: derived.far.value,
      farSource: derived.far.source,
      maxFloorsAllowed: derived.floors.value,
      floorsSource: derived.floors.source,
    },
    feasibility: {
      gfaSqm: Math.round(sim.gfa),
      permittedGfaSqm: Math.round(sim.permittedGfa),
      utilizationPct: Math.round(sim.utilizationPct * 100),
      capitalNeeded: sim.baselineCost,
      p50Npv: sim.p50Npv,
      p10Npv: sim.p10Npv,
      p90Npv: sim.p90Npv,
      p50RoiPct: Math.round(sim.p50Roi * 1000) / 10,
      yieldOnCostPct: Math.round(sim.yieldOnCost * 1000) / 10,
      overrunRiskPct: Math.round(sim.overrunProbability * 100),
      positiveNpvProbabilityPct: Math.round(sim.positiveNpvProbability * 100),
    },
    suggestedUnitMix: {
      buildingType: unitMix.unitType.label,
      targetUnitSizeSqm: unitMix.unitType.sizeSqm,
      unitCount: unitMix.unitCount,
      parkingSpaces: unitMix.parkingSpaces,
      priceTier: unitMix.tier,
      floorsFundedByBudget: unitMix.floorsUsed,
      maxFloorsAllowed: unitMix.maxFloors,
    },
    fundingGap24Month: {
      peakGapNgn: funding.peakGap,
      peakMonth: funding.peakMonth,
      shortfallMonths: funding.shortfallMonths,
      buildMonths: funding.buildMonths,
      presaleStartMonth: funding.presaleStart,
      monthlySchedule: funding.chartData,
    },
    fundingStrategyNotes: fundingStrategy,
    disclaimer:
      "Financial assumptions anchored to the live NCID Console (see footer). FAR marked VERIFIED comes from DCID DENSITY_RULES; all other FAR values are Tier-Estimated and unverified \u2014 confirm with the relevant state planning authority before use in submissions.",
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${district.name.replace(/[^a-z0-9]+/gi, "_")}_assessment.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// PDF export goes through generateHomesCardReportPdf.ts, which redraws the
// on-screen district card + capital drawdown panel natively with pdf-lib
// (a "screenshot-alike" layout, not the generic brand-report layout the
// other four engines use). This wrapper just reshapes the JSX call site's
// state into that generator's argument shape. The export always uses the
// light palette, there is no dark-mode export option.
// Shapes one district's full args object for generateHomesCardReportPdf.
// Factored out of exportAssessmentPDF so the cluster batch export (see the
// "Download report (.pdf)" button under a selected cluster) can build the
// same per-district args and hand the whole array to
// generateHomesClusterReportPdf for ONE combined PDF/download, instead of
// duplicating this shaping logic per call site.
export function buildHomesCardReportArgs({
  district,
  derived,
  sim,
  unitMix,
  funding,
  fundingStrategy,
  scenario,
  score,
  rank,
  displayCurrency,
  recommendedLandSizeSqm,
  displayLandUnit,
  drawdownPlan,
  drawdownChartPng,
  boqDonutPng,
}) {
  return {
    district,
    rank,
    score,
    sim,
    recommendedLandLabel: formatLandSize(
      recommendedLandSizeSqm,
      displayLandUnit,
      district.city,
    ),
    unitMix,
    scenario,
    fmtMoneyValue: (n) => fmtMoney(n, displayCurrency),
    drawdown: {
      chartData: drawdownPlan.chartData ?? [],
      boq: drawdownPlan.boq,
      // Screenshots of the actual on-screen Recharts charts, captured by
      // chartCapture.ts right before this is called (single-district
      // export only -- see exportAssessmentPDF below). Undefined for the
      // cluster batch export, whose districts aren't mounted/expanded in
      // the DOM to capture from; generateHomesCardReportPdf.ts falls back
      // to its hand-drawn vector chart for whichever of these is missing.
      drawdownChartPng,
      boqDonutPng,
    },
    narrative:
      derived && funding
        ? { district, derived, sim, unitMix, funding, fundingStrategy: fundingStrategy ?? [], scenario, score, currency: displayCurrency }
        : undefined,
    fileName: buildDreExportFileName({ district, sim, displayCurrency, recommendedLandSizeSqm }),
  };
}

export async function exportAssessmentPDF({
  district,
  derived,
  sim,
  unitMix,
  funding,
  fundingStrategy,
  scenario,
  score,
  rank,
  displayCurrency,
  recommendedLandSizeSqm,
  displayLandUnit,
  drawdownPlan,
  drawdownChartPng,
  boqDonutPng,
  userId,
  isAdFree = true,
}) {
  const fileName = buildDreExportFileName({ district, sim, displayCurrency, recommendedLandSizeSqm });
  // pdf-lib is ~sizeable; load it only when a user actually exports,
  // instead of statically importing generateDistrictCardPdf.ts (and thus
  // pdf-lib) into every page that renders this module. Matches the pattern
  // already used for generateViabilityReportPdf / generateFundingGapReportPdf.
  const { generateHomesCardReportPdf } = await import("../reports/generateDistrictCardPdf");
  const adCreative = isAdFree ? null : await fetchHomesPdfAd();
  await generateHomesCardReportPdf({
    ...buildHomesCardReportArgs({
      district,
      derived,
      sim,
      unitMix,
      funding,
      fundingStrategy,
      scenario,
      score,
      rank,
      displayCurrency,
      recommendedLandSizeSqm,
      displayLandUnit,
      drawdownPlan,
      drawdownChartPng,
      boqDonutPng,
    }),
    adCreative,
  });

  // Audit log, same reasoning as shareSummary()'s logHomesShare call
  // above: HOMES never goes through EngineActionsMenu's logReportExport
  // path, so this wrapper logs it directly. Fire-and-forget, the file's
  // already downloaded by the time this resolves.
  if (userId) {
    void logReportExport(userId, "homes", fileName, {
      compliance: null,
      viability: null,
      risk: null,
      funding: null,
      // Not one of the four typed keys above (this file is @ts-nocheck,
      // and ReportExportPayload's fields are all `unknown` anyway), kept
      // here so the audit row captures which district/scenario/rank the
      // PDF actually covered, same "store what was actually there"
      // approach engine_report_exports already uses for the other four
      // engines' payload column.
      homes: {
        district: district.name,
        city: district.city,
        scenario,
        rank,
        score,
      },
    });
  }
}

// ============================================================
// UX-only additions: toast system + multi-phase processing UI.
// None of this touches the scoring/simulation engine above, it only
// wraps presentation of existing derived state.
// ============================================================