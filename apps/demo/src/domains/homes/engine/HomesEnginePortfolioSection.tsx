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
import { fmtMoney, scoreLight } from "../lib/exportOrchestration";
// generateHomesPortfolioReportPdf pulls in pdf-lib; loaded on demand at the
// export click-handler below instead of statically here. generateHomesCardReportPdf /
// generateHomesClusterReportPdf were imported here but never called — removed.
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

export default function HomesEnginePortfolioSection({ ctx }) {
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
                {/* Portfolio mode: only appears once capital clears the
                threshold to realistically fund more than one build (see
                isPortfolioEligible). Offers a Markowitz-style split across
                a few districts as an alternative to going all-in on one. */}
                {portfolio && activeFrontierEntry && (
                  <div
                    style={{
                      marginBottom: 28,
                      background: T.surf,
                      borderRadius: T.radius.lg,
                      padding: 22,
                      boxShadow: T.shadowCard,
                      animation: "fadeUp 0.4s ease-out both",
                      animationDelay: "600ms",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 10,
                        marginBottom: 4,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: T.pri, fontFamily: T.display, letterSpacing: "-0.01em" }}>
                          Split your capital across districts
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          setPortfolioPdfGenerating(true);
                          try {
                            const portfolioFileName =
                              `portfolio_${(city || "portfolio").replace(/[^a-z0-9]+/gi, "_")}.pdf`;
                            const { generateHomesPortfolioReportPdf } = await import(
                              "../reports/generatePortfolioPdf"
                            );
                            await generateHomesPortfolioReportPdf({
                              city,
                              capitalLabel: `${capitalAmount?.toLocaleString?.() ?? capitalAmount} ${capitalCurrency}`,
                              frontier: portfolio.frontier,
                              candidates: portfolio.candidates,
                              fmtMoneyValue: (n) => fmtMoney(n, capitalCurrency),
                              fileName: portfolioFileName,
                            });
                            // Audit log, same reasoning/pattern as the
                            // single-district and cluster exports above
                            // (see exportAssessmentPDF's logReportExport
                            // call): HOMES never goes through
                            // EngineActionsMenu's logReportExport path, so
                            // each of its export buttons logs directly.
                            // Fire-and-forget -- the file's already
                            // downloaded by the time this resolves.
                            if (user?.id) {
                              void logReportExport(user.id, "homes", portfolioFileName, {
                                compliance: null,
                                viability: null,
                                risk: null,
                                funding: null,
                                homes: {
                                  district: null,
                                  city: city || null,
                                  scenario: "Portfolio split",
                                  rank: null,
                                  portfolio: {
                                    capitalLabel: `${capitalAmount?.toLocaleString?.() ?? capitalAmount} ${capitalCurrency}`,
                                    candidateCount: portfolio.candidates.length,
                                    allocationLabels: portfolio.frontier.map((f) => f.label),
                                  },
                                },
                              });
                            }
                          } catch (err) {
                            const errorText = publicError(err, "homes/HomesEnginePortfolioSection:portfolio pdf");
                            if (pushToast) {
                              pushToast(
                                errorText,
                                "warn",
                              );
                            } else {
                              alert(errorText);
                            }
                          } finally {
                            setPortfolioPdfGenerating(false);
                          }
                        }}
                        disabled={portfolioPdfGenerating}
                        style={{
                          flexShrink: 0,
                          padding: "10px 15px",
                          borderRadius: T.radius.pill,
                          border: "none",
                          background: T.raised,
                          color: T.accent,
                          fontSize: 14,
                          fontWeight: 600,
                          fontFamily: T.display,
                          cursor: portfolioPdfGenerating ? "default" : "pointer",
                          opacity: portfolioPdfGenerating ? 0.7 : 1,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {portfolioPdfGenerating ? "Generating…" : "Download split report (.pdf)"}
                      </button>
                    </div>

                    <div
                      style={{ display: "flex", gap: 6, marginTop: 16, marginBottom: 16, flexWrap: "wrap" }}
                    >
                      {["aggressive", "balanced", "conservative"].map((label) => {
                        const active = portfolioTab === label;
                        return (
                          <button
                            key={label}
                            onClick={() => setPortfolioTab(label)}
                            style={{
                              padding: "8px 14px",
                              borderRadius: T.radius.pill,
                              border: "none",
                              background: active ? T.accent : T.surf,
                              color: active ? T.accentOn : T.sec,
                              fontSize: 14,
                              fontWeight: active ? 700 : 500,
                              fontFamily: T.display,
                              cursor: "pointer",
                              textTransform: "capitalize",
                              boxShadow: active ? T.shadowButton : "none",
                              transition: "all 0.15s",
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                      <div style={{ marginLeft: "auto", alignSelf: "center", display: "flex", gap: 16, fontSize: 14, color: T.dim, fontFamily: T.display }}>
                        <span>
                          {displayedSplit.districtCount}{" "}
                          district{displayedSplit.districtCount === 1 ? "" : "s"}
                        </span>
                        <span>
                          Expected ROI:{" "}
                          <span style={{ color: T.pri, fontWeight: 700 }}>
                            {(displayedSplit.expectedRoi * 100).toFixed(1)}%
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {[...displayedSplit.weights]
                        .filter((w) => w.weight > 0.01)
                        .sort((a, b) => b.weight - a.weight)
                        .map((w) => {
                          const cand = portfolio.candidates.find((c) => c.id === w.id);
                          return (
                            <div
                              key={w.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 12,
                              }}
                            >
                              <div style={{ width: 120, fontSize: 14, color: T.pri, flexShrink: 0 }}>
                                {cand?.district?.name || w.id}
                              </div>
                              <div
                                style={{
                                  flex: 1,
                                  height: 8,
                                  borderRadius: 4,
                                  background: `${T.accent}18`,
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    width: `${Math.min(100, w.weight * 100)}%`,
                                    height: "100%",
                                    background: T.accent,
                                    borderRadius: 4,
                                  }}
                                />
                              </div>
                              <div style={{ width: 46, textAlign: "right", fontSize: 14, color: T.sec, flexShrink: 0 }}>
                                {Math.round(w.weight * 100)}%
                              </div>
                              <div style={{ width: 130, textAlign: "right", fontSize: 14, color: T.dim, flexShrink: 0 }}>
                                {fmtMoney(w.capitalNgn, "NGN")}
                              </div>
                            </div>
                          );
                        })}
                    </div> */}

                    {/* Cluster group options (req #3/#4): under Balanced/
                    Conservative, several alternative district groupings --
                    not just the single frontier split above -- each sized
                    2-3 (Balanced) or 4-5 (Conservative) districts, fully
                    re-optimized so its own weights sum to 100% of capital.
                    Clicking a group expands its constituent breakdown so
                    it's visible that the allocations sum to the total
                    available capital. Aggressive has no cluster list by
                    design (req #1: single district, all capital). */}
                    {activeFrontierEntry.clusterOptions &&
                      activeFrontierEntry.clusterOptions.length > 0 && (
                        <div style={{ marginTop: 24, paddingTop: 20, borderTop: `1px solid ${T.borderCard}` }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: T.pri, marginBottom: 4, fontFamily: T.display }}>
                            Cluster group options
                          </div>
                          {/* <div style={{ fontSize: 14, color: T.sec, marginBottom: 14, lineHeight: 1.5 }}>
                            {activeFrontierEntry.clusterOptions.length} alternative{" "}
                            {portfolioTab} groupings — tap one to see how the
                            full {fmtMoney(capitalNgn, "NGN")} splits across
                            it.
                          </div> */}
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            {activeFrontierEntry.clusterOptions.map((cluster, ci) => {
                              const isOpen = expandedClusterKey === cluster.key;
                              const names = cluster.allocations.map((a) => {
                                const cand = portfolio.candidates.find((c) => c.id === a.id);
                                return cand?.district?.name || a.id;
                              });
                              return (
                                <div
                                  key={cluster.key}
                                  style={{
                                    borderRadius: T.radius.sm,
                                    background: isOpen ? `${T.accent}0d` : "transparent",
                                    overflow: "hidden",
                                    transition: "background 0.15s ease",
                                  }}
                                >
                                  <button
                                    onClick={() => {
                                      const next = isOpen ? null : cluster.key;
                                      setExpandedClusterKey(next);
                                      // Selecting a cluster (not just peeking
                                      // at its breakdown) is what drives the
                                      // stacked per-district detail cards
                                      // below, same key as expansion so a
                                      // tap both opens the inline breakdown
                                      // and picks it as the active split.
                                      setSelectedClusterKey(next);
                                      setSelectedDistrictId(null);
                                    }}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 12,
                                      width: "100%",
                                      padding: "12px 12px",
                                      background: "transparent",
                                      border: "none",
                                      cursor: "pointer",
                                      textAlign: "left",
                                    }}
                                    onMouseEnter={(e) => {
                                      if (!isOpen) e.currentTarget.parentElement.style.background = T.raised;
                                    }}
                                    onMouseLeave={(e) => {
                                      if (!isOpen) e.currentTarget.parentElement.style.background = "transparent";
                                    }}
                                  >
                                    <div
                                      style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: "50%",
                                        background: `${T.accent}14`,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                        fontFamily: T.display,
                                        fontWeight: 700,
                                        color: T.accent,
                                        fontSize: 14,
                                      }}
                                    >
                                      {cluster.size}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div
                                        style={{
                                          fontSize: 14,
                                          fontWeight: 600,
                                          color: T.pri,
                                          fontFamily: T.display,
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {names.join(" + ")}
                                      </div>
                                      <div style={{ fontSize: 14, color: T.dim, marginTop: 1 }}>
                                        Option {ci + 1} of {activeFrontierEntry.clusterOptions.length}{" "}
                                        &middot; {cluster.size} districts &middot; Expected ROI{" "}
                                        {(cluster.expectedRoi * 100).toFixed(1)}%
                                      </div>
                                    </div>
                                    <ChevronDown
                                      size={14}
                                      color={T.dim}
                                      style={{
                                        flexShrink: 0,
                                        transform: isOpen ? "rotate(0deg)" : "rotate(-90deg)",
                                        transition: "transform 0.15s ease",
                                      }}
                                    />
                                  </button>
                                  {isOpen && (
                                    <div
                                      style={{
                                        padding: "4px 12px 14px",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 7,
                                      }}
                                    >
                                      {cluster.allocations.map((a) => {
                                        const cand = portfolio.candidates.find((c) => c.id === a.id);
                                        return (
                                          <div
                                            key={a.id}
                                            style={{
                                              display: "flex",
                                              alignItems: "center",
                                              gap: 12,
                                            }}
                                          >
                                            <div style={{ width: 120, fontSize: 14, color: T.pri, flexShrink: 0 }}>
                                              {cand?.district?.name || a.id}
                                            </div>
                                            <div
                                              style={{
                                                flex: 1,
                                                height: 6,
                                                borderRadius: 3,
                                                background: `${T.accent}18`,
                                                overflow: "hidden",
                                              }}
                                            >
                                              <div
                                                style={{
                                                  width: `${Math.min(100, a.weight * 100)}%`,
                                                  height: "100%",
                                                  background: T.accent,
                                                  borderRadius: 3,
                                                }}
                                              />
                                            </div>
                                            <div style={{ width: 42, textAlign: "right", fontSize: 14, color: T.sec, flexShrink: 0 }}>
                                              {Math.round(a.weight * 100)}%
                                            </div>
                                            <div style={{ width: 120, textAlign: "right", fontSize: 14, color: T.dim, flexShrink: 0 }}>
                                              {fmtMoney(a.capitalNgn, "NGN")}
                                            </div>
                                          </div>
                                        );
                                      })}
                                      <div
                                        style={{
                                          display: "flex",
                                          justifyContent: "space-between",
                                          marginTop: 4,
                                          paddingTop: 8,
                                          borderTop: `1px dashed ${T.border}`,
                                          fontSize: 14,
                                        }}
                                      >
                                        <span style={{ color: T.dim, fontWeight: 600 }}>
                                          Total (fully utilised)
                                        </span>
                                        <span style={{ color: T.pri, fontWeight: 700 }}>
                                          {fmtMoney(cluster.totalCapitalNgn, "NGN")}
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                  </div>
                )}

    </>
  );
}