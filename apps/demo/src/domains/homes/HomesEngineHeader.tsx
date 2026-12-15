// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Page shell: hero background
// layer, nav bar, title/subtitle, toast stack, and the toolkit upsell
// prompt. Fed via the `engineCtx` bag built in HomesEngine.tsx.
import { ToastStack, ToolkitPrompt } from "./engine/HomesEngine.Skeletons";

export default function HomesEngineHeader({ ctx }) {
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
  // NOTE: this component no longer opens its own <ThemeContext.Provider>
  // or page-level shell div -- HomesEngine.tsx already provides both
  // (identical minHeight/background/position/zIndex styling) around
  // <HomesEngineHeader /> and its siblings. A second Provider/shell here
  // was creating a redundant nested context and duplicating the page
  // background. This component now only renders its own content: the
  // hero-pattern layer, toast stack, toolkit prompt, nav bar, and
  // title/subtitle -- as a fragment.
  return (
    <>
      {/* Hero pattern background layer, kept as a separate absolutely-
            positioned layer (rather than folded into the div's own
            `background` shorthand above) for one reason: the CSS `filter`
            used to invert it for light mode applies to an element's full
            render, and this element has real children (header, cards,
            toasts...) -- putting the image directly on this div and
            filtering the div would invert all of that content too. A
            dedicated layer behind everything else lets the filter target
            only the image. `position: relative` on the parent above plus
            `zIndex: -1` here (rather than the parent stacking this via a
            positive z-index on its real content) keeps every existing
            child's stacking untouched -- ordinary non-positioned content
            always paints above a negative-z-index sibling by default, so
            nothing else in this file needed a z-index added to still sit
            above it. Dark mode shows the artwork as-is; light mode
            CSS-inverts it (invert(1)) rather than swapping in a second,
            separately-authored light asset. */}
        <style>{`
        *{box-sizing:border-box;} ::-webkit-scrollbar{width:5px;} ::-webkit-scrollbar-thumb{background:${T.border};border-radius:3px;}
        button{font-family:inherit;} input,select{font-family:inherit;}
        button:focus-visible, input:focus-visible, select:focus-visible, [tabindex]:focus-visible {
          outline: 2px solid ${T.accent}; outline-offset: 2px;
        }
        @keyframes blockIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeUp { 0% { opacity: 0; transform: translateY(14px) scale(0.98); } 60% { opacity: 1; } 100% { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes shimmerSweep { 0% { background-position: 120% 0; } 100% { background-position: -120% 0; } }
        @keyframes toastIn { from { opacity: 0; transform: translate(-50%, -6px); } to { opacity: 1; transform: translate(-50%, 0); } }
        @keyframes chartBarGrow { 0%, 100% { transform: scaleY(0.32); opacity: 0.55; } 50% { transform: scaleY(1); opacity: 1; } }
        @keyframes chartLoaderFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .content-fade { animation: fadeUp 0.28s ease-out both; }
      `}</style>

        <ToastStack toasts={toasts} onDismiss={dismissToast} />

        {showToolkitPrompt && (
          <ToolkitPrompt
            onClose={() => setShowToolkitPrompt(false)}
            onContinue={() => {
              window.open(
                "https://app.beavle.com/viability",
                "_blank",
                "noopener,noreferrer",
              );
              setShowToolkitPrompt(false);
            }}
          />
        )}
    </>
  );
}
// The "Inputs" block that used to be truncated here is not part of this
// component -- HomesEngine.tsx renders <HomesEngineInputsSection /> as a
// sibling of <HomesEngineHeader /> right after it, so no inputs markup
// belongs in this file at all.