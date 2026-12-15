// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Section of the main HomesEngine
// component's results view, fed via the `engineCtx` bag built in
// HomesEngine.tsx.
import { publicError } from "@/lib/errors/client";
import { useState, useMemo, useEffect, useRef, useContext } from "react";
import {
  MapPin, TrendingUp, ShieldCheck, AlertTriangle, ChevronDown, Info, Sun, Moon, ArrowRight,
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
  Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
} from "recharts";
import { ThemeContext, CURRENCIES, formatLandSize } from "../lib/sharedUi";
import { fmtMoney, scoreLight, buildHomesCardReportArgs } from "../lib/exportOrchestration";
// generateHomesClusterReportPdf pulls in pdf-lib; loaded on demand at the
// export click-handler below instead of statically here, so pdf-lib isn't
// part of this section's (and every DistrictCard-rendering section's)
// initial bundle. generateHomesCardReportPdf / generateHomesPortfolioReportPdf
// were imported here but never called from this file — removed.
import { shareText, buildAiPrompt } from "../lib/shareTextBuilders";
import { buildWhatsAppNarrative } from "../lib/districtNarrator";
import { captureExpandedHomesCharts } from "../lib/chartCapture";
import {
  isLowConfidence, hardExcludeLowConfidence, softPenalizeLowConfidence,
  rankByBestValue as rankByBestValueSpec, rankByRentalIncome, getStoreysBuiltFromBudget,
  describeStoreys,
} from "../lib/rankingAlgorithms";
import { useUser } from "@/hooks/useUser";
import { useAccessUser } from "@/hooks/useEntitlement";
import { isPdfAdFree } from "@/shared/HideIfAdFree";
import { fetchHomesPdfAd } from "../reports/fetchHomesPdfAd";
import { logHomesShare, logReportExport } from "@/lib/engine-session/client";
import InputField from "@/shared/InputField";
import DistrictCard from "../cards/DistrictCard";

export default function HomesEngineDetailSection({ ctx }) {
  // homes_pdf_printout tier gate for the cluster PDF export below.
  const accessUser = useAccessUser();
  const {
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
    district,
    DistrictCard,
  } = ctx;
  // Scroll-on-reveal: the cluster stack lives well below the "Cluster
  // group options" button that opens it (that button is up in the
  // portfolio section; this renders further down the page), so without
  // this the newly-revealed cards just silently appear off-screen and
  // the user has to go hunting for them. Mirrors DistrictCard's own
  // scroll-on-open effect: fire off the actual state transition (not
  // the click), so it's correct regardless of what triggered it, and
  // only fires on a real open, not on first render already-selected.
  // (Single-district picks from the ranked list already get their own,
  // more precise scroll via `pendingScrollId` in HomesEngine.tsx --
  // this only needs to cover the multi-district cluster case.)
  const detailSectionRef = useRef(null);
  const wasClusterOpenRef = useRef(false);
  useEffect(() => {
    const isOpen = Boolean(selectedCluster);
    if (isOpen && !wasClusterOpenRef.current) {
      detailSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
    wasClusterOpenRef.current = isOpen;
  }, [selectedCluster, selectedClusterKey]);
  return (
    <>
                <div
                  ref={detailSectionRef}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 20,
                    margin: isMobile ? "0 16px 40px" : "0 24px 48px",
                  }}
                >
                  {(() => {
                    // A selected cluster (multi-district) takes priority:
                    // show every one of its districts stacked as a full
                    // detail card, with one shared Share/Download footer
                    // for the whole stack rather than one per card.
                    if (selectedCluster) {
                      const pool = result?.allEligibleScored || [];
                      const entries = selectedCluster.allocations
                        .filter((a) => a.weight > 0.005)
                        .map((a) => pool.find((r) => r.id === a.id))
                        .filter(Boolean);
                      if (entries.length === 0) return null;
                      return (
                        <>
                          {entries.map((r, i) => (
                            <div
                              key={r.id}
                              style={{ animation: "fadeUp 0.45s ease-out both" }}
                            >
                              <DistrictCard
                                rank={i + 1}
                                districtId={r.id}
                                district={r.district}
                                derived={r.derived}
                                sim={r.sim}
                                score={r.score}
                                unitMix={r.unitMix}
                                funding={r.funding}
                                fundingStrategy={r.fundingStrategy}
                                drawdownPlan={r.drawdownPlan}
                                capitalNgn={capitalNgn}
                                displayCurrency={capitalCurrency}
                                recommendedLandSizeSqm={r.recommendedLandSizeSqm}
                                displayLandUnit={landUnit}
                                expanded={expandedIds.includes(r.id)}
                                globalScenario={globalScenario}
                                revealBaseDelay={0}
                                pushToast={pushToast}
                                hideActions
                                onToggle={() =>
                                  setExpandedIds((prev) =>
                                    prev.includes(r.id)
                                      ? prev.filter((id) => id !== r.id)
                                      : [...prev, r.id],
                                  )
                                }
                              />
                            </div>
                          ))}
                          <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
                            <button
                              onClick={(e) => {
                                // ONE combined share, not one navigator.share()
                                // call per district: navigator.share() can only
                                // run once per user gesture, so firing it in a
                                // loop threw/no-opped on every district after
                                // the first. Concatenate every district's
                                // narrative into a single share instead.
                                const target = e.currentTarget;
                                const combinedText = entries
                                  .map((r) =>
                                    buildWhatsAppNarrative({
                                      district: r.district,
                                      derived: r.derived,
                                      sim: r.sim,
                                      unitMix: r.unitMix,
                                      funding: r.funding,
                                      fundingStrategy: r.fundingStrategy,
                                      scenario: "Base",
                                      score: r.score,
                                      currency: capitalCurrency,
                                    }),
                                  )
                                  .join("\n\n---\n\n");
                                shareText(
                                  combinedText,
                                  `${entries.length} districts \u2014 WaVES Cluster Assessment`,
                                  target,
                                );
                                if (user?.id) {
                                  entries.forEach((r) =>
                                    void logHomesShare(
                                      user.id,
                                      r.district.name,
                                      r.district.city ?? null,
                                      "Base",
                                      buildAiPrompt({
                                        district: r.district,
                                        derived: r.derived,
                                        sim: r.sim,
                                        unitMix: r.unitMix,
                                        funding: r.funding,
                                        fundingStrategy: r.fundingStrategy,
                                        scenario: "Base",
                                        score: r.score,
                                        currency: capitalCurrency,
                                      }),
                                    ),
                                  );
                                }
                              }}
                              style={{
                                flex: 1,
                                padding: "11px",
                                borderRadius: 12,
                                border: "none",
                                background: T.raised,
                                color: T.pri,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Share summary
                            </button>
                            <button
                              onClick={async () => {
                                // ONE combined PDF/download for the whole
                                // cluster, not one generateHomesCardReportPdf
                                // call (= one browser download) per district.
                                // Browsers block/gate every automatic download
                                // past the first triggered from a single click,
                                // so looping exportAssessmentPDF per district
                                // only ever delivered the first file.
                                setClusterActionsGenerating(true);
                                try {
                                  const args = entries.map((r) =>
                                    buildHomesCardReportArgs({
                                      district: r.district,
                                      derived: r.derived,
                                      sim: r.sim,
                                      unitMix: r.unitMix,
                                      funding: r.funding,
                                      fundingStrategy: r.fundingStrategy,
                                      scenario: "Base",
                                      score: r.score,
                                      displayCurrency: capitalCurrency,
                                      recommendedLandSizeSqm: r.recommendedLandSizeSqm,
                                      displayLandUnit: landUnit,
                                      drawdownPlan: r.drawdownPlan,
                                    }),
                                  );
                                  const { generateHomesClusterReportPdf } = await import(
                                    "../reports/generateDistrictCardPdf"
                                  );
                                  const adCreative = isPdfAdFree(accessUser.tier)
                                    ? null
                                    : await fetchHomesPdfAd();
                                  await generateHomesClusterReportPdf(
                                    args,
                                    `${city || "cluster"}_${entries.length}_district_assessment.pdf`.replace(/\s+/g, "_"),
                                    adCreative,
                                  );
                                  if (user?.id) {
                                    entries.forEach((r, i) =>
                                      void logReportExport(user.id, "homes", args[i].fileName, {
                                        compliance: null,
                                        viability: null,
                                        risk: null,
                                        funding: null,
                                        homes: {
                                          district: r.district.name,
                                          city: r.district.city ?? null,
                                          scenario: "Base",
                                          rank: null,
                                        },
                                      }),
                                    );
                                  }
                                } catch (err) {
                                  const errorText = publicError(err, "homes/HomesEngineDetailSection:cluster pdf");
                                  if (pushToast) {
                                    pushToast(
                                      errorText,
                                      "warn",
                                    );
                                  } else {
                                    alert(errorText);
                                  }
                                } finally {
                                  setClusterActionsGenerating(false);
                                }
                              }}
                              disabled={clusterActionsGenerating}
                              style={{
                                flex: 1,
                                padding: "11px",
                                borderRadius: 12,
                                border: "none",
                                background: `${T.accent}14`,
                                color: T.accent,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: clusterActionsGenerating ? "default" : "pointer",
                                opacity: clusterActionsGenerating ? 0.7 : 1,
                              }}
                            >
                              {clusterActionsGenerating
                                ? "Generating…"
                                : "Download report (.pdf)"}
                            </button>
                          </div>
                        </>
                      );
                    }
                    // Single-district picks now open inline, directly under
                    // their row in the ranked list (HomesEngineRankingSection).
                    return null;
                  })()}
                </div>

    </>
  );
}