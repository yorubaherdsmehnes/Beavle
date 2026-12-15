// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Section of the main HomesEngine
// component's results view, fed via the `engineCtx` bag built in
// HomesEngine.tsx.
import { useState, useMemo, useEffect, useRef, useContext } from "react";
import {
  MapPin, TrendingUp, ShieldCheck, AlertTriangle, ChevronDown, Info, Sun, Moon, ArrowRight,
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
  Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
} from "recharts";
import { ThemeContext, CURRENCIES, formatLandSize } from "../lib/sharedUi";
import { fmtMoney, scoreLight } from "../lib/exportOrchestration";
import { shareText, buildAiPrompt } from "../lib/shareTextBuilders";
import { buildWhatsAppNarrative } from "../lib/districtNarrator";
import { captureExpandedHomesCharts } from "../lib/chartCapture";
import {
  isLowConfidence, hardExcludeLowConfidence, softPenalizeLowConfidence,
  rankByBestValue as rankByBestValueSpec, rankByRentalIncome, getStoreysBuiltFromBudget,
  describeStoreys,
} from "../lib/rankingAlgorithms";
import { useUser } from "@/hooks/useUser";
import { logHomesShare, logReportExport } from "@/lib/engine-session/client";
import InputField from "@/shared/InputField";
import DistrictCard from "../cards/DistrictCard";

export default function HomesEngineComparisonSectionA({ ctx }) {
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
  return (
    <>
                {/* Scenario toggle: same land size + capital, different ranking priorities.
                Item 18, single-row segmented control, descriptions collapsed behind an
                info icon per option instead of permanently-visible paragraph cards. */}
                {/* <div
                  style={{
                    marginBottom: 22,
                    animation: "fadeUp 0.4s ease-out both",
                    animationDelay: "3100ms",
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      color: T.dim,
                      textTransform: "uppercase",
                      marginBottom: 10,
                    }}
                  >
                    Ranking scenario
                  </div>
                  <div
                    style={{
                      display: "flex",
                      background: T.surf,
                      border: `1px solid ${T.border}`,
                      borderRadius: 10,
                      padding: 3,
                      gap: 4,
                      overflowX: isMobile ? "auto" : "visible",
                    }}
                  >
                    {[
                      {
                        mode: "value",
                        label: "Best Value",
                        color: T.accent,
                        desc: "Balanced score, profit, ROI, budget fit, and downside risk together",
                      },
                      {
                        mode: "building",
                        label: "Bigger Building",
                        color: T.purple,
                        desc: "Same land size & budget, ranks by how much of the permitted building (and floors) you can afford, ahead of cheaper land",
                      },
                      {
                        mode: "peace",
                        label: "Peace of Mind",
                        color: T.green,
                        desc: "For investing from a distance, ranks by highest odds of profit, lowest overrun risk, and the smallest funding gap",
                      },
                      {
                        mode: "payback",
                        label: "Fastest Payback",
                        color: T.amber,
                        desc: "Ranks by how soon the project turns cash-positive, fastest-selling markets and shortest builds first",
                      },
                    ].map((opt) => {
                      const active = viewMode === opt.mode;
                      const tooltipKey = `scenario:${opt.mode}`;
                      const isOpen = openBadgeTooltip === tooltipKey;
                      return (
                        <div
                          key={opt.mode}
                          style={{
                            position: "relative",
                            flex: isMobile ? "0 0 auto" : 1,
                            display: "flex",
                          }}
                        >
                          <button
                            onClick={() => setViewMode(opt.mode)}
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 8,
                              padding: "9px 12px",
                              borderRadius: 8,
                              cursor: "pointer",
                              border: "none",
                              whiteSpace: "nowrap",
                              background: active
                                ? `${opt.color}1c`
                                : "transparent",
                              color: active ? opt.color : T.sec,
                              fontSize: 14.5,
                              fontWeight: 700,
                            }}
                          >
                            {opt.label}
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenBadgeTooltip(isOpen ? null : tooltipKey);
                              }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                cursor: "pointer",
                                opacity: 0.75,
                              }}
                            >
                              <Info size={12} />
                            </span>
                          </button>
                          {isOpen && (
                            <div
                              style={{
                                position: "absolute",
                                top: "calc(100% + 6px)",
                                left: 0,
                                zIndex: 6,
                                width: 220,
                                background: T.raised,
                                border: `1px solid ${T.border}`,
                                borderRadius: 8,
                                padding: "8px 10px",
                                fontSize: 14,
                                color: T.sec,
                                lineHeight: 1.5,
                                boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
                              }}
                            >
                              {opt.desc}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div> */}

                {/* Single selectable comparison surface: only one view renders at
                a time, chosen explicitly, instead of several sections all
                answering "which one wins." Radar / Strategy / Table /
                Head-to-Head are mutually exclusive tabs on one surface. */}
                {/* Mobile: comparison views (radar / strategy / table / head-to-head)
                are an explicit secondary mode the user opts into, rather than
                sitting inline in the default scroll path (item 19). */}
                {/* {isMobile &&
                  (radarData.length > 0 || modeRadarData.length > 0) &&
                  !showComparisonMobile && (
                    <button
                      onClick={() => setShowComparisonMobile(true)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 14px",
                        borderRadius: 10,
                        cursor: "pointer",
                        marginBottom: 22,
                        border: `1px solid ${T.border}`,
                        background: T.surf,
                        color: T.pri,
                        fontFamily: "inherit",
                      }}
                    >
                      <span style={{ fontSize: 14, fontWeight: 600 }}>
                        Compare districts (radar, table, head-to-head)
                      </span>
                      <span style={{ fontSize: 14, color: T.accent }}>
                        Open →
                      </span>
                    </button>
                  )} */}
    </>
  );
}