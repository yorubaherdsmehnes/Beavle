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
import { ThemeContext, CURRENCIES, formatLandSize, ConfidenceDot } from "../lib/sharedUi";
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


// Smooth height-animated container. Children stay mounted during the close
// transition so the panel eases shut instead of vanishing.
function Collapse({ open, children }) {
  const [mounted, setMounted] = useState(open);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      let r2 = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => setShow(true));
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
      };
    }
    setShow(false);
    const t = setTimeout(() => setMounted(false), 340);
    return () => clearTimeout(t);
  }, [open]);
  if (!mounted) return null;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: show ? "1fr" : "0fr",
        opacity: show ? 1 : 0,
        transition:
          "grid-template-rows 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease",
      }}
    >
      <div style={{ overflow: "hidden", minHeight: 0 }}>{children}</div>
    </div>
  );
}

export default function HomesEngineRankingSection({ ctx }) {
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
  const handleRowTap = (id, mode) => {
    if (selectedDistrictId === id) {
      setSelectedDistrictId(null);
      setExpandedIds([]);
      return;
    }
    jumpToDistrict(id, mode);
  };
  const renderInline = (id) => {
    const pool = result?.allEligibleScored || [];
    const idx = activeList.findIndex((x) => x.id === id);
    const r = idx !== -1 ? activeList[idx] : pool.find((x) => x.id === id);
    if (!r) return null;
    return (
      <Collapse open={selectedDistrictId === id}>
        <div style={{ padding: isMobile ? "4px 0 14px" : "2px 0 4px" }}>
          <DistrictCard
            embedded
            rank={(idx !== -1 ? idx : 0) + 1}
            label={r.label}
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
            expanded
            globalScenario={globalScenario}
            revealBaseDelay={0}
            pushToast={pushToast}
            onToggle={() => {
              setSelectedDistrictId(null);
              setExpandedIds([]);
            }}
          />
        </div>
      </Collapse>
    );
  };
  const rowChevron = (id) => (
    <ChevronDown
      size={14}
      color={T.dim}
      style={{
        transform: selectedDistrictId === id ? "rotate(180deg)" : "rotate(0deg)",
        transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        flexShrink: 0,
      }}
    />
  );
  return (
    <>
                {/* Best Location/Capital Ranked: once a portfolio split exists,
                this mirrors "Split your capital across districts" for the
                active tier tab directly (same districts, same percentages,
                by construction -- see the NOTE on portfolioLeaderboardEntries
                above for why this reads .weights instead of clusterOptions).
                Click a row to jump to that district under the "value"
                scenario tab. Falls back to the scenario-agreement master
                ranking (every district that wins at least one scenario,
                ranked by how many scenarios agree on it, click jumps to that
                scenario's tab) when there's no portfolio yet (below $1M /
                below the 1.5x multiple gate) -- OR on the Aggressive tab
                (see effectiveLeaderboardEntries): Aggressive is always a
                single district at 100% weight, so the real portfolio
                entries would only ever show one row; using the master
                ranking there instead shows the full list of good locations.

                Only shown for the Aggressive tab once a portfolio exists --
                Balanced/Conservative are multi-district splits, where
                "Split your capital across districts" (plus its Cluster
                group options) is already the authoritative breakdown, so
                this ranked list is hidden there to avoid a second, redundant
                (and previously desynced) view of the same allocation. */}
                {(portfolio ? portfolioTab === "aggressive" : true) &&
                  (effectiveLeaderboardEntries
                  ? effectiveLeaderboardEntries.length > 0
                  : allScenarioRanking.length > 0) && (
                  <div
                    style={{
                      marginBottom: 28,
                      background: T.surf,
                      borderRadius: T.radius.lg,
                      padding: 22,
                      boxShadow: T.shadowCard,
                      animation: "fadeUp 0.4s ease-out both",
                      animationDelay: "60ms",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        justifyContent: "space-between",
                        gap: 10,
                        marginBottom: 16,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: T.pri,
                          fontFamily: T.display,
                          letterSpacing: "-0.01em",
                        }}
                      >
                        Best location for your capital
                      </div>
                      {effectiveLeaderboardEntries && (
                        <div
                          style={{
                            fontSize: 14,
                            color: T.dim,
                            textTransform: "capitalize",
                          }}
                        >
                          {portfolioTab} split
                        </div>
                      )}
                    </div>
                    {/* Desktop: lay the ranked entries out as a 2-column
                    grid of compact cards instead of one long vertical list
                    -- each row was reading as needlessly tall at full
                    viewport width. Mobile keeps the single-column list,
                    where a card grid would just cramp things. */}
                    <div
                      style={{
                        display: isMobile ? "flex" : "grid",
                        flexDirection: isMobile ? "column" : undefined,
                        gridTemplateColumns: isMobile ? undefined : "1fr 1fr",
                        gap: isMobile ? 4 : 10,
                      }}
                    >
                      {effectiveLeaderboardEntries
                        ? effectiveLeaderboardEntries.map((entry, i) => (
                          <div
                            key={entry.id}
                            id={`district-row-${entry.id}`}
                            style={{
                              gridColumn: !isMobile && selectedDistrictId === entry.id ? "1 / -1" : undefined,
                              scrollMarginTop: 80,
                              minWidth: 0,
                            }}
                          >
                            <button
                              onClick={() => handleRowTap(entry.id, "value")}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 14,
                                padding: "13px 12px",
                                borderRadius: T.radius.sm,
                                background: isMobile ? "transparent" : T.raised,
                                borderTop: isMobile ? "none" : `1px solid ${T.borderCard}`,
                                borderRight: isMobile ? "none" : `1px solid ${T.borderCard}`,
                                borderLeft: isMobile ? "none" : `1px solid ${T.borderCard}`,
                                borderBottom: isMobile && i < effectiveLeaderboardEntries.length - 1 ? `1px solid ${T.borderCard}` : (isMobile ? "none" : `1px solid ${T.borderCard}`),
                                cursor: "pointer",
                                textAlign: "left",
                                width: "100%",
                                transition: "background 0.2s ease",
                                animation: "fadeUp 0.35s ease-out both",
                                animationDelay: `${120 + Math.min(i, 8) * 35}ms`,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = T.raised)}
                              onMouseLeave={(e) => (e.currentTarget.style.background = isMobile ? "transparent" : T.raised)}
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
                                {i + 1}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                  }}
                                >
                                  <ConfidenceDot derived={entry.derived} />
                                  <div
                                    style={{
                                      fontSize: 15,
                                      fontWeight: 600,
                                      color: T.pri,
                                      fontFamily: T.display,
                                      letterSpacing: "-0.005em",
                                    }}
                                  >
                                    {entry.district.name}
                                  </div>
                                </div>
                              </div>
                              <div
                                style={{
                                  textAlign: "right",
                                  fontSize: 14,
                                  fontWeight: 600,
                                  color: T.sec,
                                  flexShrink: 0,
                                }}
                              >
                                {Math.round(entry.weight * 100)}%
                              </div>
                              <div
                                style={{
                                  width: 130,
                                  textAlign: "right",
                                  fontSize: 14,
                                  color: T.dim,
                                  fontFamily: T.mono,
                                  flexShrink: 0,
                                }}
                              >
                                {fmtMoney(entry.capitalNgn, "NGN")}
                              </div>
                              {rowChevron(entry.id)}
                            </button>
                            {renderInline(entry.id)}
                          </div>
                          ))
                        : allScenarioRanking.map((entry, i) => (
                          <div
                            key={entry.id}
                            id={`district-row-${entry.id}`}
                            style={{
                              gridColumn: !isMobile && selectedDistrictId === entry.id ? "1 / -1" : undefined,
                              scrollMarginTop: 80,
                              minWidth: 0,
                            }}
                          >
                        <button
                          onClick={() =>
                            handleRowTap(entry.id, entry.appearances[0].mode)
                          }
                          style={{
                            display: "flex",
                            alignItems: isMobile ? "center" : "flex-start",
                            gap: 14,
                            padding: "13px 12px",
                            borderRadius: T.radius.sm,
                            background: isMobile ? "transparent" : T.raised,
                            borderTop: isMobile ? "none" : `1px solid ${T.borderCard}`,
                            borderRight: isMobile ? "none" : `1px solid ${T.borderCard}`,
                            borderLeft: isMobile ? "none" : `1px solid ${T.borderCard}`,
                            borderBottom: isMobile && i < allScenarioRanking.length - 1 ? `1px solid ${T.borderCard}` : (isMobile ? "none" : `1px solid ${T.borderCard}`),
                            cursor: "pointer",
                            textAlign: "left",
                            width: "100%",
                            transition: "background 0.2s ease",
                            animation: "fadeUp 0.35s ease-out both",
                            animationDelay: `${120 + Math.min(i, 8) * 35}ms`,
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = T.raised)}
                          onMouseLeave={(e) => (e.currentTarget.style.background = isMobile ? "transparent" : T.raised)}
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
                            {i + 1}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                              }}
                            >
                              <ConfidenceDot derived={entry.derived} />
                              <div
                                style={{
                                  fontSize: 15,
                                  fontWeight: 600,
                                  color: T.pri,
                                  fontFamily: T.display,
                                  letterSpacing: "-0.005em",
                                }}
                              >
                                {entry.district.name}
                              </div>
                            </div>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 8,
                                marginTop: 6,
                                minHeight: 18,
                              }}
                            >
                              {entry.appearances.map((a) => {
                                const tooltipKey = `${entry.id}:${a.mode}`;
                                const isOpen = openBadgeTooltip === tooltipKey;
                                return (
                                  <span
                                    key={a.mode}
                                    style={{
                                      position: "relative",
                                      display: "inline-flex",
                                    }}
                                  >
                                    <span
                                      onClick={
                                        isMobile
                                          ? (e) => {
                                              e.stopPropagation();
                                              setOpenBadgeTooltip(
                                                isOpen ? null : tooltipKey,
                                              );
                                            }
                                          : undefined
                                      }
                                      style={{
                                        fontSize: isMobile ? 14 : 14,
                                        fontFamily: T.display,
                                        fontWeight: 600,
                                        color: a.color,
                                        background: "transparent",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 5,
                                        minHeight: 18,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: 4,
                                          height: 4,
                                          borderRadius: "50%",
                                          background: a.color,
                                          flexShrink: 0,
                                        }}
                                      />
                                      {isMobile ? (
                                        <>#{a.rank}</>
                                      ) : (
                                        <>
                                          {a.label} · #{a.rank}
                                        </>
                                      )}
                                    </span>
                                    {isMobile && isOpen && (
                                      <span
                                        style={{
                                          position: "absolute",
                                          bottom: "calc(100% + 6px)",
                                          left: 0,
                                          zIndex: 5,
                                          background: T.raised,
                                          borderRadius: 8,
                                          padding: "6px 10px",
                                          fontSize: 14,
                                          fontFamily: T.display,
                                          fontWeight: 600,
                                          color: T.pri,
                                          whiteSpace: "nowrap",
                                          boxShadow: T.shadowFloatFocus,
                                        }}
                                      >
                                        {a.label} · #{a.rank}
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          </div>

                          {rowChevron(entry.id)}
                        </button>
                        {renderInline(entry.id)}
                          </div>
                      ))}
                    </div>
                  </div>
                )}

    </>
  );
}