// @ts-nocheck
"use client";
// Part of the HomesEngine module split. DistrictCard: the collapsed
// summary row + expand toggle for one district. The expanded detail body
// lives in DistrictCardDetailTop / DistrictCardDetailBottom, fed via a
// single `cardCtx` bag so this file doesn't have to thread three dozen
// individual props down two more levels.
import { useState, useRef, useMemo, useContext, useEffect } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { ThemeContext, ConfidenceDot, deriveUnitMix, CURRENCIES, formatLandSize, useIsMobile, useSwipe } from "../lib/sharedUi";
import { buildFundingSchedule, deriveFundingStrategy } from "../lib/fundingSimulation";
import { fmtMoney } from "../lib/exportOrchestration";
import { useUser } from "@/hooks/useUser";
import { DistrictDetailSkeleton } from "../engine/HomesEngine.Skeletons";
import DistrictCardDetailTop from "./DistrictCardDetailTop";
import DistrictCardDetailBottom from "./DistrictCardDetailBottom";

function DistrictCard({
  rank,
  label,
  districtId,
  district,
  derived,
  sim,
  score,
  unitMix,
  funding,
  fundingStrategy,
  drawdownPlan,
  capitalNgn,
  displayCurrency = "NGN",
  recommendedLandSizeSqm,
  displayLandUnit = "sqm",
  expanded,
  onToggle,
  registerChartEl,
  globalScenario,
  revealBaseDelay = 0,
  pushToast,
  hideActions = false,
  embedded = false,
}) {
  const T = useContext(ThemeContext);
  const isMobile = useIsMobile();
  // Mobile: swipe up/down on the header row expands/collapses (swipe is the
  // primary mobile input); a plain tap still toggles too, since useSwipe
  // ignores anything under its threshold and lets the onClick fire. Desktop
  // keeps click as the only input here -- swipe handlers are harmless no-ops
  // when nothing ever fires a touch event.
  const cardSwipe = useSwipe({
    onSwipeUp: () => !expanded && onToggle(),
    onSwipeDown: () => expanded && onToggle(),
  });
  const { user } = useUser();
  const [scenario, setScenario] = useState(globalScenario || "Base");
  const [manualOverride, setManualOverride] = useState(false);
  // PDF export always uses the light palette (see exportAssessmentPDF call
  // below), there is no theme choice to make before generating.
  const [pdfGenerating, setPdfGenerating] = useState(false);
  // ---------- Detail-panel loading (status text -> skeleton -> content) ----------
  // The expanded panel below mounts two Recharts instances (the drawdown
  // area chart and the "where the money goes" donut) plus the PDF/share
  // buttons in one go, on slower devices that synchronous mount is
  // noticeably janky. Rather than let the panel pop in mid-stutter, run it
  // through the same staged reveal used for the main results run: a brief
  // status line, then shape-accurate skeleton blocks, then the real charts
  // fade in with their existing staggered delays. Re-collapsing resets the
  // phase so re-opening always re-runs the (short) staged reveal.
  const [detailPhase, setDetailPhase] = useState("idle"); // 'idle' | 'status' | 'skeleton' | 'done'
  const detailTimersRef = useRef([]);
  // Refs onto the two live Recharts containers below (drawdown area chart,
  // BOQ donut), read by exportAssessmentPDF's onClick to screenshot the
  // actual on-screen charts into the PDF -- see chartCapture.ts's header
  // comment for why the PDF stopped hand-redrawing these with pdf-lib
  // path math. Only meaningful while `expanded` is true; the export
  // button only exists inside that same expanded panel, so by the time
  // it's clickable both refs are already attached to mounted charts.
  const drawdownChartBoxRef = useRef(null);
  const boqDonutBoxRef = useRef(null);
  useEffect(() => {
    detailTimersRef.current.forEach(clearTimeout);
    detailTimersRef.current = [];
    if (expanded) {
      // Short skeleton beat only (just enough for the Recharts mount to
      // land off the animation's critical path), no artificial status text.
      setDetailPhase("skeleton");
      detailTimersRef.current.push(
        setTimeout(() => setDetailPhase("done"), 380),
      );
    } else {
      setDetailPhase("idle");
    }
    return () => {
      detailTimersRef.current.forEach(clearTimeout);
      detailTimersRef.current = [];
    };
  }, [expanded]);
  // Global what-if control sets this card's starting point; a per-card click
  // on the toggle below "detaches" it so mixed comparisons stay possible.
  useEffect(() => {
    if (!manualOverride && globalScenario) setScenario(globalScenario);
  }, [globalScenario, manualOverride]);
  // Scroll-on-open: when this card flips from collapsed to expanded (a
  // real user toggle, not just being rendered already-expanded on
  // mount -- e.g. the cluster-detail view passes expanded straight
  // through), bring its own top edge to the top of the viewport. Runs
  // off the `expanded` transition itself (not the click handler), so it
  // fires after the DOM has actually committed the newly-opened layout,
  // and stays correct no matter which of the several onToggle call
  // sites (ranking list, comparison sections, portfolio, detail list)
  // triggered it.
  const wasExpandedRef = useRef(expanded);
  useEffect(() => {
    if (!embedded && expanded && !wasExpandedRef.current) {
      const el = document.getElementById(`district-${districtId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    wasExpandedRef.current = expanded;
  }, [expanded, districtId]);
  const chartElRef = useRef(null);
  const setChartRef = (el) => {
    chartElRef.current = el;
    registerChartEl?.(districtId, el);
  };
  // Chart series are pre-computed in millions of NGN (spendM, cashM, etc.).
  // Since currency conversion is linear, we can rescale those already-
  // computed series into "millions of the selected currency" at render
  // time, no need to redo the underlying schedule math per currency.
  const currencyDivisor = CURRENCIES[displayCurrency]?.toNgn || 1;
  const currencySymbol = CURRENCIES[displayCurrency]?.symbol || "₦";
  // Fixed 2-decimal rounding only has ~2 significant digits of resolution
  // once values drop below 1M, everything from 0.01M-0.99M gets crushed
  // onto a coarse 100-step grid, producing blocky/stair-stepped curves and
  // near-invisible decimal points on the axis. Instead, pick the decimal
  // count per chart from the actual magnitude of its own data: bigger
  // numbers need fewer decimals to stay readable, smaller numbers need
  // more decimals to stay precise. Keeps ~3 significant digits either way.
  const decimalsForMagnitude = (maxAbs) => {
    if (!isFinite(maxAbs) || maxAbs <= 0) return 2;
    if (maxAbs >= 100) return 0;
    if (maxAbs >= 10) return 1;
    if (maxAbs >= 1) return 2;
    if (maxAbs >= 0.1) return 3;
    return 4;
  };
  const scaleChartData = (data, keys) => {
    const raw = data.map((row) => {
      const out = { ...row };
      keys.forEach((k) => {
        out[k] = row[k] / currencyDivisor;
      });
      return out;
    });
    const maxAbs = raw.reduce((max, row) => {
      keys.forEach((k) => {
        const av = Math.abs(row[k]);
        if (isFinite(av) && av > max) max = av;
      });
      return max;
    }, 0);
    const decimals = decimalsForMagnitude(maxAbs);
    const factor = 10 ** decimals;
    const rounded = raw.map((row) => {
      const out = { ...row };
      keys.forEach((k) => {
        out[k] = Math.round(row[k] * factor) / factor;
      });
      return out;
    });
    return { data: rounded, decimals };
  };

  // Scenario override re-runs the unit-mix + 24-month funding-gap layers only
  // (fast, deterministic) against a hypothetical absorption speed for this
  // district, it does NOT re-run the 400-iteration Monte Carlo, so NPV/ROI/
  // overrun figures above stay pinned to the district's real, scored
  // absorption profile. This is a stress test on financing shape, not a
  // re-score of the district.
  const effective = useMemo(() => {
    // Funding notes are re-formatted for the currently selected display
    // currency every time, cheap (it's just text formatting over numbers
    // already computed in NGN), so it never requires re-running the Monte
    // Carlo engine, but it does mean the notes always match what's on
    // screen instead of staying pinned to whatever currency was picked
    // when the district was first scored.
    if (scenario === "Base")
      return {
        unitMix,
        funding,
        fundingStrategy: deriveFundingStrategy(
          sim,
          funding,
          district,
          displayCurrency,
        ),
        district,
      };
    const stressDistrict = { ...district, absorption: scenario };
    const stressUnitMix = deriveUnitMix(stressDistrict, sim, derived.floors);
    const stressFunding = buildFundingSchedule(sim, stressDistrict, capitalNgn);
    const stressStrategy = deriveFundingStrategy(
      sim,
      stressFunding,
      stressDistrict,
      displayCurrency,
    );
    return {
      unitMix: stressUnitMix,
      funding: stressFunding,
      fundingStrategy: stressStrategy,
      district: stressDistrict,
    };
  }, [
    scenario,
    district,
    sim,
    capitalNgn,
    unitMix,
    funding,
    fundingStrategy,
    displayCurrency,
  ]);


  const cardCtx = { rank, label, districtId, district, derived, sim, score, unitMix, funding, fundingStrategy, drawdownPlan, capitalNgn, displayCurrency, recommendedLandSizeSqm, displayLandUnit, expanded, onToggle, registerChartEl, globalScenario, revealBaseDelay, pushToast, hideActions, T, user, scenario, setScenario, manualOverride, setManualOverride, pdfGenerating, setPdfGenerating, detailPhase, drawdownChartBoxRef, boqDonutBoxRef, setChartRef, currencyDivisor, currencySymbol, scaleChartData, effective, isMobile };

  return (
    <div
      id={embedded ? undefined : `district-${districtId}`}
      style={
        embedded
          ? { borderRadius: T.radius.lg, background: "transparent" }
          : {
              borderRadius: T.radius.lg,
              background: T.surf,
              overflow: "hidden",
              boxShadow: T.shadowCard,
              marginBottom: 24,
            }
      }
    >
      {!embedded && (
      <button
        onClick={onToggle}
        {...(isMobile ? cardSwipe : null)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "16px",
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
              animation: "fadeUp 0.3s ease-out both",
              animationDelay: `${revealBaseDelay + 450}ms`,
            }}
          >
            <ConfidenceDot derived={derived} size={9} />
            <span
              style={{
                fontSize: 20,
                fontWeight: 600,
                color: T.pri,
                fontFamily: T.display,
              }}
            >
              {district.name}
            </span>
            {sim.isCapitalConstrained && (
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: T.display,
                  color: T.amber,
                  background: `${T.amber}12`,
                  padding: "4px 9px",
                  borderRadius: 999,
                  whiteSpace: "nowrap",
                }}
              >
                <AlertTriangle size={11} style={{ flexShrink: 0 }} />
                Using {(sim.utilizationPct * 100).toFixed(0)}% of what's buildable
              </span>
            )}
          </div>
          {/* <div
            style={{
              fontSize: 14,
              color: T.sec,
              fontFamily: T.mono,
              marginTop: 2,
              animation: "fadeUp 0.3s ease-out both",
              animationDelay: `${revealBaseDelay + 700}ms`,
            }}
          >
            Score {score.overall.toFixed(0)}/100 · Recommended land{" "}
            {formatLandSize(
              recommendedLandSizeSqm,
              displayLandUnit,
              district.city,
            )}{" "}
            · Probable land cost {fmtMoney(sim.landCost, displayCurrency)} ·
            Likely profit {fmtMoney(sim.p50Npv, displayCurrency)} · Chance of
            going over budget {(sim.overrunProbability * 100).toFixed(0)}%
          </div> */}
        </div>
        <ChevronDown
          size={16}
          color={T.dim}
          style={{
            transform: expanded ? "rotate(180deg)" : "none",
            transition: "transform 0.15s",
          }}
        />
      </button>
      )}
      {expanded && (
        <div
          style={
            embedded
              ? { padding: "0 2px 4px" }
              : {
                  padding: `0 ${isMobile ? 20 : 28}px ${isMobile ? 20 : 24}px`,
                  borderTop: `1px solid ${T.border}`,
                }
          }
        >
          {detailPhase === "status" && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "16px 0 6px",
                fontSize: 14,
                color: T.sec,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: T.accent,
                  animation: "fadeIn 1s ease-in-out infinite alternate",
                }}
              />
              Building capital drawdown plan for {district?.name || "district"}…
            </div>
          )}
          {detailPhase === "skeleton" && <DistrictDetailSkeleton />}
          {detailPhase === "done" && (
            <div style={{ animation: "fadeIn 0.28s ease-out both" }}>
              <DistrictCardDetailTop ctx={cardCtx} />
              <DistrictCardDetailBottom ctx={cardCtx} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DistrictCard;