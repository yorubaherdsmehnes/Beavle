// @ts-nocheck
import homesConstants from "@/config/constants/homes.json";
import {
  CURRENCIES,
  ABSORPTION_MAP,
  MIN_VIABLE_UTILIZATION,
  PORTFOLIO_CAPITAL_FLOOR_USD,
  PORTFOLIO_CAPITAL_MULTIPLE,
  NCID_INDICATORS,
  clamp,
  getIndicator,
  getPrj002,
  getCostOverrunHi,
  getDiscountRate,
  getHoldingPeriodYears,
  getOpexPerSqm,
  triangular,
  seededRng,
  hashStringToSeed,
  setNcidIndicatorsSource,
} from "./sharedUi";
import { fmtMoney } from "./exportOrchestration";

export function buildFundingSchedule(sim, district, capitalNgn) {
  const months = 24;
  const prj002 = getPrj002();
  const buildMonths = clamp(Math.round(prj002 ? prj002.nigeria : 18), 10, 20); // PRJ002 = real avg project duration
  const landCost = sim.landCost;
  const constructionSpend = sim.constructionCostBaseline;
  const smooth = (t) => t * t * (3 - 2 * t); // smoothstep, slow start, peak mid-build, tapered finish

  let cumSpend = 0;
  const spend = [];
  for (let m = 1; m <= months; m++) {
    let monthly = m === 1 ? landCost : 0;
    if (m <= buildMonths) {
      const t0 = (m - 1) / buildMonths,
        t1 = m / buildMonths;
      monthly += constructionSpend * (smooth(t1) - smooth(t0));
    }
    cumSpend += monthly;
    spend.push(cumSpend);
  }

  // Cash-in proxy is derived from this district's own simulated economics
  // (baseline cost + its P50 ROI), a weak district can't show healthy cash.
  const totalRevenue = sim.baselineCost * (1 + Math.max(sim.p50Roi, 0.02));
  const duringConstructionShare =
    { Fast: 0.7, Moderate: 0.5, Slow: 0.3 }[district.absorption] ?? 0.5;
  const startFrac =
    { Fast: 0.2, Moderate: 0.3, Slow: 0.45 }[district.absorption] ?? 0.3;
  const presaleStart = Math.max(2, Math.round(buildMonths * startFrac));
  const duringRevenue = totalRevenue * duringConstructionShare;
  const handoverRevenue = totalRevenue - duringRevenue;
  const handoverWindow = Math.min(4, months - buildMonths) || 1;

  let cumCash = 0;
  const cash = [];
  for (let m = 1; m <= months; m++) {
    let monthly = 0;
    if (m >= presaleStart && m <= buildMonths)
      monthly += duringRevenue / (buildMonths - presaleStart + 1);
    if (m > buildMonths && m <= buildMonths + handoverWindow)
      monthly += handoverRevenue / handoverWindow;
    cumCash += monthly;
    cash.push(capitalNgn + cumCash); // equity available from month 1, plus cumulative presale/handover inflow
  }

  const chartData = spend.map((s, i) => ({
    month: i + 1,
    spendM: Math.round(s / 1e6),
    cashM: Math.round(cash[i] / 1e6),
    exposureM: Math.round(Math.max(0, s - cash[i]) / 1e6),
  }));

  let peakGap = 0,
    peakMonth = 0,
    shortfallMonths = 0;
  spend.forEach((s, i) => {
    const gap = s - cash[i];
    if (gap > 0) shortfallMonths++;
    if (gap > peakGap) {
      peakGap = gap;
      peakMonth = i + 1;
    }
  });

  return {
    chartData,
    peakGap,
    peakMonth,
    shortfallMonths,
    months,
    buildMonths,
    presaleStart,
  };
}

// ---------- Capital inflow plan (30% at land purchase, rest spread) ----------
// Models how the investor's own capital is actually released, independent of
// the presale/rental cash flow above: 30% goes out at month 1 to fund the
// land purchase, and the remaining 70% is released in equal instalments
// across the following 23 months. This is a capital-call schedule, not a
// revenue projection, it feeds the drawdown/funding-gap chart below.
export const CAPITAL_INFLOW_MONTH1_SHARE = homesConstants.fundingSimulation.capitalInflowMonth1Share;

export function buildCapitalInflowPlan(capitalNgn, months = 24) {
  const month1 = capitalNgn * CAPITAL_INFLOW_MONTH1_SHARE;
  const remaining = capitalNgn - month1;
  const remainingMonths = months - 1;
  const perMonth = remaining / remainingMonths;
  const rows = [];
  let cum = 0;
  for (let m = 1; m <= months; m++) {
    const monthly = m === 1 ? month1 : perMonth;
    cum += monthly;
    rows.push({ month: m, monthly, cumulative: cum });
  }
  return rows;
}

// ---------- Sequential BOQ disbursement plan ----------
// Land is paid in full at month 1 (the land purchase). Whatever capital is
// left is split across four standard BOQ cost heads and released across the
// following 23 months on typical milestone curves:
//   - Building cost: the main construction spend, S-curve shaped (slow
//     start, peak mid-build, tapered finish).
//   - Professional fees & approvals: front-loaded, design, project
//     management and statutory approvals are mostly incurred early.
//   - External works: back-loaded, roads, drainage, landscaping and
//     perimeter works are typically the last BOQ items.
//   - Contingency: held as a steady reserve, drawn evenly across the window
//     rather than tied to any one milestone.
// These allocation shares and milestone shapes are typical/representative,
// not a site-specific building estimates, treat them as a planning
// starting point and replace with a real BOQ once one exists.
export const BOQ_ALLOCATION = homesConstants.fundingSimulation.boqAllocation;

// Returns `n` fractional weights (summing to 1) shaping how a total spend is
// released across `n` equal periods, per milestone shape:
//  "s-curve"     , slow start, peak mid-period, tapered finish
//  "front-loaded", heaviest early, tapering out
//  "back-loaded" , light early, heaviest late
//  "flat"        , evenly spread
export function boqWeights(n, shape) {
  // Steeper S-curve (smootherstep): tighter, more concentrated mid-build
  // peak than a standard smoothstep, less spend at the very start/end,
  // more of it crammed into the middle third of the build.
  const sCurve = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const frontLoaded = (t) => 2 * t - t * t;
  const backLoaded = (t) => t * t;
  const fn =
    shape === "s-curve"
      ? sCurve
      : shape === "front-loaded"
        ? frontLoaded
        : shape === "back-loaded"
          ? backLoaded
          : (t) => t;
  const weights = [];
  for (let i = 1; i <= n; i++) {
    const t0 = (i - 1) / n,
      t1 = i / n;
    weights.push(fn(t1) - fn(t0));
  }
  return weights;
}

// Land cost comes straight off the top of TOTAL PROJECT COST (sim.baselineCost
// -- the same figure shown to the user as "Money you'll need") at month 1; the
// remainder is split into the four BOQ heads above and disbursed over the
// following 23 months. Returns per-month rows plus the totals allocated to
// each head, so the UI can show both the schedule and the breakdown.
//
// IMPORTANT (cost reconciliation fix, see waves_cost_reconciliation_audit.md):
// This must be allocated against the district's actual computed project cost
// (sim.baselineCost), NOT the user's input capital (capitalNgn). Those are two
// different quantities -- baselineCost is "what this build costs", capitalNgn
// is "what capital the user says they have" -- and previously this function
// disbursed against capitalNgn, which meant "Money you'll need"
// (sim.baselineCost) and "Where the money goes" (sum of this function's
// output) were computed independently and only matched by coincidence,
// reproducing the Gwarinpa 215.8M-vs-430M mismatch for every district where
// the user's capital input differs from the district's actual cost.
export function buildBOQDisbursementPlan(sim, totalProjectCostNgn, months = 24) {
  const disbursementMonths = months - 1; // 23 months after the month-1 land purchase
  const landCost = Math.min(sim.landCost, totalProjectCostNgn);
  const remaining = Math.max(0, totalProjectCostNgn - landCost);

  const buildingTotal = remaining * BOQ_ALLOCATION.building;
  const feesTotal = remaining * BOQ_ALLOCATION.professionalFees;
  const externalTotal = remaining * BOQ_ALLOCATION.externalWorks;
  const contingencyTotal = remaining * BOQ_ALLOCATION.contingency;

  const buildingW = boqWeights(disbursementMonths, "s-curve");
  const feesW = boqWeights(disbursementMonths, "front-loaded");
  const externalW = boqWeights(disbursementMonths, "back-loaded");
  const contingencyW = boqWeights(disbursementMonths, "flat");

  const rows = [];
  let cum = 0;
  for (let m = 1; m <= months; m++) {
    let land = 0,
      building = 0,
      fees = 0,
      external = 0,
      contingency = 0;
    if (m === 1) {
      land = landCost;
    } else {
      const i = m - 2; // index into the 23-length weight arrays
      building = buildingTotal * buildingW[i];
      fees = feesTotal * feesW[i];
      external = externalTotal * externalW[i];
      contingency = contingencyTotal * contingencyW[i];
    }
    const monthly = land + building + fees + external + contingency;
    cum += monthly;
    rows.push({
      month: m,
      land,
      building,
      fees,
      external,
      contingency,
      monthly,
      cumulative: cum,
    });
  }
  return {
    rows,
    landCost,
    buildingTotal,
    feesTotal,
    externalTotal,
    contingencyTotal,
    remaining,
  };
}

// Combines the two plans above into the funding-gap view: cumulative capital
// inflow vs. cumulative BOQ disbursement, month by month, plus the peak gap
// (the largest point where disbursement has outrun inflow) and how many
// months carry a shortfall.
export function buildCapitalDrawdownPlan(sim, capitalNgn, months = 24) {
  // Cost reconciliation fix: disbursement is allocated against the district's
  // actual computed project cost (sim.baselineCost -- same number shown as
  // "Money you'll need"), not the user's input capital. This guarantees
  // sum(boq breakdown) === sim.baselineCost exactly, every time, for every
  // district -- closing the Gwarinpa-style mismatch at the source rather than
  // papering over it with a relabel.
  const totalProjectCostNgn = Number.isFinite(sim?.baselineCost)
    ? sim.baselineCost
    : capitalNgn; // defensive fallback only, should not occur in practice
  const boq = buildBOQDisbursementPlan(sim, totalProjectCostNgn, months);

  // Regression guard: sum(boq breakdown) must equal "Money you'll need"
  // exactly, every time. This is the invariant that broke in the original
  // Gwarinpa 215.8M-vs-430M mismatch. Cheap to check, dev-only, never throws
  // in production -- just surfaces a loud warning if the two ever diverge
  // again so it's caught before it reaches a report.
  if (process.env.NODE_ENV !== "production") {
    const boqSum =
      boq.landCost +
      boq.buildingTotal +
      boq.feesTotal +
      boq.externalTotal +
      boq.contingencyTotal;
    const drift = Math.abs(boqSum - totalProjectCostNgn);
    if (drift > 1) {
      console.warn(
        `[cost-reconciliation] BOQ breakdown (${boqSum}) does not match ` +
          `"Money you'll need" (${totalProjectCostNgn}), drift=${drift}. ` +
          `See waves_cost_reconciliation_audit.md.`,
      );
    }
  }

  const inflow = buildCapitalInflowPlan(capitalNgn, months);

  let peakGap = 0,
    peakMonth = 0,
    shortfallMonths = 0;
  const chartData = boq.rows.map((r, i) => {
    const gap = r.cumulative - inflow[i].cumulative;
    if (gap > 0) shortfallMonths++;
    if (gap > peakGap) {
      peakGap = gap;
      peakMonth = r.month;
    }
    return {
      month: r.month,
      inflowM: Math.round(inflow[i].cumulative / 1e6),
      disbursementM: Math.round(r.cumulative / 1e6),
      gapM: Math.round(Math.max(0, gap) / 1e6),
    };
  });

  return {
    chartData,
    boq,
    inflow,
    peakGap,
    peakMonth,
    shortfallMonths,
    months,
  };
}

export function deriveFundingStrategy(sim, funding, district, currency = "NGN") {
  const notes = [];
  if (funding.shortfallMonths > 0) {
    notes.push(
      `You'll need a loan or bridge financing of at least ${fmtMoney(funding.peakGap, currency)}, ready by month ${funding.peakMonth} of the 24-month plan.`,
    );
    notes.push(
      `Expect to need that extra money for ${funding.shortfallMonths} of the 24 months, plan for a longer-term loan, not a short overdraft.`,
    );
  } else {
    notes.push(
      "Your own capital covers every month of spending in the base case, you shouldn't need outside financing.",
    );
  }
  if (district.absorption === "Fast") {
    notes.push(
      "Homes here tend to sell quickly, so you can start collecting buyer deposits early in construction to reduce how much you need to borrow.",
    );
  } else if (district.absorption === "Slow") {
    notes.push(
      "Homes here tend to sell slowly, so don't count on buyer deposits to cover costs, plan to fund this mostly with your own money or a loan through to completion.",
    );
  } else {
    notes.push(
      "Homes here sell at a moderate pace, expect a mix of buyer deposits during construction and the rest collected once units are ready.",
    );
  }
  if (sim.overrunProbability > 0.3) {
    notes.push(
      `There's a ${(sim.overrunProbability * 100).toFixed(0)}% chance costs run higher than planned, keep extra money set aside on top of the financing above.`,
    );
  }
  return notes;
}

// ---------- Real NCID financial anchors for the Monte Carlo engine ----------
// These used to be plain module-level `const`s computed from getIndicator()
// at import time. That broke as soon as NCID data went live: this module
// evaluates once, at import, when NCID_INDICATORS is still the empty-array
// placeholder (see setNcidIndicatorsSource() above), so FIN002 etc. were
// permanently null/NaN no matter what real data arrived later via
// setNcidIndicatorsSource() inside the component body. Turned into getters
// that re-read NCID_INDICATORS on every call instead, so they always see
// whatever's current by the time runMonteCarlo/deriveFundingStrategy/the
// summary panel actually need them (i.e. during/after render, once the
// live indicators have been wired in), with conservative fallbacks so a
// still-empty NCID_INDICATORS (e.g. transiently on first paint) degrades
// gracefully instead of crashing.
export function isPortfolioEligible(capitalNgn, cheapestBaselineCost) {
  if (!Number.isFinite(cheapestBaselineCost) || cheapestBaselineCost <= 0) {
    return false;
  }
  const floorNgn = PORTFOLIO_CAPITAL_FLOOR_USD * CURRENCIES.USD.toNgn;
  return (
    capitalNgn >= cheapestBaselineCost * PORTFOLIO_CAPITAL_MULTIPLE &&
    capitalNgn >= floorNgn
  );
}

// Shared macro shocks: one draw per Monte Carlo iteration, reused across
// every candidate district in a portfolio run. This is what creates
// correlation between districts (they all get expensive/cheap builds and
// strong/weak absorption in the same simulated "year") without hand-picking
// a correlation matrix. Two independent shocks are generated: a cost-side
// shock (nudges build cost up/down citywide, e.g. cement/import price moves)
// and a demand-side shock (nudges yield/absorption up/down citywide, e.g.
// macro rate or FX moves). Each is a small multiplicative factor centered on 1.
export function generateMacroShocks(iterations, seed = 424242) {
  const rng = seededRng(seed);
  const costShocks = new Array(iterations);
  const demandShocks = new Array(iterations);
  for (let i = 0; i < iterations; i++) {
    // ±8% triangular swing on cost, ±10% on demand/yield — deliberately
    // narrower than the existing per-district triangular ranges, since this
    // is a shared overlay on top of (not a replacement for) district-level
    // variance.
    costShocks[i] = triangular(rng, 0.92, 1.0, 1.08);
    demandShocks[i] = triangular(rng, 0.9, 1.0, 1.1);
  }
  return { costShocks, demandShocks };
}

export function runMonteCarlo(
  districtId,
  district,
  derived,
  lsize,
  capital,
  iterations = 1000,
  sharedShocks = null, // { costShocks: number[], demandShocks: number[] } | null
) {
  const rng = seededRng(hashStringToSeed(districtId));

  // Capital-constrained sizing: the building is sized to what the budget can
  // actually fund, capped at the permitted FAR, never forced up to max
  // density regardless of capital. This is the core fix: previously GFA was
  // always lsize x FAR, which could force construction spend far beyond what
  // land savings could offset in cheaper, higher-FAR districts.
  const landCost = derived.landCost.value * lsize;
  const permittedGfa = lsize * derived.far.value;
  const fundsForConstruction = Math.max(0, capital - landCost);
  const maxAffordableGfa =
    fundsForConstruction / (derived.buildCost.value * 1.1);
  const gfa = clamp(maxAffordableGfa, 0, permittedGfa);
  const utilizationPct = permittedGfa > 0 ? gfa / permittedGfa : 0;
  const isCapitalConstrained = utilizationPct < 0.999;
  const fundingGapForFullFAR = isCapitalConstrained
    ? Math.max(
        0,
        permittedGfa * derived.buildCost.value * 1.1 + landCost - capital,
      )
    : 0;
  const meetsMinimumViability = utilizationPct >= MIN_VIABLE_UTILIZATION;

  const [rentYieldLo, rentYieldHi] = district.rentYield;
  const rentYieldMode = (rentYieldLo + rentYieldHi) / 2;

  let npvs = [],
    rois = [],
    overrunCount = 0,
    positiveNpvCount = 0,
    noiSamples = [];
  // Hoisted out of the loop below, these read live NCID data but don't
  // change per-iteration, no need to re-derive them 400x per district.
  const costOverrunHi = getCostOverrunHi();
  const opexPerSqm = getOpexPerSqm();
  const discountRate = getDiscountRate();
  const holdingPeriodYears = getHoldingPeriodYears();

  for (let i = 0; i < iterations; i++) {
    const buildCostSample = triangular(
      rng,
      derived.buildCost.value * 0.95,
      derived.buildCost.value,
      derived.buildCost.value * costOverrunHi,
    );
    const absRange = ABSORPTION_MAP[district.absorption];
    const absorptionSample = triangular(
      rng,
      absRange.lo,
      absRange.mode,
      absRange.hi,
    );
    const occLo = clamp(derived.occupancy.value - 0.1, 0.3, 0.95);
    const occHi = clamp(derived.occupancy.value + 0.05, occLo + 0.01, 0.97);
    const occupancySample = triangular(
      rng,
      occLo,
      derived.occupancy.value,
      occHi,
    );
    const yieldSample = triangular(
      rng,
      rentYieldLo / 100,
      rentYieldMode / 100,
      rentYieldHi / 100,
    );

    // Portfolio mode only: when sharedShocks is provided, every candidate
    // district in the same optimization run gets the same shock at the same
    // iteration index, which is what induces correlation between districts'
    // ROI series. Single-district calls (sharedShocks = null) are bit-for-bit
    // unchanged from before.
    const costShock = sharedShocks ? sharedShocks.costShocks[i] : 1;
    const demandShock = sharedShocks ? sharedShocks.demandShocks[i] : 1;
    const buildCostShocked = buildCostSample * costShock;
    const yieldShocked = yieldSample * demandShock;

    const constructionCost = gfa * buildCostShocked;
    const infraCost = constructionCost * 0.1;
    const totalCost = landCost + constructionCost + infraCost;

    const annualRevenue =
      gfa *
      district.saleSqmMid *
      yieldShocked *
      occupancySample *
      absorptionSample;
    const annualOpex = gfa * opexPerSqm * district.buildMult;
    const noi = annualRevenue - annualOpex;
    const exitValue = noi / Math.max(yieldShocked, 0.03);
    const npv =
      exitValue / Math.pow(1 + discountRate, holdingPeriodYears) - totalCost;
    const roi = (exitValue - totalCost) / totalCost;

    npvs.push(npv);
    rois.push(roi);
    noiSamples.push(noi);
    if (totalCost > capital) overrunCount++;
    if (npv > 0) positiveNpvCount++;
  }

  // Captured before sort: covariance pairing across districts relies on
  // iteration index i lining up (same shared shock -> same index -> same
  // simulated "year"), which sorting would destroy.
  const roiSeriesByIteration = rois.slice();

  npvs.sort((a, b) => a - b);
  rois.sort((a, b) => a - b);
  const p = (arr, q) => arr[Math.floor(q * (arr.length - 1))];
  const median = (arr) => p(arr, 0.5);

  const baselineCost = landCost + gfa * derived.buildCost.value * 1.1;
  const constructionCostBaseline = gfa * derived.buildCost.value * 1.1;

  return {
    gfa,
    permittedGfa,
    utilizationPct,
    isCapitalConstrained,
    fundingGapForFullFAR,
    p10Npv: p(npvs, 0.1),
    p50Npv: median(npvs),
    p90Npv: p(npvs, 0.9),
    p50Roi: median(rois),
    medianNoi: median(noiSamples),
    baselineCost,
    landCost,
    constructionCostBaseline,
    overrunProbability: overrunCount / iterations,
    positiveNpvProbability: positiveNpvCount / iterations,
    yieldOnCost: median(noiSamples) / baselineCost,
    eligible: landCost < capital && meetsMinimumViability,
    // Portfolio mode only: ROI series in original iteration order (not the
    // sorted `rois` used for percentiles above) so a future covariance step
    // can pair districts up index-for-index. Unused by the existing
    // single-district flow — safe to ignore, adds no behavior change there.
    roiSeries: roiSeriesByIteration,
  };
}

// ---------- Portfolio mode (Markowitz) — step 2: covariance + optimizer ----------
// Still not wired into the UI. This adds the two pieces the threshold gate
// and shared-shock change (above) were built for: a covariance matrix across
// candidate districts, and a long-only mean-variance optimizer over it.

// Sample covariance between two equal-length ROI series. Requires both
// series to come from runs sharing the same sharedShocks + iteration count
// (see generateMacroShocks / runMonteCarlo), otherwise index i in one series
// has no relationship to index i in the other and this number is meaningless.
export function covariance(seriesA, seriesB) {
  const n = seriesA.length;
  const meanA = seriesA.reduce((s, v) => s + v, 0) / n;
  const meanB = seriesB.reduce((s, v) => s + v, 0) / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (seriesA[i] - meanA) * (seriesB[i] - meanB);
  // Sample covariance (n-1 denominator); n is the MC iteration count (e.g.
  // 1000), so the n vs n-1 choice barely matters here, but n-1 is the
  // conventional unbiased estimator.
  return sum / (n - 1);
}

// Build the full N x N covariance matrix from each candidate's roiSeries.
// candidates: array of { id, sim } where sim.roiSeries came from a
// shared-shock run. Returns { ids, mu, cov } where mu[i] is candidate i's
// mean ROI and cov[i][j] is Cov(roi_i, roi_j).
export function buildCovarianceMatrix(candidates) {
  const ids = candidates.map((c) => c.id);
  const n = candidates.length;
  const mu = candidates.map((c) => {
    const s = c.sim.roiSeries;
    return s.reduce((sum, v) => sum + v, 0) / s.length;
  });
  const cov = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const cij = covariance(candidates[i].sim.roiSeries, candidates[j].sim.roiSeries);
      cov[i][j] = cij;
      cov[j][i] = cij;
    }
  }
  return { ids, mu, cov };
}

// ---------- Long-only mean-variance optimizer ----------
// Maximizes w'mu - riskAversion * w'Cov*w subject to sum(w) = 1, w_i >= 0.
// No off-the-shelf QP library is wired into this project, so this uses
// projected gradient ascent: take an ascent step on the unconstrained
// objective, then project back onto the simplex (weights sum to 1,
// nonnegative). This converges reliably for the small N (5-10 districts)
// portfolio mode deals with; it is not a general-purpose QP solver and
// shouldn't be reused for larger problems without revisiting.
//
// riskAversion: higher = more weight on avoiding variance, lower = more
// weight on chasing mean ROI. Call this multiple times across a range of
// riskAversion values to trace out an efficient frontier.
