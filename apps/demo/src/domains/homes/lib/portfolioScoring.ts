// @ts-nocheck
import { LITE } from "@/config/lite";
import homesConstants from "@/config/constants/homes.json";
import { CURRENCIES, ABSORPTION_MAP, DENSITY_RULES, clamp } from "./sharedUi";
import {
  buildCovarianceMatrix,
  covariance,
  generateMacroShocks,
  isPortfolioEligible,
  runMonteCarlo,
} from "./fundingSimulation";
import { isLowConfidence, softPenalizeLowConfidence } from "./rankingAlgorithms";

export function projectToSimplex(v) {
  // Standard simplex projection (Wang & Carreira-Perpinan style): sort
  // descending, find the threshold that makes the shifted, clipped vector
  // sum to 1.
  const n = v.length;
  const u = [...v].sort((a, b) => b - a);
  let cumsum = 0;
  let rho = -1;
  let theta = 0;
  for (let i = 0; i < n; i++) {
    cumsum += u[i];
    const t = (cumsum - 1) / (i + 1);
    if (u[i] - t > 0) {
      rho = i;
      theta = t;
    }
  }
  return v.map((vi) => Math.max(vi - theta, 0));
}

export function optimizePortfolioWeights(mu, cov, riskAversion, iterations = 1000) {
  const n = mu.length;
  let w = new Array(n).fill(1 / n); // start at equal weight
  // Step size small enough to be stable across the ROI scales this project
  // uses (rois are fractions like 0.15-0.6, so covariance entries are small).
  const stepSize = 0.05;
  for (let iter = 0; iter < iterations; iter++) {
    // gradient of (w'mu - riskAversion * w'Cov*w) wrt w:
    //   mu - 2 * riskAversion * Cov*w
    const covW = cov.map((row) => row.reduce((s, c, j) => s + c * w[j], 0));
    const grad = mu.map((m, i) => m - 2 * riskAversion * covW[i]);
    w = w.map((wi, i) => wi + stepSize * grad[i]);
    w = projectToSimplex(w);
  }
  return w;
}

export function portfolioExpectedReturn(w, mu) {
  return w.reduce((s, wi, i) => s + wi * mu[i], 0);
}

export function portfolioVariance(w, cov) {
  let v = 0;
  for (let i = 0; i < w.length; i++) {
    for (let j = 0; j < w.length; j++) {
      v += w[i] * w[j] * cov[i][j];
    }
  }
  return v;
}

// Default risk-aversion multipliers used to trace a small efficient frontier
// (low -> aggressive/upside-chasing, high -> conservative/variance-averse).
// These are relative multipliers, not absolute riskAversion values -- the
// right absolute scale depends on how large the ROI covariances actually are
// for a given capital/city combo, which varies. deriveRiskAversionScale
// below picks an absolute base from the candidate pool's own variance so
// these multipliers reliably spread the frontier instead of collapsing to
// one corner of the simplex (as flat hardcoded values did in testing).
export const PORTFOLIO_RISK_AVERSION_MULTIPLIERS = homesConstants.portfolioScoring.riskAversionMultipliers;

// ---------- Hard district-count caps per risk tier ----------
// The continuous optimizer above (projected gradient ascent on the simplex)
// naturally tends toward more concentrated weights as riskAversion drops and
// more spread-out weights as it rises, but that's a soft tendency, not a
// guaranteed count — nothing stops "aggressive" landing on 2 districts or
// "conservative" landing on 6. Product requirement is a hard cap: aggressive
// = exactly 1 district, balanced = 2-3 (3 unless the 3rd-ranked district's
// weight is negligible, see TIER_MIN_TAIL_WEIGHT below, in which case fall
// back to 2), conservative = 4-5 (5 unless the 5th-ranked district's weight
// is negligible, in which case fall back to 4).
export const PORTFOLIO_TIER_MAX_DISTRICTS = homesConstants.portfolioScoring.tierMaxDistricts;
// Below this weight share, the tier's extra slot (3rd for balanced, 5th for
// conservative) isn't a meaningful allocation, it's noise from the
// optimizer — drop to the tier's lower bound instead. Only tiers with a
// range (balanced, conservative) have an entry here; aggressive is always
// exactly 1 district, so there's nothing to drop.
export const TIER_MIN_TAIL_WEIGHT = homesConstants.portfolioScoring.tierMinTailWeight;

// Re-optimizes weights restricted to a fixed subset of candidate indices
// (rather than just zeroing out the tail of an unconstrained solve, which
// would leave weights that don't rebalance across the kept districts).
// Returns a full-length weight array (zeros for excluded districts).
export function reoptimizeOnSubset(mu, cov, riskAversion, indices) {
  const n = mu.length;
  if (indices.length === 1) {
    // Single-district tier: no optimization needed, that one district gets
    // 100% of capital.
    const w = new Array(n).fill(0);
    w[indices[0]] = 1;
    return w;
  }
  const subMu = indices.map((i) => mu[i]);
  const subCov = indices.map((i) => indices.map((j) => cov[i][j]));
  const subW = optimizePortfolioWeights(subMu, subCov, riskAversion);
  const w = new Array(n).fill(0);
  indices.forEach((idx, k) => {
    w[idx] = subW[k];
  });
  return w;
}

// Applies the hard per-tier district-count cap to an unconstrained solve.
// Picks the top districts by unconstrained weight, then re-optimizes just
// among those so the kept weights actually sum to 1 on their own (rather
// than truncating and leaving weight "missing"). Balanced and conservative
// both get the negligible-tail check described above (3->2 for balanced,
// 5->4 for conservative); aggressive has no range to check.
export function capWeightsToTierCount(mu, cov, riskAversion, unconstrainedW, label) {
  const n = mu.length;
  const maxCount = Math.min(
    PORTFOLIO_TIER_MAX_DISTRICTS[label] ?? n,
    n,
  );
  const rankedIndices = unconstrainedW
    .map((w, i) => ({ i, w }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.i);

  let indices = rankedIndices.slice(0, maxCount);

  const minTailWeight = TIER_MIN_TAIL_WEIGHT[label];
  if (minTailWeight != null && indices.length === maxCount && maxCount > 1) {
    const probe = reoptimizeOnSubset(mu, cov, riskAversion, indices);
    const lastIdx = indices[indices.length - 1];
    if (probe[lastIdx] < minTailWeight) {
      indices = indices.slice(0, maxCount - 1);
    }
  }

  return reoptimizeOnSubset(mu, cov, riskAversion, indices);
}

// Picks an absolute risk-aversion base such that, for the *most volatile*
// candidate district, 2 * base * variance is roughly on the same order as
// that district's own mean ROI. That's the point where the optimizer's
// variance penalty starts meaningfully competing with the return term --
// below it, variance is negligible and every risk level collapses to
// all-in-on-highest-mean; well above it, everything collapses to
// min-variance regardless of return. Centering the multipliers around this
// point is what makes aggressive/balanced/conservative actually differ.
export function deriveRiskAversionScale(mu, cov) {
  const n = mu.length;
  let maxVar = 0,
    maxVarMu = 0;
  for (let i = 0; i < n; i++) {
    if (cov[i][i] > maxVar) {
      maxVar = cov[i][i];
      maxVarMu = Math.abs(mu[i]);
    }
  }
  if (maxVar <= 0) return 1; // degenerate (no variance) — value won't matter
  return maxVarMu / (2 * maxVar);
}

// ---------- Cluster group options (alternate district groupings) ----------
// The single frontier weight vector per tier (see PORTFOLIO_TIER_MAX_DISTRICTS
// above) is only ONE way to spread capital across that many districts. The
// "Best Location/Capital Ranked" panel wants several alternative CLUSTER
// GROUPS to choose from -- e.g. under Balanced, not just "the" 2-3 district
// split, but several plausible 2-3 district combinations, ranked, each one
// fully re-optimized so its own weights still sum to 100% of capital.
// Aggressive stays single-district (see req #1) so it gets no cluster list.
export const CLUSTER_SIZE_RANGE = homesConstants.portfolioScoring.clusterSizeRange;
export const CLUSTER_MIN_OPTIONS = homesConstants.portfolioScoring.clusterMinOptions;
// Cap how many top-scored candidates feed the combinatorial search --
// C(8,4) = 70 is already plenty of raw combinations without the cost of
// re-optimizing (and generating) hundreds of subsets on every capital edit.
export const CLUSTER_CANDIDATE_POOL = homesConstants.portfolioScoring.clusterCandidatePool;

export function combinationsOfSize(arr, size) {
  const out = [];
  function helper(start, combo) {
    if (combo.length === size) {
      out.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      helper(i + 1, combo);
      combo.pop();
    }
  }
  helper(0, []);
  return out;
}

// Enumerates every district combination in the tier's size range, re-solves
// the Markowitz weights restricted to each combination (so weights on the
// kept districts always sum to 1 -- capital is fully utilised, req #2), and
// ranks combinations by mean-variance objective (same risk-aversion the
// tier's main frontier point uses, so the ranking is consistent with the
// active tab). Always returns at least CLUSTER_MIN_OPTIONS entries when that
// many combinations exist for the given sizes.
export function generateClusterOptions(ids, mu, cov, riskAversion, capitalNgn, label, unconstrainedW) {
  const sizeRange = CLUSTER_SIZE_RANGE[label];
  if (!sizeRange) return null;
  const n = mu.length;
  const poolSize = Math.min(CLUSTER_CANDIDATE_POOL, n);
  // Restrict combinatorial search to the top-scored candidates by the SAME
  // unconstrained optimizer weight the main frontier subset (see
  // capWeightsToTierCount) is ranked and picked from -- not raw mean ROI.
  // Ranking by mu alone ignores covariance/diversification, so a district
  // the main split favors for how it diversifies against the others could
  // rank outside a mu-only pool entirely, making it impossible for the
  // cluster search to ever reproduce the main split's own combination. Using
  // the same ranking source guarantees the main split's exact district
  // subset is always among the enumerated combos (pool size 6 comfortably
  // covers every tier's max count of 5), so "Cluster group options" and
  // "Split your capital across districts" can never show genuinely
  // different information for the same tab.
  const poolIndices = unconstrainedW
    .map((w, i) => ({ i, w }))
    .sort((a, b) => b.w - a.w)
    .slice(0, poolSize)
    .map((x) => x.i);

  const combos = [];
  for (let size = sizeRange[0]; size <= sizeRange[1]; size++) {
    if (size > poolIndices.length) continue;
    combinationsOfSize(poolIndices, size).forEach((indices) => combos.push(indices));
  }

  const scored = combos.map((indices) => {
    const w = reoptimizeOnSubset(mu, cov, riskAversion, indices);
    const expectedRoi = portfolioExpectedReturn(w, mu);
    const variance = portfolioVariance(w, cov);
    const objective = expectedRoi - riskAversion * variance;
    const allocations = indices
      .map((idx) => ({
        id: ids[idx],
        weight: w[idx],
        capitalNgn: w[idx] * capitalNgn,
      }))
      .filter((a) => a.weight > 0.005)
      .sort((a, b) => b.weight - a.weight);
    return {
      key: [...indices].sort((a, b) => a - b).join("-"),
      size: allocations.length,
      allocations,
      expectedRoi,
      variance,
      objective,
      totalCapitalNgn: allocations.reduce((s, a) => s + a.capitalNgn, 0),
    };
  });

  // A combination whose optimizer collapsed most weight onto fewer than the
  // requested group size (near-zero on the rest) isn't really a distinct
  // "cluster group" of that size -- drop it so options genuinely differ.
  const distinct = scored.filter((s) => s.size >= sizeRange[0]);
  distinct.sort((a, b) => b.objective - a.objective);

  // De-dupe identical district sets that surfaced from different starting
  // combos collapsing to the same kept subset after re-optimization.
  const seen = new Set();
  const deduped = [];
  for (const s of distinct) {
    if (seen.has(s.key)) continue;
    seen.add(s.key);
    deduped.push(s);
  }

  return deduped.slice(0, Math.max(CLUSTER_MIN_OPTIONS, 4));
}

// Top-level entry point for portfolio mode, gated by isPortfolioEligible.
// candidatePool: the already-computed sims array from the single-district
// flow (same shape as the .filter((r) => r && r.sim.eligible) result) —
// no re-derivation of land size, FAR, etc.; we only re-run runMonteCarlo for
// the top N by score so the ROI series shares the portfolio-run's shocks.
// capitalNgn: total capital being allocated across the chosen districts.
// candidateCount: how many top-scored districts to consider as portfolio
// candidates (5-10 recommended; more districts = a better frontier but a
// bigger covariance matrix and more re-simulation cost).
export function runPortfolioOptimization(candidatePool, capitalNgn, candidateCount = 8) {
  const topCandidates = [...candidatePool]
    .sort((a, b) => (b.score?.overall ?? 0) - (a.score?.overall ?? 0))
    .slice(0, candidateCount);

  if (topCandidates.length < 2) {
    // Nothing to allocate across; caller should fall back to single-district
    // ranking (this function assumes the threshold gate already passed, but
    // guards anyway in case the eligible pool itself is too small).
    return null;
  }

  const iterations = 1000;
  const sharedShocks = generateMacroShocks(iterations);

  // Re-run each candidate's Monte Carlo with the shared shocks so their ROI
  // series are correlated and index-aligned. Land size and derived inputs
  // are reused as-is from the single-district pass; only the shock source
  // changes for this correlated re-run.
  const rerun = topCandidates.map((c) => {
    const sim = runMonteCarlo(
      c.id,
      c.district,
      c.derived,
      c.recommendedLandSizeSqm,
      capitalNgn,
      iterations,
      sharedShocks,
    );
    return { id: c.id, district: c.district, original: c, sim };
  });

  const { ids, mu, cov } = buildCovarianceMatrix(rerun);
  const riskAversionScale = deriveRiskAversionScale(mu, cov);

  const frontier = Object.entries(PORTFOLIO_RISK_AVERSION_MULTIPLIERS).map(
    ([label, multiplier]) => {
      const riskAversion = riskAversionScale * multiplier;
      const unconstrainedW = optimizePortfolioWeights(mu, cov, riskAversion);
      // Hard cap: aggressive -> 1 district, balanced -> 2, conservative -> 3-4.
      // See capWeightsToTierCount above; this re-optimizes among the kept
      // districts rather than just truncating the unconstrained solve.
      const w = capWeightsToTierCount(mu, cov, riskAversion, unconstrainedW, label);
      const allocations = ids.map((id, i) => ({
        id,
        weight: w[i],
        capitalNgn: w[i] * capitalNgn,
      }));
      const districtCount = allocations.filter((a) => a.weight > 0.001).length;
      // Alternative cluster groupings for this tier (req #3/#4) -- null for
      // aggressive, which stays single-district by design (req #1).
      const clusterOptions = generateClusterOptions(
        ids,
        mu,
        cov,
        riskAversion,
        capitalNgn,
        label,
        unconstrainedW,
      );
      return {
        label, // "aggressive" | "balanced" | "conservative"
        riskAversion,
        weights: allocations,
        districtCount,
        // Expected return/variance recomputed on the CAPPED weights, not the
        // unconstrained solve, so the displayed ROI matches what you'd
        // actually get from the districts shown.
        expectedRoi: portfolioExpectedReturn(w, mu),
        variance: portfolioVariance(w, cov),
        clusterOptions,
      };
    },
  );

  return {
    candidateIds: ids,
    frontier, // three allocations to choose from, not a single answer
    // Individual candidate stats, useful for showing "vs. going all-in on
    // your single best district" alongside the blended options.
    candidates: rerun.map((r, i) => ({
      id: r.id,
      district: r.district,
      meanRoi: mu[i],
      baselineCost: r.sim.baselineCost,
    })),
  };
}

// ---------- Best-fit land size search ----------
// Given only capital + district (no land size input), find the plot size
// that gives this district its strongest outcome within that budget.
// Land cost and buildable GFA both scale with plot size, and construction
// spend is capped by capital-constrained sizing (see runMonteCarlo), so
// there's a genuine sweet spot: too small wastes budget headroom the plot
// can't absorb; too large eats the budget in land cost alone. We search it
// with a coarse grid pass (cheap, few MC iterations) then refine locally
// around the best coarse candidate (finer grid, still cheap) before handing
// the winning land size to a full-iteration runMonteCarlo for real scoring.
export const MIN_SEARCH_SQM = homesConstants.portfolioScoring.minSearchSqm; // generic hard floor, recommended land can never go below this
export const SEARCH_ITERATIONS = homesConstants.portfolioScoring.searchIterations; // reduced MC iterations during the search pass only

// ---------- Per-district minimum land size ----------
// Some districts, prime/low-density layouts with statutory or de-facto
// large-plot conventions, can't be developed on a 300 m² floor, regardless
// of what pure NPV optimization would pick. Where a district carries a
// verified low-density DENSITY_RULES entry (few floors, low coverage) or is
// otherwise known as a large-plot-only district, its minimum is raised here.
// This overrides MIN_SEARCH_SQM for that district only; everywhere else the
// generic 300 m² floor still applies. Extend this map as verified per-district
// minimum-plot conventions come in.
export const MIN_LAND_SIZE_SQM_BY_DISTRICT = homesConstants.portfolioScoring.minLandSizeSqmByDistrict;

export function getMinLandSizeSqm(districtId) {
  return MIN_LAND_SIZE_SQM_BY_DISTRICT[districtId] ?? MIN_SEARCH_SQM;
}

// The search used to pick whichever land size maximized raw p50Npv. That
// quietly rewarded land sizes that pushed land cost close to the capital
// ceiling (more GFA = more profit potential), which also meant more of the
// Monte Carlo draws blew the budget, dragging overrunProbability, and
// therefore Safety Margin, down almost everywhere.
//
// Land size should scale with how cheap land is *relative to capital*, not
// just chase peak profit: if land only eats a small share of the budget,
// there's real room to grow past 300 m² without threatening the build
// budget, so the search should be free to go well above the floor. If land
// eats a large share of the budget, growing the plot further mostly just
// manufactures overrun risk, so the search should pull back toward 300 m²
// once it isn't buying real safety margin.
//
// We implement this as a soft penalty, not a hard cap: past SOFT_LAND_SHARE_CAP
// (land cost as % of capital), each extra point of land-cost share and each
// point of overrun probability costs objective score in NPV-equivalent terms.
// Below the cap, growth is unpenalized, so cheap-land districts still search
// the full range and can land well above 300 m² when that's genuinely the
// best outcome.
export const SOFT_LAND_SHARE_CAP = homesConstants.portfolioScoring.softLandShareCap; // land cost share above which penalty kicks in
export const LAND_SHARE_PENALTY_WEIGHT = homesConstants.portfolioScoring.landSharePenaltyWeight; // NPV-equivalent penalty per unit of land-cost share over the cap
export const SOFT_OVERRUN_CAP = homesConstants.portfolioScoring.softOverrunCap; // overrun probability above which penalty kicks in, some baseline
// overrun risk exists even at the 300 m² floor (cost-variance alone),
// so this must be a threshold like SOFT_LAND_SHARE_CAP, not a tax from zero
export const OVERRUN_PENALTY_WEIGHT = homesConstants.portfolioScoring.overrunPenaltyWeight; // NPV-equivalent penalty per unit of overrun probability over the cap

// ---------- Capital-scaled "land appetite" ----------
// Pure NPV optimization always prefers the smallest legal plot once a
// district is capital-constrained, because land cost eats directly into the
// construction budget (see runMonteCarlo). That's mathematically correct for
// someone purely profit-maximizing, but it doesn't match how larger buyers
// actually behave: above a certain capital level, buyers start trading some
// peak profit for a bigger asset, and they're far more willing to do that
// where land is cheap and the trade barely costs them anything.
//
// This is modeled as a bonus added to the search objective (not a separate
// mode), scaled by three things: (1) how far capital sits above the ramp
// range, 0 below it, 1 once fully above it, smoothly in between so there's
// no visible jump in recommendations at a specific dollar figure; (2) how
// cheap land is in this district relative to capital, cheap-land districts
// get pulled toward bigger plots, expensive-land districts barely move;
// (3) how far the candidate plot already sits above the 300 m² floor.
//
// LAND_APPETITE_WEIGHT is the tunable dial: 0 disables this entirely
// (reverts to pure profit optimization at every capital level); higher
// values pull recommendations toward bigger land more aggressively, even at
// some cost to peak NPV. Tune this directly, there's no "correct" value,
// it's a product decision about how much size-appetite to model.
export const LAND_APPETITE_WEIGHT = homesConstants.portfolioScoring.landAppetiteWeight;
export const CAPITAL_APPETITE_RAMP_LO_USD = homesConstants.portfolioScoring.capitalAppetiteRampLoUsd; // appetite starts phasing in above this capital level
export const CAPITAL_APPETITE_RAMP_HI_USD = homesConstants.portfolioScoring.capitalAppetiteRampHiUsd; // appetite is fully active at/above this capital level

// Returns 0..1: how "active" the land-appetite bonus is at this capital
// level. Smooth linear ramp between the two USD thresholds above, converted
// to NGN via the current FX snapshot since capital is always NGN internally.
export function capitalAppetiteRamp(capitalNgn) {
  const loNgn = CAPITAL_APPETITE_RAMP_LO_USD * CURRENCIES.USD.toNgn;
  const hiNgn = CAPITAL_APPETITE_RAMP_HI_USD * CURRENCIES.USD.toNgn;
  if (hiNgn <= loNgn) return capitalNgn >= hiNgn ? 1 : 0;
  return clamp((capitalNgn - loNgn) / (hiNgn - loNgn), 0, 1);
}

export function findBestLandSize(districtId, district, derived, capital) {
  // LOC8d demo: auto-chosen plots stay within 300 to 600 m² (see config/lite.ts).
  const landCostPerSqm = derived.landCost.value;
  if (!(landCostPerSqm > 0)) return null;

  // This district's own floor, the generic 300 m² for most districts, or a
  // raised minimum for prime/low-density districts (see
  // MIN_LAND_SIZE_SQM_BY_DISTRICT) that can't be built on a smaller plot.
  const minSqm = Math.max(getMinLandSizeSqm(districtId), LITE.MIN_PLOT);

  // Land alone shouldn't be allowed to eat the whole budget, cap the
  // search ceiling so some capital is always left for construction.
  const maxSqm = Math.min((capital * 0.9) / landCostPerSqm, LITE.AUTO_MAX_PLOT);
  if (maxSqm <= minSqm) return null;

  const evaluate = (lsize) =>
    runMonteCarlo(
      districtId,
      district,
      derived,
      lsize,
      capital,
      SEARCH_ITERATIONS,
    );

  // How active the appetite bonus is for this run, fixed per search since
  // it only depends on total capital, not on the candidate plot size.
  const appetiteRamp = capitalAppetiteRamp(capital);

  const objective = (lsize, sim) => {
    const landCostSharePct = (landCostPerSqm * lsize) / capital;
    const shareExcess = Math.max(0, landCostSharePct - SOFT_LAND_SHARE_CAP);
    const sharePenalty = shareExcess * LAND_SHARE_PENALTY_WEIGHT * capital;
    const overrunExcess = Math.max(
      0,
      sim.overrunProbability - SOFT_OVERRUN_CAP,
    );
    const overrunPenalty = overrunExcess * OVERRUN_PENALTY_WEIGHT * capital;

    // Land appetite bonus: rewards growing past the 300 m² floor, scaled
    // down the more of the budget land is already eating (cheapnessFactor
    // hits 0 right at SOFT_LAND_SHARE_CAP, same cap the penalty above uses,
    // so the two effects hand off cleanly instead of fighting each other).
    // Zero at low capital (appetiteRamp = 0) or at the floor itself
    // (sizeGrowth = 0), regardless of how cheap land is.
    const cheapnessFactor = clamp(
      1 - landCostSharePct / SOFT_LAND_SHARE_CAP,
      0,
      1,
    );
    const sizeGrowth = (lsize - minSqm) / minSqm;
    const appetiteBonus =
      appetiteRamp *
      LAND_APPETITE_WEIGHT *
      cheapnessFactor *
      sizeGrowth *
      capital;

    return sim.p50Npv - sharePenalty - overrunPenalty + appetiteBonus;
  };

  const scanRange = (lo, hi, steps) => {
    let best = null;
    for (let i = 0; i <= steps; i++) {
      const lsize = lo + (i / steps) * (hi - lo);
      const sim = evaluate(lsize);
      if (!sim.eligible) continue;
      const obj = objective(lsize, sim);
      if (!best || obj > best.obj) best = { lsize, sim, obj };
    }
    return best;
  };

  const coarse = scanRange(minSqm, maxSqm, 24);
  if (!coarse) return null;

  // Refine around the coarse winner within one coarse-step's width either side.
  const coarseStep = (maxSqm - minSqm) / 24;
  const refineLo = Math.max(minSqm, coarse.lsize - coarseStep);
  const refineHi = Math.min(maxSqm, coarse.lsize + coarseStep);
  const fine = scanRange(refineLo, refineHi, 16);

  // Second refine pass, tight around the fine winner, so the returned value
  // converges to within ~1 m² of the true local optimum rather than being
  // whatever grid point the 16-step scan happened to land on. This matters
  // because the displayed recommendation is rounded to the nearest whole m²
  // below, without this pass that rounding would just be dressing up a
  // coarse grid point as if it were precise.
  const best = fine || coarse;
  const fineStep = (refineHi - refineLo) / 16;
  const finerLo = Math.max(minSqm, best.lsize - fineStep);
  const finerHi = Math.min(maxSqm, best.lsize + fineStep);
  const finer = scanRange(finerLo, finerHi, 20) || best;

  // Enforce the display rule explicitly rather than trusting grid resolution:
  // the true optimum can never be reported below this district's floor (the
  // search space itself already guarantees that), but if the floor itself is
  // the winner, i.e. nothing above it beat the floor on the objective, the
  // recommendation must default cleanly to exactly that floor, not some
  // near-floor artifact like 1001.4.
  if (finer.lsize <= minSqm + 1e-6) {
    return minSqm;
  }
  return Math.round(finer.lsize);
}

export function scoreDistrict(districtId, district, derived, sim, bounds) {
  const norm = (val, key, invert = false) => {
    const { min, max } = bounds[key];
    if (max === min) return 50;
    const raw = ((val - min) / (max - min)) * 100;
    return invert ? 100 - raw : clamp(raw, 0, 100);
  };
  const capitalFit =
    bounds.capital > 0
      ? clamp(100 * (1 - sim.baselineCost / bounds.capital), 0, 100)
      : 50; // no budget set yet -- neutral score, matches norm()'s own min===max fallback
  const npvScore = norm(sim.p50Npv, "npv");
  const roiScore = norm(sim.p50Roi, "roi");
  const yieldScore = norm(sim.yieldOnCost, "yield");
  const demandScore =
    derived.occupancy.value * 100 * 0.5 +
    ABSORPTION_MAP[district.absorption].mode * 100 * 0.5;
  const infraScore = derived.infra.value;
  const downsideProtection = norm(
    sim.positiveNpvProbability * (1 - sim.overrunProbability),
    "downside",
  );
  const executionReliability = derived.far.confidence === 5 ? 100 : 45;

  const indicators = {
    "Fits Your Budget": capitalFit,
    "Profit Potential": npvScore,
    "Return on Investment": roiScore,
    "Income vs. Cost": yieldScore,
    "Buyer Demand": demandScore,
    Infrastructure: infraScore,
    "Safety Margin": downsideProtection,
    "Planning Reliability": executionReliability,
  };
  const rawOverall =
    Object.values(indicators).reduce((a, b) => a + b, 0) /
    Object.keys(indicators).length;
  // Spec: Best Value soft-excludes low-confidence districts (post-audit) --
  // a de-prioritization, not a hard drop, so the track still shows something
  // rather than an empty list if too many districts are low-confidence.
  const overall = softPenalizeLowConfidence(rawOverall, district);
  return { indicators, overall, isLowConfidence: isLowConfidence(district) };
}

// Item: PDF export / audit-log file name.
// Shape: location_cashAmountCurrency_landSize_timestamp.pdf, e.g.
// "Ikoyi_12-4MNGN_450sqm_20260823_143512.pdf". Built once per export and
// reused for both the actual downloaded file name (passed into
// generateHomesCardReportPdf) and the engine_report_exports audit row (see
// logReportExport call below), so the two never disagree the way the old
// hardcoded "${district.name}_assessment.pdf" log name and the generator's
// own separate "${district.name}_report.pdf" download name used to.
