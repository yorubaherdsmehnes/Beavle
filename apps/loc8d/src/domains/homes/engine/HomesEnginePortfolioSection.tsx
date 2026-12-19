// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Section of the main HomesEngine
// component's results view, fed via the `engineCtx` bag built in
// HomesEngine.tsx.
import { publicError } from "@/lib/errors/client";
import { useState, useMemo, useEffect, useRef, useContext } from "react";
import {
  MapPin, TrendingUp, ShieldCheck, AlertTriangle, ChevronDown, Info, Sun, Moon, ArrowRight, Download } from "lucide-react";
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
                      paddingTop: 22,
                      borderTop: `1px solid ${T.borderCard}`,
                      animation: "fadeUp 0.4s ease-out both",
                      animationDelay: "600ms",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 4,
                      }}
                    >
                      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                        <div style={{ fontSize: 17, fontWeight: 700, color: T.pri, fontFamily: T.display, letterSpacing: "-0.01em" }}>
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
                            pushToast?.(errorText, "warn");
                          } finally {
                            setPortfolioPdfGenerating(false);
                          }
                        }}
                        disabled={portfolioPdfGenerating}
                        onMouseEnter={(e) => { e.currentTarget.style.textDecoration = "underline"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.textDecoration = "none"; }}
                        style={{
                          flexShrink: 0,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 7,
                          padding: "6px 0",
                          border: "none",
                          background: "transparent",
                          textUnderlineOffset: 4,
                          color: T.accent,
                          fontSize: 14,
                          fontWeight: 600,
                          fontFamily: "var(--font-inter), system-ui, sans-serif",
                          cursor: portfolioPdfGenerating ? "default" : "pointer",
                          opacity: portfolioPdfGenerating ? 0.6 : 1,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <Download size={15} strokeWidth={2.25} aria-hidden="true" />
                        {portfolioPdfGenerating ? "Generating…" : "Download split report (.pdf)"}
                      </button>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Split profile"
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, auto)",
                        justifyContent: "space-between",
                        marginTop: 14,
                        borderBottom: `1px solid ${T.borderCard}`,
                      }}
                    >
                      {["aggressive", "balanced", "conservative"].map((label) => {
                        const active = portfolioTab === label;
                        return (
                          <button
                            key={label}
                            role="tab"
                            aria-selected={active}
                            onClick={() => setPortfolioTab(label)}
                            style={{
                              padding: "10px 0",
                              marginBottom: -1,
                              borderRadius: 0,
                              borderTop: "none",
                              borderLeft: "none",
                              borderRight: "none",
                              borderBottom: `2px solid ${active ? T.accent : "transparent"}`,
                              background: "transparent",
                              color: active ? T.accent : T.sec,
                              fontSize: 15,
                              fontWeight: 600,
                              fontFamily: "var(--font-inter), system-ui, sans-serif",
                              cursor: "pointer",
                              textTransform: "capitalize",
                              transition: "color 0.15s, border-color 0.15s",
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div style={{ margin: "12px 0 16px", fontFamily: "var(--font-inter), system-ui, sans-serif", fontSize: 14, lineHeight: 1.45, color: T.sec }}>
                      <div>
                        {portfolioTab === "aggressive"
                          ? "All your capital in the single best district."
                          : portfolioTab === "balanced"
                          ? "Spread across 2 to 3 districts to reduce risk."
                          : "Spread across 4 to 5 districts for the lowest risk."}
                      </div>
                      <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: "2px 18px", color: T.dim }}>
                        <span>
                          {displayedSplit.districtCount}{" "}
                          district{displayedSplit.districtCount === 1 ? "" : "s"}
                        </span>
                        <span>
                          Expected ROI{" "}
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
                                  id={`cluster-option-${cluster.key}`}
                                  style={{
                                    scrollMarginTop: 80,
                                    borderBottom: `1px solid ${T.borderCard}`,
                                    overflow: "hidden",
                                  }}
                                >
                                  <button
                                    onClick={() => {
                                      const next = isOpen ? null : cluster.key;
                                      // Opening one option while another is open closes the other.
                                      // Once its collapse has finished, bring the new one to the top.
                                      if (next && expandedClusterKey && expandedClusterKey !== next) {
                                        window.setTimeout(
                                          () => document.getElementById(`cluster-option-${next}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
                                          380,
                                        );
                                      }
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
                                      padding: "14px 0",
                                      background: "transparent",
                                      border: "none",
                                      cursor: "pointer",
                                      textAlign: "left",
                                    }}
                                  >
                                    <div
                                      style={{
                                        width: 20,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "flex-start",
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
                                          lineHeight: 1.35,
                                          overflowWrap: "anywhere",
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