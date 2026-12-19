// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Section of the main HomesEngine
// component's results view, fed via the `engineCtx` bag built in
// HomesEngine.tsx.
import { useState, useMemo, useEffect, useRef, useContext } from "react";
import {
  MapPin, TrendingUp, ShieldCheck, AlertTriangle, ChevronDown, Check, Info, Sun, Moon, ArrowRight,
} from "lucide-react";
import { createPortal } from "react-dom";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
  Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
} from "recharts";
import { ThemeContext, THEME_LIGHT, CURRENCIES, SOFT_CAPITAL_CEILING_USD, WAVES_VIABILITY_URL, formatLandSize, getGaugeCeilingNgn } from "./lib/sharedUi";
import { useFxRatesStatus } from "@/lib/currency";
import { fmtMoney, scoreLight } from "./lib/exportOrchestration";
import { shareText, buildAiPrompt } from "./lib/shareTextBuilders";
import { buildWhatsAppNarrative } from "./lib/districtNarrator";
import { captureExpandedHomesCharts } from "./lib/chartCapture";
import { useUser } from "@/hooks/useUser";
import { logHomesShare, logReportExport } from "@/lib/engine-session/client";
import InputField from "@/shared/InputField";
import { ModuleEyebrow } from "@/components/ModuleEyebrow";
import DistrictCard from "./cards/DistrictCard";
import { ProcessingStatusText, ProcessingSkeleton } from "./engine/HomesEngine.Skeletons";

// Unit/currency pickers shrink a little on narrow screens so the typed value
// always keeps room. The gauge bar below uses the same token to line up.
// Panel theme: the LOC8d / EstimOS tokens, with Inter for all UI text (EstimOS
// uses Georgia for headings only).
const PANEL_T = { ...THEME_LIGHT, display: THEME_LIGHT.mono };

// Every HOMES city is listed. A city can be picked when the loaded reference data has districts for it.
const ALL_CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Kaduna"];

const SMALL_SELECT_W = "clamp(76px, 26%, 90px)";

// Custom listbox replacing the native <select> (OS popups can't be styled).
// The panel is rendered in a portal with fixed coordinates measured from the
// trigger, so it always drops directly beneath the tapped control (and flips
// above it near the bottom of the screen) no matter what clips, transforms or
// stacks the surrounding layout. Opens/closes with a short eased fade+slide.
function CustomSelect({ value, onChange, options, T, width, triggerLabel, small, title }) {
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [pos, setPos] = useState(null);
  const [activeIdx, setActiveIdx] = useState(-1);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const timerRef = useRef(null);
  const single = options.length < 2;
  const isOpen = mounted && !closing && !single;

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = small ? Math.max(r.width, 150) : r.width;
    const left = Math.max(8, Math.min(r.left, vw - w - 8));
    const estH = Math.min(264, options.length * 44 + 12);
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const up = below < estH && above > below;
    const maxH = Math.max(120, Math.min(264, (up ? above : below) - 6));
    setPos({ left, width: w, maxH, up, top: up ? undefined : r.bottom + 6, bottom: up ? vh - r.top + 6 : undefined });
  };

  const openList = () => {
    clearTimeout(timerRef.current);
    setClosing(false);
    place();
    setActiveIdx(Math.max(0, options.findIndex((o) => o.value === value)));
    setMounted(true);
  };
  const closeList = () => {
    if (!mounted || closing) return;
    setClosing(true);
    timerRef.current = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, 130);
  };
  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (!mounted) return;
    const onDown = (e) => {
      if (wrapRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      closeList();
    };
    const onMove = () => place();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, closing]);

  const choose = (opt) => {
    if (opt.disabled) return;
    onChange(opt.value);
    closeList();
    btnRef.current?.focus({ preventScroll: true });
  };
  const onKeyDown = (e) => {
    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); closeList(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx((i) => { for (let j = i + 1; j < options.length; j++) if (!options[j].disabled) return j; return i; }); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx((i) => { for (let j = i - 1; j >= 0; j--) if (!options[j].disabled) return j; return i; }); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[activeIdx] && !options[activeIdx].disabled) choose(options[activeIdx]); }
    else if (e.key === "Tab") closeList();
  };

  return (
    <div ref={wrapRef} style={{ position: "relative", width: width || "100%", flexShrink: width ? 0 : undefined }}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => { if (!single) (isOpen ? closeList() : openList()); }}
        onKeyDown={onKeyDown}
        aria-haspopup={single ? undefined : "listbox"}
        aria-expanded={isOpen}
        style={{
          height: 48,
          width: "100%",
          background: small ? T.raised : "transparent",
          border: "none",
          borderRadius: small ? `${T.radius.md}px 0 0 ${T.radius.md}px` : T.radius.md,
          boxShadow: isOpen
            ? `inset 0 0 0 1.5px ${T.blue}`
            : small ? `inset -1px 0 0 ${T.borderLight}` : "none",
          transition: "box-shadow 0.18s ease",
          padding: single ? "0 12px" : small ? "0 24px 0 12px" : "0 38px 0 18px",
          fontSize: small ? 15 : 16,
          fontWeight: 700,
          fontFamily: T.display,
          color: T.pri,
          outline: "none",
          cursor: single ? "default" : "pointer",
          textAlign: "left",
          display: "block",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        {triggerLabel ?? value}
      </button>
      <span
        aria-hidden
        hidden={single}
        style={{
          position: "absolute",
          right: small ? 4 : 10,
          top: "50%",
          width: small ? 20 : 24,
          height: small ? 20 : 24,
          marginTop: small ? -10 : -12,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          background: isOpen ? `${T.blue}22` : `color-mix(in srgb, ${T.pri} 9%, transparent)`,
          transition: "background 0.2s ease",
        }}
      >
        <ChevronDown
          size={small ? 12 : 14}
          strokeWidth={2.5}
          color={isOpen ? T.blue : T.sec}
          style={{
            transform: `rotate(${isOpen ? 180 : 0}deg)`,
            transition: "transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1), color 0.2s ease",
          }}
        />
      </span>
      {mounted && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            className="hm-select-panel"
            data-state={closing ? "closing" : "open"}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.top,
              bottom: pos.bottom,
              width: pos.width,
              maxHeight: pos.maxH,
              overflowY: "auto",
              overscrollBehavior: "contain",
              zIndex: 1000,
              boxSizing: "border-box",
              padding: 4,
              display: "flex",
              flexDirection: "column",
              gap: 1,
              borderRadius: T.radius.md,
              background: T.raised,
              boxShadow: `0 0 0 1px ${T.border}, 0 6px 18px -6px rgba(20,20,15,0.16), 0 1px 3px rgba(20,20,15,0.08)`,
              "--hm-dy": pos.up ? "6px" : "-6px",
              transformOrigin: pos.up ? "bottom left" : "top left",
            }}
          >
            {title && (
              <div
                style={{
                  padding: "8px 12px 6px",
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: T.dim,
                  fontFamily: T.display,
                  borderBottom: `1px solid ${T.borderLight}`,
                  marginBottom: 3,
                }}
              >
                {title}
              </div>
            )}
            {options.map((opt, i) => {
              const selected = opt.value === value;
              const hot = i === activeIdx;
              const off = !!opt.disabled;
              const [main, ...rest] = String(opt.label).split(" (");
              const detail = rest.length ? "(" + rest.join(" (") : "";
              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={off || undefined}
                  onClick={() => choose(opt)}
                  onMouseEnter={() => { if (!off) setActiveIdx(i); }}
                  style={{
                    minHeight: 44,
                    padding: "0 12px",
                    borderRadius: T.radius.sm,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 16,
                    fontWeight: 600,
                    fontFamily: T.display,
                    color: off ? T.dim : selected ? T.accent : T.pri,
                    opacity: off ? 0.5 : 1,
                    // Selected = accent bar on the left edge (not a filled
                    // pill), so it can't be confused with the trigger.
                    boxShadow: "none",
                    background: hot && !off ? "var(--teal-tint, #e6efea)" : "transparent",
                    cursor: off ? "not-allowed" : "pointer",
                    whiteSpace: "nowrap",
                    transition: "background 0.15s ease, color 0.15s ease",
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {main}
                    {detail && (
                      <span style={{ marginLeft: 6, fontSize: 14, fontWeight: 500, color: T.dim }}>{detail}</span>
                    )}
                  </span>
                  {selected && <Check size={14} strokeWidth={2.5} color={T.accent} style={{ flexShrink: 0 }} />}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

// Land size as a real, always-visible input (optional). Storage stays
// canonical m² (landSizeOverrideSqm); the picker only changes the unit the
// number is typed/shown in. Empty = the engine recommends a size per
// district. No label: the unit picker + a row of "plot" tiles say what it
// is. Ghost (dashed) tiles = auto; filled tiles = how many standard plots
// the typed size is.
function LandInput({ minSearchSqm, maxSqm, T, landUnit, landUnits, onUnitChange, sqmValue, setSqm, setActive, onEnter }) {
  const u = landUnits[landUnit] || landUnits.sqm;
  const fmt = (n) => String(n >= 100 ? Math.round(n) : Math.round(n * 100) / 100);
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  // Keep the typed text in step with the canonical m² value when the unit
  // changes or the value is set/cleared from elsewhere (e.g. a reset).
  useEffect(() => {
    const sqm = Number(sqmValue);
    if (!(sqm > 0)) {
      if (parseFloat(text) > 0) setText("");
      return;
    }
    if (Number.isNaN(parseFloat(text)) || Math.abs(parseFloat(text) * u.toSqm - sqm) > 0.01) {
      setText(fmt(sqm / u.toSqm));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sqmValue, landUnit, u.toSqm]);
  const sqm = Number(sqmValue);
  const has = sqm > 0;
  const tooSmall = has && sqm < minSearchSqm;
  const tooLarge = has && sqm > maxSqm;
  const bad = tooSmall || tooLarge;
  const plotSqm = landUnits.plot ? landUnits.plot.toSqm : 500;
  const plots = has ? sqm / plotSqm : 0;
  const ring = bad ? T.shadowFloatError : focused ? T.shadowFloatFocus : T.shadowFloat;
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        borderRadius: T.radius.md,
        background: has || focused ? T.surf : `color-mix(in srgb, ${T.surf} 58%, transparent)`,
        boxShadow: ring,
        overflow: "visible",
        transition: "box-shadow 0.2s ease, background 0.2s ease",
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <CustomSelect
        value={landUnit}
        onChange={onUnitChange}
        options={Object.entries(landUnits).map(([key, v]) => ({ value: key, label: v.label }))}
        triggerLabel={u.label.split(" (")[0]}
        T={T}
        width={SMALL_SELECT_W}
        small
       title="Land unit"
      />
      <input
        className={"hm-in" + (bad ? " warn" : "")}
        placeholder="Auto"
        type="text"
        inputMode="decimal"
        aria-label="Land size (optional)"
        suppressHydrationWarning
        value={text}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
          setText(raw);
          const n = parseFloat(raw);
          if (n > 0) {
            setSqm(n * u.toSqm);
            setActive(true);
          } else {
            setSqm("");
            setActive(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") onEnter();
        }}
        style={{
          flex: "1 1 0",
          minWidth: "7ch",
          width: "100%",
          height: 48,
          background: "transparent",
          padding: "0 8px 0 16px",
          fontSize: 16,
          fontWeight: 600,
          fontFamily: T.mono,
          color: bad ? T.amber : T.pri,
          outline: "none",
          border: "none",
        }}
      />
      {has && (
        <span
          className="hm-adorn"
          title={tooSmall ? `Minimum ${minSearchSqm.toLocaleString()} m²` : tooLarge ? `Maximum ${maxSqm.toLocaleString()} m²` : `One standard plot is ${plotSqm.toLocaleString()} m²`}
          aria-hidden="true"
          style={{
            flex: "0 1 auto",
            minWidth: 0,
            maxWidth: "46%",
            alignSelf: "center",
            padding: "0 14px 0 0",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            pointerEvents: "none",
            fontFamily: T.mono,
            fontSize: 12,
            fontWeight: 500,
            color: bad ? T.amber : T.dim,
          }}
        >
          {tooSmall
            ? `min ${minSearchSqm.toLocaleString()}`
            : tooLarge
            ? `max ${maxSqm.toLocaleString()}`
            : `≈ ${plots < 10 ? Math.round(plots * 10) / 10 : Math.round(plots)} ${Math.round(plots * 10) / 10 === 1 ? "plot" : "plots"}`}
        </span>
      )}
    </div>
  );
}

export default function HomesEngineInputsSection({ ctx }) {
  const {
    MODE_COMPARISON,
    SCENARIO_MODES,
    SKELETON_PHASE_MS_FULL,
    SKELETON_PHASE_MS_LIGHT,
    T: _engineTheme,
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
    minSearchSqm,
    maxLandSqm,
    landTooLarge,
    runError,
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
    canViewResults,
    viewResults,
  } = ctx;

  // LOC8d keeps its own page theme, but this panel is styled with HOMES's tokens.
  const T = PANEL_T;

  const { isStale: fxRatesStale } = useFxRatesStatus();

  // Budget gauge: where this budget sits on the screener's range (log scale,
  // ~₦5M up to the soft ceiling). Amber when it's below / above that range.
  const GAUGE_LO_NGN = 5000000;
  const gaugeHi = getGaugeCeilingNgn();
  const gaugePct = isCapitalValid
    ? Math.max(0.04, Math.min(1, Math.log10(Math.max(capitalNgn, GAUGE_LO_NGN) / GAUGE_LO_NGN) / Math.log10(gaugeHi / GAUGE_LO_NGN)))
    : 0;
  const gaugeWarn = capitalTooLow || (isCapitalValid && isOverSoftCap);
  const showApprox = isCapitalValid && capitalCurrency !== "NGN";

  return (
    <div className="hm-hero">
    <div className="hm-inputs">
          <style>{`
            .hm-inputs { width: 100%; max-width: 640px; margin: 0 auto; padding: 12px 24px calc(20px + env(safe-area-inset-bottom, 0px)); }
            .hm-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-items: start; }
            .hm-fields > * { min-width: 0; }
            .hm-run { max-width: 520px; margin: 18px auto 0; }
            .hm-in::placeholder { color: ${T.dim}; opacity: 1; font-weight: 500; }
            @keyframes hmSelectIn { from { opacity: 0; transform: translateY(var(--hm-dy, -6px)) scale(0.97); } to { opacity: 1; transform: none; } }
            @keyframes hmSelectOut { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(var(--hm-dy, -6px)) scale(0.98); } }
            .hm-select-panel { animation: hmSelectIn 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) both; will-change: transform, opacity; }
            .hm-select-panel[data-state="closing"] { animation: hmSelectOut 0.13s ease-in both; pointer-events: none; }
            @media (prefers-reduced-motion: reduce) { .hm-select-panel, .hm-select-panel[data-state="closing"] { animation: none !important; } }
            .hm-in.bad::placeholder { color: ${T.dim}; }
            .hm-inputs, .hm-inputs * { box-sizing: border-box; }
            .hm-fields, .hm-run { width: 100%; min-width: 0; }
            .hm-nofit {
              padding: 12px 14px;
              gap: 8px;
              max-width: 100%;
            }
            .hm-nofit-head { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
            .hm-nofit-title { font-size: clamp(16px, 4.6vw, 19px); line-height: 1.25; overflow-wrap: anywhere; }
            .hm-nofit-body { font-size: clamp(13px, 3.8vw, 15px); overflow-wrap: anywhere; }
            .hm-nofit-btn { max-width: 100%; white-space: normal; }
            @media (max-width: 639px) {
              .hm-run { margin-top: 12px; }
              .hm-run-btn { padding: 14px !important; font-size: 16px !important; margin-bottom: 0 !important; }
              .hm-run-gap { display: none; }
            }
            @media (max-width: 299px) {
              .hm-inputs { padding-left: 12px; padding-right: 12px; }
              .hm-adorn { display: none !important; }
            }
            @media (max-width: 339px) {
              .hm-inputs { padding-left: 14px; padding-right: 14px; }
            }
            @media (min-width: 640px) {
              .hm-inputs { padding: 28px 24px 8px; }
              .hm-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
              .hm-loc { grid-column: 1 / -1; }
            }
            .hm-head { margin: 0 0 20px; padding-top: 10px; text-align: left; }
            .hm-head h1 { margin: 0; font: 700 clamp(2rem, 6vw, 2.75rem)/1.08 Georgia, 'Times New Roman', serif; letter-spacing: -0.02em; color: var(--charcoal, #303438); text-shadow: 0 0 18px var(--ivory, #faf6ec), 0 0 5px var(--ivory, #faf6ec); }
            .hm-head p { margin: 10px 0 0; max-width: 17em; font-size: clamp(1.05rem, 2.6vw, 1.25rem); line-height: 1.35; font-weight: 600; color: var(--charcoal, #303438); text-shadow: 0 0 14px var(--ivory, #faf6ec), 0 0 4px var(--ivory, #faf6ec); }
            .hm-card { padding: 16px; background: var(--surface, #fffdf8); border: 1px solid var(--line, #e6ded0); border-radius: 16px; box-shadow: 0 1px 3px rgba(20,20,15,.05), 0 10px 28px -14px rgba(20,20,15,.14); }
            .hm-card .hm-run { margin-top: 16px; max-width: none; }
            .hm-card .hm-run-btn { margin-bottom: 0 !important; }
            .hm-card .hm-run-gap { display: none; }
          `}</style>
          {/* No label rows or step numbers: each control explains itself.
              City chips are obviously "where"; the amount field carries its
              own currency + a budget gauge; land shows plot tiles and reads
              "auto" until you type. Layout is CSS-only (see <style>). */}
          {canViewResults && (
            <ModuleEyebrow
              step="Step 1 of 2"
              next={{ label: "Results", ariaLabel: "Go to your results", onClick: viewResults }}
            />
          )}
          <div className="hm-head">
            <h1>Budget check</h1>
            <p>Enter your budget to see which {city} districts it fits.</p>
          </div>
          <div className="hm-card">
          <div className="hm-fields">
            <div className="hm-loc">
                <div
                  style={{
                    position: "relative",
                    borderRadius: T.radius.md,
                    background: T.surf,
                    boxShadow: T.shadowFloat,
                    overflow: "visible",
                  }}
                >
                  <CustomSelect
                    value={city}
                    onChange={setCity}
                    options={ALL_CITIES.map((c) => ({ value: c, label: c }))}
                    T={T}
                    title="Choose city"
                  />
                </div>
            </div>

            <div
              style={{
                position: "relative",
                display: "flex",
                borderRadius: T.radius.md,
                background: !isCapitalValid ? `${T.red}0A` : T.surf,
                boxShadow: !isCapitalValid ? T.shadowFloatError : T.shadowFloat,
                overflow: "visible",
                transition: "box-shadow 0.2s ease, background 0.2s ease",
              }}
              onFocus={(e) => {
                if (isCapitalValid) e.currentTarget.style.boxShadow = T.shadowFloatFocus;
              }}
              onBlur={(e) => {
                e.currentTarget.style.boxShadow = !isCapitalValid ? T.shadowFloatError : T.shadowFloat;
              }}
            >
              <CustomSelect
                value={capitalCurrency}
                onChange={handleCurrencyChange}
                options={Object.entries(CURRENCIES).map(([key, c]) => ({
                  value: key,
                  label: c.label,
                }))}
                T={T}
                width={SMALL_SELECT_W}
                small
                title="Currency"
              />
              <input
                className={"hm-in" + (!isCapitalValid ? " bad" : "")}
                placeholder="Your budget"
                aria-label="Available capital"
                type="text"
                inputMode="numeric"
                value={
                  capitalAmount === "" || capitalAmount === null || capitalAmount === undefined
                    ? ""
                    : Number(capitalAmount)
                        .toLocaleString("en-US")
                        .replace(/,/g, " ")
                }
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^\d]/g, "");
                  setCapitalAmount(digitsOnly === "" ? "" : Number(digitsOnly));
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  // Mirror the run button's own disabled logic so Enter
                  // can't kick off a run on an invalid/mid-flight amount.
                  if (
                    !isCapitalValid ||
                    processingPhase === "status" ||
                    processingPhase === "skeleton"
                  )
                    return;
                  e.currentTarget.blur();
                  runNow(hasRunBefore);
                }}
                aria-invalid={!isCapitalValid}
                style={{
                  flex: "1 1 0",
                  minWidth: "7ch",
                  width: "100%",
                  height: 48,
                  background: "transparent",
                  padding: "0 8px 0 16px",
                  fontSize: 16,
                  fontWeight: 600,
                  fontFamily: T.mono,
                  color: T.pri,
                  outline: "none",
                  border: "none",
                }}
              />
              {showApprox && (
                <span
                  className="hm-adorn"
                  aria-hidden="true"
                  title={fxRatesStale ? "Exchange rate may be outdated" : "Naira equivalent at today's rate"}
                  style={{
                    flex: "0 1 auto",
                    minWidth: 0,
                    maxWidth: "46%",
                    alignSelf: "center",
                    padding: "0 14px 0 0",
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontFamily: T.mono,
                    fontSize: 12,
                    fontWeight: 600,
                    color: T.sec,
                    whiteSpace: "nowrap",
                    pointerEvents: "none",
                  }}
                >
                  {fxRatesStale && (
                    <span style={{ width: 6, height: 6, flexShrink: 0, borderRadius: "50%", background: T.amber }} />
                  )}
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    ≈ {fmtMoney(capitalNgn, "NGN")}
                  </span>
                </span>
              )}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: `calc(${SMALL_SELECT_W} + 8px)`,
                  right: 14,
                  bottom: 4,
                  height: 3,
                  borderRadius: 3,
                  background: `color-mix(in srgb, ${T.border} 28%, transparent)`,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.round(gaugePct * 100)}%`,
                    height: "100%",
                    borderRadius: 3,
                    background: gaugeWarn ? T.amber : T.accent,
                    transition: "width 0.3s ease, background 0.2s ease",
                  }}
                />
              </div>
            </div>

            <LandInput minSearchSqm={minSearchSqm} maxSqm={maxLandSqm}
              T={T}
              landUnit={landUnit}
              landUnits={landUnits}
              onUnitChange={handleLandUnitChange}
              sqmValue={landSizeOverrideSqm}
              setSqm={setLandSizeOverrideSqm}
              setActive={setShowLandOverride}
              onEnter={() => {
                if (!isCapitalValid || processingPhase === "status" || processingPhase === "skeleton") return;
                runNow(hasRunBefore);
              }}
            />
          </div>
          {isCapitalValid && isOverSoftCap && (
            <div
              role="alert"
              style={{
                marginTop: 14,
                display: "flex",
                gap: 12,
                alignItems: "flex-start",
                padding: "14px 16px",
                borderRadius: T.radius.md,
                border: `1.5px solid ${T.amber}`,
                background: `color-mix(in srgb, ${T.amber} 14%, transparent)`,
                color: T.pri,
                fontFamily: T.display,
              }}
            >
              <AlertTriangle size={22} color={T.amber} strokeWidth={2.25} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>This budget is too large for LOC8d</div>
                <div style={{ marginTop: 3, fontSize: 14.5, fontWeight: 500, lineHeight: 1.45 }}>
                  LOC8d was not built to compute budgets this large, so any results may not be reliable.
                </div>
              </div>
            </div>
          )}
          {Number(landSizeOverrideSqm) > 0 && Number(landSizeOverrideSqm) < minSearchSqm && (
            <div role="status" aria-live="polite" style={{ marginTop: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: T.amber, fontFamily: T.display }}>
              {`Land size is below the ${minSearchSqm.toLocaleString()} m² minimum, so LOC8d will use its automatic land size instead.`}
            </div>
          )}
          {landTooLarge && (
            <div role="alert" style={{ marginTop: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: T.amber, fontFamily: T.display }}>
              {`Maximum land size is ${maxLandSqm.toLocaleString()} m² (${(maxLandSqm / 10000).toLocaleString()} ha). Reduce it to run.`}
            </div>
          )}
          {capitalTooLow && !isOverSoftCap && (
            <div role="status" aria-live="polite" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 600, lineHeight: 1.4, color: T.amber, fontFamily: T.display }}>
              {`Low for ${city}. Check the amount and currency.`}
            </div>
          )}
          {runError && (
            <div role="alert" style={{ marginTop: 12, fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: T.red, fontFamily: T.display }}>
              {runError}
            </div>
          )}
          {/* Run button stays a single centered column even on
          desktop -- these are a toggle and one big call-to-action, not
          content that benefits from the wide grid above; stretching a pill
          button across 1100px would look broken rather than "optimized". */}
          <div className="hm-run">

          <button
            className="hm-run-btn"
            aria-busy={processingPhase === "status" || processingPhase === "skeleton"}
            onClick={() => runNow(hasRunBefore)}
            disabled={
              !isCapitalValid ||
              landTooLarge ||
              processingPhase === "status" ||
              processingPhase === "skeleton"
            }
            style={{
              width: "100%",
              padding: "16px",
              borderRadius: T.radius.pill,
              border: "none",
              background: !isCapitalValid ? `color-mix(in srgb, ${T.blue} 10%, #fff)` : T.accent,
              color: !isCapitalValid ? (T.isLight ? T.dim : T.sec) : T.accentOn,
              fontSize: 16,
              fontWeight: 600,
              fontFamily: T.display,
              letterSpacing: 0.01,
              cursor: !isCapitalValid ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              marginBottom: 10,
              opacity:
                processingPhase === "status" || processingPhase === "skeleton"
                  ? 0.7
                  : 1,
              boxShadow: !isCapitalValid ? "none" : T.shadowButton,
              transform: "scale(1)",
              transition:
                "box-shadow 0.2s ease, transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)",
            }}
            onMouseDown={(e) => {
              if (isCapitalValid) {
                e.currentTarget.style.boxShadow = T.shadowButtonActive;
                e.currentTarget.style.transform = "scale(0.98)";
              }
            }}
            onMouseUp={(e) => {
              if (isCapitalValid) {
                e.currentTarget.style.boxShadow = T.shadowButton;
                e.currentTarget.style.transform = "scale(1)";
              }
            }}
            onMouseLeave={(e) => {
              if (isCapitalValid) {
                e.currentTarget.style.boxShadow = T.shadowButton;
                e.currentTarget.style.transform = "scale(1)";
              }
            }}
          >
            {processingPhase === "status" || processingPhase === "skeleton"
              ? "Finding districts…"
              : hasRunBefore
                ? inputsDirty
                  ? "Re-run with new inputs"
                  : "Refresh results now"
                : "Find the best districts"}
          </button>
          <div
            className="hm-run-gap"
            style={{
              fontSize: 12,
              color: inputsDirty ? T.amber : T.dim,
              textAlign: "center",
              marginBottom: 28,
            }}
          ></div>
          </div>
          </div>

          {/* Status loader is a fixed overlay (portal), so it takes no space here */}
          {(processingPhase === "status" || processingPhase === "skeleton") && (
            <ProcessingStatusText
              city={city}
              districtCount={districtCountForCity}
              light={hasRunBefore}
              durations={phraseDurations}
              closing={processingPhase === "skeleton"}
            />
          )}
          {processingPhase === "skeleton" && (
            <div id="homes-processing-status" style={{ marginBottom: 22 }}>
              <ProcessingSkeleton light={hasRunBefore} />
            </div>
          )}

          {processingPhase === "done" &&
            result &&
            result.overCapitalCeiling && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "18px 16px",
                  background: `${T.accent}0F`,
                  border: `1px solid ${T.accent}40`,
                  borderRadius: T.radius.lg,
                  marginBottom: 22,
                }}
              >
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <Info
                    size={16}
                    color={T.accent}
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <div style={{ fontSize: 14, color: T.pri, lineHeight: 1.6 }}>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>
                      You really shouldn't be here.
                    </div>
                    <div style={{ fontSize: 14, color: T.sec }}>
                      {capitalAmount.toLocaleString()} {capitalCurrency} (
                      {fmtMoney(capitalNgn, "NGN")}) is well past what this
                      quick screener is built for. At this scale you want the
                      WaVES Viability Engine, built for full portfolio-grade
                      underwriting, not a single-plot estimate.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.open(WAVES_VIABILITY_URL, "_blank", "noopener,noreferrer")}
                  style={{
                    alignSelf: "flex-start",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    minHeight: 44,
                    padding: "10px 18px",
                    borderRadius: 999,
                    border: "none",
                    background: T.accent,
                    color: T.accentOn || "#fff",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: T.shadowButton,
                  }}
                >
                  Go to WaVES Viability Engine
                  <ArrowRight size={14} />
                </button>
              </div>
            )}

          {processingPhase === "done" &&
            result &&
            !result.overCapitalCeiling &&
            result.insufficientCapital && (
              <div
                id="homes-no-fit-warning"
                role="alert"
                ref={(el) => {
                  // Bring the warning into view once, so it can't be scrolled past.
                  if (el && !el.dataset.seen) {
                    el.dataset.seen = "1";
                    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }
                }}
                className="hm-nofit"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  boxSizing: "border-box",
                  background: `${T.red}14`,
                  border: `1.5px solid ${T.red}80`,
                  borderRadius: T.radius.lg,
                  marginTop: 12,
                  marginBottom: 12,
                }}
              >
                <div className="hm-nofit-head">
                  <AlertTriangle size={20} color={T.red} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div
                    className="hm-nofit-title"
                    style={{ fontWeight: 800, color: T.pri, fontFamily: T.display, letterSpacing: "-0.01em" }}
                  >
                    {Number(landSizeOverrideSqm) > 0
                      ? `Your land size doesn't fit this budget`
                      : `Budget too low for ${city}`}
                  </div>
                </div>
                <div className="hm-nofit-body" style={{ lineHeight: 1.4, color: T.sec, minWidth: 0, maxWidth: "100%", fontFamily: T.display }}>
                  <span style={{ fontFamily: T.mono, fontWeight: 700, color: T.pri }}>
                    {capitalAmount.toLocaleString()} {capitalCurrency}
                  </span>{" "}
                  doesn't fit any district.
                </div>
                <button
                  type="button"
                  className="hm-nofit-btn"
                  onClick={() => {
                    if (Number(landSizeOverrideSqm) > 0) {
                      setLandSizeOverrideSqm("");
                      setShowLandOverride(false);
                    } else {
                      const el = document.querySelector('input[aria-label="Available capital"]');
                      el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      el?.focus({ preventScroll: true });
                    }
                  }}
                  style={{
                    alignSelf: "flex-start",
                    padding: "9px 18px",
                    minHeight: 40,
                    borderRadius: 999,
                    border: "none",
                    background: T.accent,
                    color: T.accentOn,
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {Number(landSizeOverrideSqm) > 0 ? "Clear my land size" : "Increase budget"}
                </button>
              </div>
            )}
    </div>
    </div>
  );
}
