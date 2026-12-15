// @ts-nocheck
"use client";
//
// This file is a direct port of a self-contained, dynamically-typed JS
// engine (Monte Carlo simulation + 8-indicator scoring across 75 districts
// and 200 NCID indicators). Type-checking is turned off for this file
// specifically -- see the module split's other files for the fully-typed
// boundary.
//
// This is the entry point: hooks/state only. The page shell and results
// UI are split into sibling section components (HomesEngineHeader,
// HomesEngineInputsSection, HomesEnginePortfolioSection,
// HomesEngineRankingSection, HomesEngineComparisonSectionA/B,
// HomesEngineDetailSection), all fed via a single `engineCtx` bag built
// below so state doesn't have to be threaded as three dozen individual
// props.
import { useState, useMemo, useEffect, useRef } from "react";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import dynamic from "next/dynamic";
import {
  ThemeContext,
  THEME_LIGHT,
  THEME_DARK,
  setNcidIndicatorsSource,
  useIsMobile,
  CURRENCIES,
  getSoftCapitalCeilingNgn,
  getLandUnits,
  deriveFAR,
  deriveLandCost,
  deriveBuildCost,
  deriveOccupancy,
  deriveInfra,
  deriveFloors,
  deriveUnitMix,
} from "../lib/sharedUi";
import { MIN_SEARCH_SQM } from "../lib/portfolioScoring";
import { NCID_DATA } from "../lib/ncidDistrictData";
import { LITE } from "@/config/lite";
import { useNCID } from "@/domains/ncid/context/NCIDProvider";
import { useUser } from "@/hooks/useUser";
import { useThemeMode } from "@/core/theme/useThemeMode";
import HomesEngineHeader from "../HomesEngineHeader";
import HomesEngineInputsSection from "../HomesEngineInputsSection";
import HomesEngineComparisonSectionA from "./HomesEngineComparisonSectionA";
import HomesEngineComparisonSectionB from "./HomesEngineComparisonSectionB";
import DistrictCard from "../cards/DistrictCard";
import {
  findBestLandSize,
  getMinLandSizeSqm,
  scoreDistrict,
  runPortfolioOptimization,
} from "../lib/portfolioScoring";
import {
  runMonteCarlo,
  buildFundingSchedule,
  buildCapitalDrawdownPlan,
  isPortfolioEligible,
  deriveFundingStrategy,
} from "../lib/fundingSimulation";
import {
  rankByBuildingSize,
  rankByPeaceOfMind,
  rankByFastestPayback,
} from "../lib/exportOrchestration";
import {
  rankByRentalIncome,
  getStoreysBuiltFromBudget,
} from "../lib/rankingAlgorithms";
import {
  buildProcessingPhrases,
  rollPhraseDurations,
  STATUS_PHRASE_MS_FULL,
  STATUS_PHRASE_MS_LIGHT,
} from "./HomesEngine.Skeletons";

// The three chart-heavy sections pull in recharts, which was shipped (and parsed) with the first page load even
// though results only show after a run. Load them on demand instead; the reserved min-height avoids a layout jump.
// (next/dynamic requires its options to be an inline object literal, so they are repeated rather than shared.)
const HomesEnginePortfolioSection = dynamic(() => import("./HomesEnginePortfolioSection"), {
  loading: () => <div style={{ minHeight: 240 }} aria-hidden="true" />,
});
const HomesEngineRankingSection = dynamic(() => import("./HomesEngineRankingSection"), {
  loading: () => <div style={{ minHeight: 240 }} aria-hidden="true" />,
});
const HomesEngineDetailSection = dynamic(() => import("./HomesEngineDetailSection"), {
  loading: () => <div style={{ minHeight: 240 }} aria-hidden="true" />,
});

// HOMES_REQUIRED_RANK removed (2026-09-15): HOMES results are no longer
// rank-gated at all -- see exportGate.ts's ENGINE_PAID_REQUIRED_RANK for
// the one rank check that still matters to HOMES, which now only applies
// to exporting, not viewing.

// Module-level singleton.

export default function HomesEngine() {
  // ---------- Live NCID data ----------
  // Repoint the module-level NCID_INDICATORS binding at whatever the real
  // NCID Console currently holds (including any values a user has edited
  // there) before this render's calculations run. Cheap, it's just a
  // reference assignment, not a copy, and every helper further down that
  // reads NCID_INDICATORS as a closure variable keeps working unchanged.
  const { indicators: liveNcidIndicators } = useNCID();
  setNcidIndicatorsSource(liveNcidIndicators);
  // engineCtx's `indicators` key maps to this renamed value.
  const indicators = liveNcidIndicators;

  // Needed here (not just inside DistrictCard) because the cluster-level
  // "Share summary" / "Download report" buttons below also log against
  // user.id, and this component never pulled its own user before.
  const { user, tier } = useUser();
  // REWORK (2026-09-15): HOMES results are no longer signup- or rank-
  // gated. Anyone -- signed in or not, any tier -- sees full results as
  // soon as a run finishes. The only gate left in HOMES is on EXPORT,
  // handled at the export call sites (HomesEngineDetailSection.tsx,
  // DistrictCardDetailBottom.tsx) via recordExportAttempt("homes", tier)
  // from @/lib/exports/exportGate.ts, not here. `user`/`tier` are still
  // read above because export logging (logHomesShare/logReportExport)
  // needs user.id, not because results depend on them anymore.

  // ---------- Theme (light/dark toggle) ----------
  // Uses the shared useThemeMode hook (same one AppShell/NavigationRoot use)
  // instead of local state, so toggling here also sets `data-mode` on
  // <html>. That attribute is what globals.css and BrandLogo's CSS-based
  // light/dark image swap key off of -- a plain local useState here left
  // that attribute unset on this route (HOMES has no AppShell), so the
  // header's token re-skin (T) worked but the logo never swapped.
  // Defaults to light; the toggle in the header swaps the token object every
  // component reads via ThemeContext, so the whole app re-skins at once.
  const { mode: themeMode, setThemeMode } = useThemeMode();
  const T = themeMode === "light" ? THEME_LIGHT : THEME_DARK;

  // Recommended land size is always shown/entered in square meters, the
  // engine searches for its own best-fit plot size per district (see
  // findBestLandSize) unless the user overrides it with a manual value,
  // which is then applied to every district instead of the search result.
  const isMobile = useIsMobile();
  const [showComparisonMobile, setShowComparisonMobile] = useState(false);
  const [capitalAmount, setCapitalAmount] = useState(null);
  const [capitalCurrency, setCapitalCurrency] = useState("USD");
  const [city, setCity] = useState("Abuja");
  const [expandedIds, setExpandedIds] = useState([]);
  const [ran, setRan] = useState(false);
  const [viewMode, setViewMode] = useState("value"); // "value" | "building"
  const [showLandOverride, setShowLandOverride] = useState(false);
  const [landSizeOverrideSqm, setLandSizeOverrideSqm] = useState(""); // canonical storage, always m²
  const [landUnit, setLandUnit] = useState("sqm"); // item 13, display/input unit only; storage stays m²
  const [showToolkitPrompt, setShowToolkitPrompt] = useState(false); // confirm-out modal before leaving to the full app
  const [compareView, setCompareView] = useState("top3"); // "top3" | "strategy", single selectable comparison surface
  const [globalScenario, setGlobalScenario] = useState("Base"); // sets the starting what-if for every card at once
  // Item 6: radar readability, cap simultaneous visible series at 3; when 4 exist
  // (Strategy Comparison), the 4th is hidden by default and toggleable via legend click.
  const [hiddenStrategySeries, setHiddenStrategySeries] = useState([]);
  // Item 7: on mobile, badges truncate to a dot + rank; tap-and-hold / brief tap
  // reveals the full scenario label for that one badge via a small tooltip.
  const [openBadgeTooltip, setOpenBadgeTooltip] = useState(null); // `${entryId}:${mode}` or null

  // ---------- Toasts ----------
  const [toasts, setToasts] = useState([]);
  const pushToast = (message, tone = "default", ttl = 3200) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    if (ttl)
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ttl);
  };
  const dismissToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  // ---------- FX rate status, presentation only ----------
  // Rates come from the shared table in src/lib/currency.ts,
  // which is now fetched live (daily cron -> Supabase, see
  // src/app/api/fx-rates/*) instead of being a hand-maintained static
  // snapshot. The dismissible banner below shows the current rate and,
  // via useFxRatesStatus(), flags when the live refresh hasn't landed
  // recently so the number might be stale -- see HomesEngineInputsSection.
  const [fxBannerDismissed, setFxBannerDismissed] = useState(false);

  // ---------- Auto-run with debounce + multi-phase processing ----------
  // "processingPhase": 'idle' | 'status' | 'skeleton' | 'done'.
  // First run gets the full status-text -> skeleton -> content sequence;
  // subsequent auto-triggered re-runs (an input changed after results were
  // already showing) get a shorter skeleton-only version so the ritual
  // doesn't become its own annoyance on every tweak.
  const [processingPhase, setProcessingPhase] = useState("idle");
  // "form" = the inputs page, "results" = the separate results page.
  const [view, setView] = useState("form");
  const [hasRunBefore, setHasRunBefore] = useState(false);
  const [phraseDurations, setPhraseDurations] = useState(null);
  const debounceRef = useRef(null);
  const phaseTimersRef = useRef([]);

  const clearPhaseTimers = () => {
    phaseTimersRef.current.forEach(clearTimeout);
    phaseTimersRef.current = [];
  };

  // resetHomesRun removed (2026-09-15): its only caller was the
  // SignupGateOverlay/PaywallGateOverlay onReset props, both removed now
  // that results render unconditionally -- there's no gate left for a
  // visitor to "back out of" and land on a blank form from.

  // Total "processing" time is intentionally substantial (not a flicker) —
  // full first run ≈ 17s of real staged phrases + shape-accurate skeleton
  // build; a lighter repeat run (input tweak on an already-seen result) is
  // shorter but still clearly staged, not instant.
  const SKELETON_PHASE_MS_FULL = 4500;
  const SKELETON_PHASE_MS_LIGHT = 3200;

  const runNow = (light) => {
    clearPhaseTimers();
    setInputsDirty(false);
    // Roll fresh weighted + jittered per-phrase durations for this run, and
    // drive the phase-transition timer off their actual sum, so "heavier"
    // stages (Monte Carlo, scoring) really do hold the status screen longer
    // than light ones, and no two runs tick at an identical cadence.
    const allPhrases = buildProcessingPhrases(city, districtCountForCity);
    const phrases = light ? allPhrases.slice(0, 4) : allPhrases;
    const durations = rollPhraseDurations(
      phrases,
      light ? STATUS_PHRASE_MS_LIGHT : STATUS_PHRASE_MS_FULL,
    );
    setPhraseDurations(durations);
    const statusPhaseMs = durations.reduce((a, b) => a + b, 0);
    const skeletonPhaseMs = light
      ? SKELETON_PHASE_MS_LIGHT
      : SKELETON_PHASE_MS_FULL;
    setProcessingPhase("status");
    phaseTimersRef.current.push(
      setTimeout(() => {
        setProcessingPhase("skeleton");
        phaseTimersRef.current.push(
          setTimeout(() => {
            setRan(true);
            setExpandedIds([]);
            setSelectedDistrictId(null);
            setProcessingPhase("done");
            setHasRunBefore(true);
          }, skeletonPhaseMs),
        );
      }, statusPhaseMs),
    );
  };

  const cities = useMemo(
    () => Object.keys(LITE.DISTRICTS),
    [],
  );
  const districtCountForCity = useMemo(
    () => 1, // LOC8d demo: one fixed district per city
    [city],
  );

  // ---------- Guardrail: capital amount ----------
  const isCapitalValid = Number.isFinite(capitalAmount) && capitalAmount > 0;
  const capitalTooLow =
    isCapitalValid && capitalAmount < 100000 && capitalCurrency === "NGN";

  // Nothing runs automatically. Changing an input no longer kicks off a
  // debounced re-run, it only marks the currently-shown result (if any)
  // as stale, via `inputsDirty` below. The engine only actually runs when
  // the user presses the button.
  const [inputsDirty, setInputsDirty] = useState(false);
  const firstInputsRef = useRef(true);
  useEffect(() => {
    if (firstInputsRef.current) {
      firstInputsRef.current = false;
      return;
    }
    if (hasRunBefore) setInputsDirty(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    capitalAmount,
    capitalCurrency,
    city,
    landSizeOverrideSqm,
    showLandOverride,
  ]);

  useEffect(
    () => () => {
      clearPhaseTimers();
      clearTimeout(debounceRef.current);
    },
    [],
  );

  // Normalize presentation-layer inputs to what the engine actually expects:
  // capital in NGN. The Monte Carlo / scoring logic below never sees a
  // currency, only this derived number.
  const capitalNgn = capitalAmount * CURRENCIES[capitalCurrency].toNgn;

  // Capital-based soft paywall removed (2026-09-15): HOMES results are
  // never gated by capital size anymore, only by the export limit (see
  // exportGate.ts). The $3M SOFT_CAPITAL_CEILING_USD compute guard
  // elsewhere in this file is UNCHANGED -- that one stops the scoring
  // pipeline from running at all above $3M for cost/compute reasons, not
  // as a monetization gate, and stays as-is per product decision.

  // A valid manual override (positive number) takes precedence over the
  // engine's own per-district search everywhere below.
  const landOverrideValue = Number(landSizeOverrideSqm);
  const hasLandOverride =
    showLandOverride &&
    landSizeOverrideSqm !== "" &&
    landOverrideValue >= LITE.MIN_PLOT &&
    landOverrideValue <= LITE.MAX_PLOT;

  // ---------- Currency switch: convert the displayed value, don't just relabel ----------
  // Anchors through the existing NGN-derived amount so no new conversion
  // math is introduced, same rate table the engine already reads from.
  const handleCurrencyChange = (nextCurrency) => {
    if (nextCurrency === capitalCurrency) return;
    const ngn = capitalAmount * CURRENCIES[capitalCurrency].toNgn;
    const converted = ngn / CURRENCIES[nextCurrency].toNgn;
    const rounded =
      nextCurrency === "NGN"
        ? Math.round(converted)
        : Math.round(converted * 100) / 100;
    setCapitalCurrency(nextCurrency);
    setCapitalAmount(rounded);
    pushToast(
      `Converted ${CURRENCIES[capitalCurrency].symbol}${capitalAmount.toLocaleString()} → ${CURRENCIES[nextCurrency].symbol}${rounded.toLocaleString()} at today's rate`,
      "info",
    );
  };
  // (Removed: an unused, exact-duplicate "handleScenarioChange" used to
  // live here, dead code left over from a rename, identical to
  // handleCurrencyChange above and never called anywhere.)

  // ---------- Land unit switch: convert the displayed override value, don't just relabel ----------
  // Item 13. Storage stays canonical m² (landSizeOverrideSqm); this only changes what
  // unit that number is displayed/typed in, using the existing getLandUnits/getPlotSqm
  // conversion tables already present in the codebase, no new computation introduced.
  const landUnits = getLandUnits(city);
  const handleLandUnitChange = (nextUnit) => {
    if (nextUnit === landUnit) return;
    const prevUnit = landUnit;
    setLandUnit(nextUnit);
    if (landSizeOverrideSqm === "" || Number(landSizeOverrideSqm) <= 0) return;
    const sqm = Number(landSizeOverrideSqm);
    const prevDisplay = sqm / landUnits[prevUnit].toSqm;
    const nextDisplay = sqm / landUnits[nextUnit].toSqm;
    const round = (n) =>
      n >= 100
        ? Math.round(n).toLocaleString()
        : (Math.round(n * 100) / 100).toLocaleString();
    pushToast(
      `Converted ${round(prevDisplay)} ${landUnits[prevUnit].label} → ${round(nextDisplay)} ${landUnits[nextUnit].label}`,
      "info",
    );
    // landSizeOverrideSqm itself is unchanged, it's already the canonical m² value,
    // the input below re-derives its displayed number from it in the new unit.
  };

  const isOverSoftCap = capitalNgn >= getSoftCapitalCeilingNgn();

  const result = useMemo(() => {
    if (!ran) return null;
    // Soft ceiling: bail out before touching NCID_DATA, findBestLandSize,
    // or runMonteCarlo. Nothing below this is computed at all for an
    // over-ceiling input -- the result is just a marker the render layer
    // uses to show the redirect-to-WaVES screen instead of a report.
    if (isOverSoftCap) return { overCapitalCeiling: true };
    const cityDistricts = Object.entries(NCID_DATA).filter(
      ([, d]) => d.city === city,
    );
    const fixedId = (LITE.DISTRICTS as Record<string, string>)[city];
    const allDerived = cityDistricts.filter(([id]) => id === fixedId).map(([id, d]) => {
      const cityVals = cityDistricts.map(([, dd]) => dd);
      const far = deriveFAR(id, d, cityVals);
      const derived = {
        landCost: deriveLandCost(d, cityVals),
        buildCost: deriveBuildCost(d),
        occupancy: deriveOccupancy(d),
        infra: deriveInfra(d),
        far,
        floors: deriveFloors(id, far, d.city),
      };
      return { id, district: d, derived };
    });

    const sims = allDerived
      .map(({ id, district, derived }) => {
        // A manual override still has to respect this district's own minimum
        // plot size, some low-density/prime districts (see
        // MIN_LAND_SIZE_SQM_BY_DISTRICT) can't be built below their floor even
        // if the user's override is smaller, so those districts drop out of
        // the results rather than silently building below the real minimum.
        if (hasLandOverride && landOverrideValue < getMinLandSizeSqm(id))
          return null;
        const recommendedLandSizeSqm = hasLandOverride
          ? landOverrideValue
          : findBestLandSize(id, district, derived, capitalNgn);
        if (recommendedLandSizeSqm == null) return null;
        const sim = runMonteCarlo(
          id,
          district,
          derived,
          recommendedLandSizeSqm,
          capitalNgn,
        );
        const unitMix = deriveUnitMix(district, sim, derived.floors);
        const funding = buildFundingSchedule(sim, district, capitalNgn);
        const fundingStrategy = deriveFundingStrategy(sim, funding, district);
        const drawdownPlan = buildCapitalDrawdownPlan(sim, capitalNgn);
        // Storeys Built From Budget (engine11-ranking-tracks-spec.md): how
        // many storeys the provided capital actually constructs, capped by
        // whichever limit hits first, budget or legal height.
        const storeys = getStoreysBuiltFromBudget(district, capitalNgn);
        return {
          id,
          district,
          derived,
          sim,
          unitMix,
          funding,
          fundingStrategy,
          drawdownPlan,
          storeys,
          recommendedLandSizeSqm,
        };
      })
      .filter((r) => r && r.sim.eligible);

    if (sims.length === 0) return { eligible: [], insufficientCapital: true };

    const npvs = sims.map((r) => r.sim.p50Npv),
      rois = sims.map((r) => r.sim.p50Roi),
      yields = sims.map((r) => r.sim.yieldOnCost);
    const downsides = sims.map(
      (r) => r.sim.positiveNpvProbability * (1 - r.sim.overrunProbability),
    );
    const bounds = {
      npv: { min: Math.min(...npvs), max: Math.max(...npvs) },
      roi: { min: Math.min(...rois), max: Math.max(...rois) },
      yield: { min: Math.min(...yields), max: Math.max(...yields) },
      downside: { min: Math.min(...downsides), max: Math.max(...downsides) },
      capital: capitalNgn,
    };

    const scored = sims.map((r) => ({
      ...r,
      score: scoreDistrict(r.id, r.district, r.derived, r.sim, bounds),
    }));

    let ranked;
    if (scored.length <= 3) {
      ranked = [...scored]
        .sort((a, b) => b.score.overall - a.score.overall)
        .map((r, i) => ({
          ...r,
          label: ["Balanced", "Upside", "Defensive"][i] || "Balanced",
        }));
    } else {
      const byOverall = [...scored].sort(
        (a, b) => b.score.overall - a.score.overall,
      )[0];
      const byUpside = [...scored].sort(
        (a, b) => b.sim.p50Npv - a.sim.p50Npv,
      )[0];
      const byDefensive =
        [...scored]
          .filter((r) => r.id !== byOverall.id && r.id !== byUpside.id)
          .sort(
            (a, b) =>
              b.score.indicators["Downside Protection"] -
              a.score.indicators["Downside Protection"],
          )[0] ||
        [...scored].sort(
          (a, b) =>
            b.score.indicators["Downside Protection"] -
            a.score.indicators["Downside Protection"],
        )[0];
      ranked = [
        { ...byOverall, label: "Balanced" },
        { ...byUpside, label: "Upside" },
        { ...byDefensive, label: "Defensive" },
      ].filter((r, i, arr) => arr.findIndex((x) => x.id === r.id) === i);
    }

    // Alternative rankings: same eligible pool (same capital, each district's
    // own best-fit land size) in every case, only the priority used to pick
    // and order the top 3 changes.
    const rankedByBuilding = rankByBuildingSize(scored);
    const rankedByPeaceOfMind = rankByPeaceOfMind(scored);
    const rankedByPayback = rankByFastestPayback(scored);
    // Rental Income vs Cost (engine11-ranking-tracks-spec.md, mandatory
    // track): "where does this property pay for itself fastest through
    // rent". totalDevelopmentCost = sim.baselineCost, the same "Money you'll
    // need" figure shown elsewhere, so the yield ratio and the cost-
    // reconciliation fix above are reading the same source of truth.
    const rankedByRentalIncome = rankByRentalIncome(
      scored,
      (r) => r.sim.baselineCost,
    );

    return {
      eligible: ranked,
      eligibleByBuilding: rankedByBuilding,
      eligibleByPeaceOfMind: rankedByPeaceOfMind,
      eligibleByPayback: rankedByPayback,
      eligibleByRentalIncome: rankedByRentalIncome,
      // GAP FIX (filed): the `portfolio` useMemo below reads
      // result.allEligibleScored to find candidates for
      // runPortfolioOptimization. This field was never set here, so
      // scoredPool was always [], isPortfolioEligible never had real
      // candidates past the initial gate math, and the $1M+ split panel
      // could never render regardless of capital entered. `scored` is
      // already the full eligible+scored pool computed just above (the
      // same pool `ranked`/rankedByBuilding/etc. are all derived from),
      // so this is just exposing it rather than adding new computation.
      allEligibleScored: scored,
      totalScreened: cityDistricts.length,
      totalEligible: sims.length,
      insufficientCapital: false,
    };
  }, [ran, city, capitalNgn, hasLandOverride, landOverrideValue]);

  // ---------- Portfolio mode (Markowitz split across districts) ----------
  // Gated by isPortfolioEligible (capital comfortably clears the cost of
  // more than one build). Reuses result.allEligibleScored so this doesn't
  // redo the single-district land-size search / scoring pass -- it only
  // re-runs the Monte Carlo for the top few candidates with shared shocks
  // (see runPortfolioOptimization) so their ROI series are correlated.
  const [portfolioTab, setPortfolioTab] = useState("balanced"); // "aggressive" | "balanced" | "conservative"
  const [portfolioPdfGenerating, setPortfolioPdfGenerating] = useState(false);
  // Downloading/sharing the stacked per-district detail cards shown for a
  // selected cluster (see selectedCluster below) -- one shared action pair
  // for the whole cluster instead of a Share/Download row duplicated on
  // every stacked card (DistrictCard's own row is suppressed there via
  // hideActions).
  const [clusterActionsGenerating, setClusterActionsGenerating] =
    useState(false);
  // Which cluster-group option (req #3) is expanded to show its
  // constituent-district breakdown (req #4). Keyed by the cluster's `key`
  // (sorted district-index string), reset whenever the tab changes since
  // cluster keys aren't comparable across tiers.
  const [expandedClusterKey, setExpandedClusterKey] = useState(null);
  // Which cluster-group option the user has picked to actually use, as
  // opposed to just peeking at its breakdown. Once set, "Split your capital
  // across districts" (and everything downstream of it -- Best Location/
  // Capital Ranked, the PDF export) mirrors THIS cluster's districts/weights
  // instead of the tier's default (unconstrained-then-capped) split. Reset
  // whenever the tab changes, same as expandedClusterKey, since a selection
  // made under Balanced has no meaning once you're looking at Conservative.
  const [selectedClusterKey, setSelectedClusterKey] = useState(null);
  useEffect(() => {
    setExpandedClusterKey(null);
    setSelectedClusterKey(null);
  }, [portfolioTab]);
  const portfolio = useMemo(() => {
    if (!result || result.insufficientCapital || result.overCapitalCeiling)
      return null;
    const pool = result.allEligibleScored || [];
    if (pool.length < 2) return null;
    const cheapestBaselineCost = pool.reduce(
      (min, r) =>
        Number.isFinite(r?.sim?.baselineCost)
          ? Math.min(min, r.sim.baselineCost)
          : min,
      Infinity,
    );
    if (!isPortfolioEligible(capitalNgn, cheapestBaselineCost)) return null;
    return runPortfolioOptimization(pool, capitalNgn);
  }, [result, capitalNgn]);

  const activeFrontierEntry = useMemo(() => {
    if (!portfolio) return null;
    return (
      portfolio.frontier.find((f) => f.label === portfolioTab) ||
      portfolio.frontier[0]
    );
  }, [portfolio, portfolioTab]);

  // The cluster the user actually selected (if any) for the active tab.
  // Cleared automatically if it's not found (e.g. stale key after a capital
  // edit regenerates cluster options with new keys).
  const selectedCluster = useMemo(() => {
    if (!selectedClusterKey || !activeFrontierEntry?.clusterOptions)
      return null;
    return (
      activeFrontierEntry.clusterOptions.find(
        (c) => c.key === selectedClusterKey,
      ) || null
    );
  }, [selectedClusterKey, activeFrontierEntry]);

  // What "Split your capital across districts" actually displays: the
  // selected cluster's own districts/weights/ROI when one is chosen,
  // otherwise the tier's default split (activeFrontierEntry itself). Shaped
  // identically either way (weights/expectedRoi/districtCount) so the render
  // code and every downstream consumer (Best Location/Capital Ranked, PDF
  // export) doesn't need to branch on which source it came from.
  const displayedSplit = useMemo(() => {
    if (!activeFrontierEntry) return null;
    if (!selectedCluster) return activeFrontierEntry;
    return {
      ...activeFrontierEntry,
      weights: selectedCluster.allocations,
      expectedRoi: selectedCluster.expectedRoi,
      variance: selectedCluster.variance,
      districtCount: selectedCluster.size,
    };
  }, [activeFrontierEntry, selectedCluster]);

  // Once capital clears the portfolio threshold, the "Best Location/Capital
  // Ranked" list stops being the single-district scenario ranking and
  // instead mirrors whichever split is currently shown above -- the
  // selected cluster if one is picked, otherwise the tier's default split --
  // same districts, same capital split, ranked by allocation size instead of
  // scenario-appearance count.
  //
  // NOTE: this deliberately reads displayedSplit.weights, which is always
  // exactly what "Split your capital across districts" is showing right now
  // (see displayedSplit above), so this list can never disagree with it --
  // whether that's the default tier split or a user-selected cluster.
  //
  // Falls back to the scenario-based allScenarioRanking below $1M / below
  // the 1.5x multiple gate, where there's no portfolio/split to mirror.
  const portfolioLeaderboardEntries = useMemo(() => {
    if (!portfolio || !displayedSplit) return null;
    const pool = result?.allEligibleScored || [];
    return [...displayedSplit.weights]
      .filter((w) => w.weight > 0.005)
      .sort((a, b) => b.weight - a.weight)
      .map((w) => {
        const cand = portfolio.candidates.find((c) => c.id === w.id);
        const full = pool.find((r) => r.id === w.id);
        return {
          id: w.id,
          district: cand?.district || full?.district,
          derived: full?.derived,
          weight: w.weight,
          capitalNgn: w.capitalNgn,
        };
      })
      .filter((e) => e.district);
  }, [portfolio, displayedSplit, result]);

  // Aggressive is single-district (1 weight = 100%), so
  // portfolioLeaderboardEntries would only ever contain that one district.
  // "Best Location/Capital Ranked" on the Aggressive tab is meant to show
  // the FULL ranked list of good locations (per user override), not just
  // the single chosen one -- so on that tab it always uses the
  // scenario-agreement master ranking (allScenarioRanking) instead, same
  // as the no-portfolio-yet fallback. Balanced/Conservative are unaffected
  // and keep using the real portfolio split entries (when the list is even
  // shown for those tabs -- see visibility check at the render site).
  const effectiveLeaderboardEntries =
    portfolioTab === "aggressive" ? null : portfolioLeaderboardEntries;

  // Which of the four ranked scenarios is currently on screen.
  const activeList = useMemo(() => {
    if (!result || result.insufficientCapital || result.overCapitalCeiling)
      return [];
    if (viewMode === "building") return result.eligibleByBuilding;
    if (viewMode === "peace") return result.eligibleByPeaceOfMind;
    if (viewMode === "payback") return result.eligibleByPayback;
    return result.eligible;
  }, [result, viewMode]);

  // Cards start collapsed; the accordion `onToggle` handler on each
  // DistrictCard is the only thing that opens one (and only one) at a time.

  const radarData = useMemo(() => {
    if (!activeList.length) return [];
    const keys = Object.keys(activeList[0].score.indicators);
    return keys.map((k) => {
      const row = { indicator: k };
      activeList.forEach((r) => {
        row[r.district.name] = Math.round(r.score.indicators[k]);
      });
      return row;
    });
  }, [activeList]);

  // Cross-strategy radar: takes the #1 pick from each of the four ranking
  // modes (Best Value, Bigger Building, Peace of Mind, Fastest Payback) —
  // which can each be a different district, and plots all four on the same
  // 8-indicator axes so you can see what you trade away by choosing one
  // strategy over another, even when the underlying district changes.
  const MODE_COMPARISON = [
    { key: "eligible", label: "Best Value", color: T.accent },
    { key: "eligibleByBuilding", label: "Bigger Building", color: T.purple },
    { key: "eligibleByPeaceOfMind", label: "Peace of Mind", color: T.green },
    { key: "eligibleByPayback", label: "Fastest Payback", color: T.amber },
  ];
  const modeComparison = useMemo(() => {
    if (!result || result.insufficientCapital || result.overCapitalCeiling)
      return [];
    return MODE_COMPARISON.map((m) => ({
      ...m,
      pick: result[m.key] && result[m.key][0],
    })).filter((m) => m.pick);
  }, [result]);
  // Default the 4th strategy series to hidden (cap visible series at 3) whenever
  // the set of strategy labels changes; a legend click can still toggle any of them.
  useEffect(() => {
    if (modeComparison.length > 3) {
      const labels = modeComparison.map((m) => m.label);
      setHiddenStrategySeries((prev) => {
        const stillValid = prev.filter((l) => labels.includes(l));
        return stillValid.length ? stillValid : [labels[labels.length - 1]];
      });
    } else {
      setHiddenStrategySeries([]);
    }
  }, [modeComparison]);

  const modeRadarData = useMemo(() => {
    if (!modeComparison.length) return [];
    const keys = Object.keys(modeComparison[0].pick.score.indicators);
    return keys.map((k) => {
      const row = { indicator: k };
      modeComparison.forEach((m) => {
        row[m.label] = Math.round(m.pick.score.indicators[k]);
      });
      return row;
    });
  }, [modeComparison]);

  // ---------- Master ranking: every plausible "best district" scenario ----------
  // Flattens all four top-3 lists (Best Value / Bigger Building / Peace of
  // Mind / Fastest Payback) into one clickable table. A district that shows
  // up as #1 or #2 under several different lenses is a much stronger overall
  // recommendation than one that only wins a single narrow lens, this
  // surfaces that instead of making the user flip between four tabs to spot
  // it themselves.
  const SCENARIO_MODES = [
    { key: "eligible", mode: "value", label: "Best Value", color: T.accent },
    {
      key: "eligibleByBuilding",
      mode: "building",
      label: "Bigger Building",
      color: T.purple,
    },
    {
      key: "eligibleByPeaceOfMind",
      mode: "peace",
      label: "Peace of Mind",
      color: T.green,
    },
    {
      key: "eligibleByPayback",
      mode: "payback",
      label: "Fastest Payback",
      color: T.amber,
    },
  ];
  const allScenarioRanking = useMemo(() => {
    if (!result || result.insufficientCapital || result.overCapitalCeiling)
      return [];
    const byDistrict = new Map();
    SCENARIO_MODES.forEach(({ key, mode, label, color }) => {
      const list = result[key] || [];
      list.forEach((r, i) => {
        const entry = byDistrict.get(r.id) || {
          id: r.id,
          district: r.district,
          score: r.score,
          derived: r.derived,
          sim: r.sim,
          funding: r.funding,
          appearances: [],
        };
        entry.appearances.push({ mode, label, color, rank: i + 1 });
        byDistrict.set(r.id, entry);
      });
    });
    return [...byDistrict.values()].sort((a, b) => {
      if (b.appearances.length !== a.appearances.length)
        return b.appearances.length - a.appearances.length;
      const aBestRank = Math.min(...a.appearances.map((x) => x.rank));
      const bBestRank = Math.min(...b.appearances.map((x) => x.rank));
      if (aBestRank !== bBestRank) return aBestRank - bBestRank;
      return b.score.overall - a.score.overall;
    });
  }, [result]);

  // ---------- Head-to-head: any two districts from the master ranking pool ----------
  // Presentation of already-computed per-district data, every district that
  // appears anywhere in allScenarioRanking already carries its own sim/derived
  // results, so picking any two here introduces no new computation.
  const [h2hIdA, setH2hIdA] = useState(null);
  const [h2hIdB, setH2hIdB] = useState(null);
  useEffect(() => {
    if (!allScenarioRanking.length) {
      setH2hIdA(null);
      setH2hIdB(null);
      return;
    }
    setH2hIdA((prev) =>
      prev && allScenarioRanking.some((r) => r.id === prev)
        ? prev
        : (allScenarioRanking[0]?.id ?? null),
    );
    setH2hIdB((prev) =>
      prev && allScenarioRanking.some((r) => r.id === prev)
        ? prev
        : (allScenarioRanking[1]?.id ?? allScenarioRanking[0]?.id ?? null),
    );
  }, [allScenarioRanking]);
  const h2hEntryA = allScenarioRanking.find((r) => r.id === h2hIdA) || null;
  const h2hEntryB = allScenarioRanking.find((r) => r.id === h2hIdB) || null;
  const h2hRadarData = useMemo(() => {
    if (!h2hEntryA || !h2hEntryB) return [];
    const keys = Object.keys(h2hEntryA.score.indicators);
    return keys.map((k) => ({
      indicator: k,
      [h2hEntryA.district.name]: Math.round(h2hEntryA.score.indicators[k]),
      [h2hEntryB.district.name]: Math.round(h2hEntryB.score.indicators[k]),
    }));
  }, [h2hEntryA, h2hEntryB]);

  // Jump to a district's card under whichever scenario tab shows it, then
  // scroll it into view. Runs after the tab switch commits so the card
  // exists in the DOM to scroll to.
  const [pendingScrollId, setPendingScrollId] = useState(null);
  // Which single district (if any) the user explicitly picked from the
  // "Best Location/Capital Ranked" list. Only this one renders in the
  // detail list below, picking a new one replaces it, and nothing shows
  // until a first pick is made. Reset whenever the tab changes -- same
  // reasoning as expandedClusterKey/selectedClusterKey above: a district
  // picked from Aggressive's ranked list has no meaning once you're on
  // Balanced/Conservative (where that ranked list isn't even shown), so it
  // shouldn't keep spilling over into the detail card there.
  const [selectedDistrictId, setSelectedDistrictId] = useState(null);
  useEffect(() => {
    setSelectedDistrictId(null);
  }, [portfolioTab]);
  // The status overlay is fixed and never scrolls the page. As it fades out
  // (status -> skeleton), bring the results area into view; the skeleton is
  // replaced in place by the real results, so the position holds.
  useEffect(() => {
    if (processingPhase !== "skeleton") return;
    document
      .getElementById("homes-processing-status")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [processingPhase]);
  useEffect(() => {
    if (!pendingScrollId) return;
    const el =
      document.getElementById(`district-row-${pendingScrollId}`) ||
      document.getElementById(`district-${pendingScrollId}`);
    if (el) {
      // Only nudge the page when the row is off-screen or tucked under the
      // header; if it's already comfortably in view, the inline panel just
      // opens in place without any scrolling.
      const top = el.getBoundingClientRect().top;
      if (top < 72 || top > window.innerHeight * 0.6) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      setPendingScrollId(null);
    }
  }, [pendingScrollId, activeList]);
  function jumpToDistrict(districtId, mode) {
    if (mode !== viewMode) {
      const label =
        SCENARIO_MODES.find((m) => m.mode === mode)?.label ??
        {
          value: "Best Value",
          building: "Bigger Building",
          peace: "Peace of Mind",
          payback: "Fastest Payback",
        }[mode];
      pushToast(`Switched to "${label}" to show this district`, "default");
    }
    setViewMode(mode);
    setPendingScrollId(districtId);
    setSelectedDistrictId(districtId);
    setExpandedIds([districtId]);
    // Picking a single district from the ranked list should replace any
    // stacked cluster view (see selectedCluster render above), not stack
    // alongside it.
    setSelectedClusterKey(null);
  }

  const resultsReady =
    processingPhase === "done" && !!result && !result.overCapitalCeiling && !result.insufficientCapital;
  // A finished run opens the results page; Back returns to the form.
  useEffect(() => {
    if (resultsReady) {
      setView("results");
      if (typeof window !== "undefined") window.scrollTo(0, 0);
    }
  }, [resultsReady]);
  const goToView = (v) => {
    setView(v);
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  };

  const engineCtx = {
    canViewResults: resultsReady && view === "form",
    viewResults: () => goToView("results"),
    MODE_COMPARISON,
    SCENARIO_MODES,
    SKELETON_PHASE_MS_FULL,
    SKELETON_PHASE_MS_LIGHT,
    T,
    activeFrontierEntry,
    activeList,
    allScenarioRanking,
    capitalAmount,
    capitalCurrency,
    capitalNgn,
    capitalTooLow,
    cities,
    city,
    clearPhaseTimers,
    clusterActionsGenerating,
    compareView,
    debounceRef,
    dismissToast,
    displayedSplit,
    districtCountForCity,
    effectiveLeaderboardEntries,
    expandedClusterKey,
    expandedIds,
    firstInputsRef,
    fxBannerDismissed,
    globalScenario,
    h2hEntryA,
    h2hEntryB,
    h2hIdA,
    h2hIdB,
    h2hRadarData,
    handleCurrencyChange,
    handleLandUnitChange,
    hasLandOverride,
    hasRunBefore,
    hiddenStrategySeries,
    indicators,
    inputsDirty,
    isCapitalValid,
    isMobile,
    isOverSoftCap,
    jumpToDistrict,
    landOverrideValue,
    landSizeOverrideSqm,
    landUnit,
    landUnits,
    modeComparison,
    modeRadarData,
    openBadgeTooltip,
    pendingScrollId,
    phaseTimersRef,
    phraseDurations,
    portfolio,
    portfolioLeaderboardEntries,
    portfolioPdfGenerating,
    portfolioTab,
    processingPhase,
    pushToast,
    radarData,
    ran,
    result,
    runNow,
    selectedCluster,
    selectedClusterKey,
    selectedDistrictId,
    setCapitalAmount,
    setCapitalCurrency,
    setCity,
    setClusterActionsGenerating,
    setCompareView,
    setExpandedClusterKey,
    setExpandedIds,
    setFxBannerDismissed,
    setGlobalScenario,
    setH2hIdA,
    setH2hIdB,
    setHasRunBefore,
    setHiddenStrategySeries,
    setInputsDirty,
    setLandSizeOverrideSqm,
    setLandUnit,
    setOpenBadgeTooltip,
    setPendingScrollId,
    setPhraseDurations,
    setPortfolioPdfGenerating,
    setPortfolioTab,
    setProcessingPhase,
    setRan,
    setSelectedClusterKey,
    setSelectedDistrictId,
    setShowComparisonMobile,
    setShowLandOverride,
    setShowToolkitPrompt,
    setThemeMode,
    setToasts,
    setViewMode,
    showComparisonMobile,
    showLandOverride,
    showToolkitPrompt,
    themeMode,
    toasts,
    user,
    viewMode,
    // TODO: no local variable named `district` exists at this scope, and it
    // wasn't clear from context which district this key is meant to carry
    // (the per-row `district` values only exist inside the .map/.reduce
    // loops above). Wire this up to whatever the header/inputs section
    // actually needs -- possibly the district behind `selectedDistrictId`.
    district: undefined,
    DistrictCard,
  };

  return (
    <ThemeContext.Provider value={T}>
      <div
        className="hm-shell"
        data-view={view === "results" && resultsReady ? "results" : "form"}
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "calc(100dvh - 69px)",
          width: "100%",
          maxWidth: "100vw",
          overflowX: "clip",
          // LOC8d: flat ivory, no gradient.
          backgroundColor: "var(--ivory, #faf6ec)",
          backgroundImage: "none",
          color: T.pri,
          fontFamily: T.mono,
          position: "relative",
          zIndex: 0,
          transition: "background 0.25s ease, color 0.25s ease",
          // FixedPageAdBar reserved no space at all here — this container
          // had no bottom padding, so its fixed bottom bar could sit
          // directly over the page's last bit of content. AdUnit's
          // mobile-bar publishes --ad-mobile-bar-h (0px on desktop / when
          // it fails to load), so this reserves exactly its real height.
          // desktop-top-bar is `position: fixed` too now and publishes
          // --ad-desktop-bar-h the same way — added here so desktop
          // content doesn't end up hidden behind that bar either. Only
          // one of the two is ever nonzero at a given viewport width.
          paddingBottom: "calc(var(--ad-mobile-bar-h, 0px) + var(--ad-desktop-bar-h, 0px))",
        }}
      >
        {/* Per direct decision: desktop now mirrors mobile-bar exactly —
            `position: fixed`, pinned to the bottom of the viewport,
            floating over content (see AdUnit.tsx's `desktop-top-bar`
            branch). Mounting position no longer matters for either unit
            since `fixed` doesn't depend on DOM order the way the earlier
            `sticky` treatment did — left at the top of this container
            purely for readability, not because it has to be. */}
        {/* On-page ads are switched off: the AdUnit bars are intentionally not rendered. */}
        <HomesEngineHeader ctx={engineCtx} />
        {view === "form" || !resultsReady ? (
          <HomesEngineInputsSection ctx={engineCtx} />
        ) : (
          // Results are their own page: no form above them, just a way back.
          <div className="hm-results">
            <div className="hm-results-head">
              <ModuleEyebrow
                step="Step 2 of 2"
                back={{ label: "Back", ariaLabel: "Back to the budget form", onClick: () => goToView("form") }}
              />
              <h1>Your results</h1>
              <p>How your budget fits in {city}.</p>
            </div>
            <div className="hm-results-body">
              <HomesEnginePortfolioSection ctx={engineCtx} />
              <HomesEngineRankingSection ctx={engineCtx} />
              <HomesEngineComparisonSectionA ctx={engineCtx} />
              <HomesEngineComparisonSectionB ctx={engineCtx} />
              <HomesEngineDetailSection ctx={engineCtx} />
            </div>
          </div>
        )}
      </div>
    </ThemeContext.Provider>
  );
}