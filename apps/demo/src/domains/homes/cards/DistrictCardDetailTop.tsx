// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Top half of DistrictCard's
// expanded detail: the derivation narrative and score/unit-mix summary.
// Fed via the `cardCtx` bag built in DistrictCard.tsx; destructured
// broadly below (fields only the sibling bottom half uses are harmless
// to have in scope here).
import { useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { fmtMoney, scoreLight } from "../lib/exportOrchestration";
import { formatLandSize, SQUIRCLE, useSquircle } from "../lib/sharedUi";

export default function DistrictCardDetailTop({ ctx }) {
  const panelRef = useRef(null);
  const alertRef = useRef(null);
  const statsPanelRef = useRef(null);
  const moneyPanelRef = useRef(null);
  const panelClip = useSquircle(panelRef, 18);
  const alertClip = useSquircle(alertRef, 14);
  const statsPanelClip = useSquircle(statsPanelRef, 18);
  const moneyPanelClip = useSquircle(moneyPanelRef, 18);
  const {
    rank, label, districtId, district, derived, sim, score, unitMix, funding, fundingStrategy, drawdownPlan, capitalNgn, displayCurrency, recommendedLandSizeSqm, displayLandUnit, expanded, onToggle, registerChartEl, globalScenario, revealBaseDelay, pushToast, hideActions, T, user, scenario, setScenario, manualOverride, setManualOverride, pdfGenerating, setPdfGenerating, detailPhase, drawdownChartBoxRef, boqDonutBoxRef, setChartRef, currencyDivisor, currencySymbol, scaleChartData, effective, isMobile,
  } = ctx;
  return (
    <>
              <div
                ref={panelRef}
                style={{
                  marginTop: isMobile ? 14 : 20,
                  padding: isMobile ? 16 : 20,
                  borderRadius: T.radius.md,
                  clipPath: panelClip || SQUIRCLE,
                  background: T.raised,
                  boxShadow: T.shadowFloat,
                  animation: "fadeUp 0.32s ease-out both",
                  animationDelay: "0ms",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: T.sec,
                        fontFamily: T.display,
                      }}
                    >
                      Sales pace scenario
                    </div>
                  </div>
                  {manualOverride && globalScenario && (
                    <button
                      onClick={() => {
                        setManualOverride(false);
                        setScenario(globalScenario);
                      }}
                      style={{
                        fontSize: 14,
                        fontFamily: T.display,
                        fontWeight: 600,
                        color: T.accent,
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: "4px 2px",
                        flexShrink: 0,
                      }}
                    >
                      Match global
                    </button>
                  )}
                </div>
                {(() => {
                  const OPTS = ["Fast", "Moderate", "Slow"];
                  const activeIdx = Math.max(
                    0,
                    OPTS.findIndex(
                      (o) =>
                        scenario === o ||
                        (scenario === "Base" && o === district.absorption),
                    ),
                  );
                  return (
                    <div
                      role="radiogroup"
                      aria-label="Sales pace scenario"
                      style={{
                        position: "relative",
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        width: isMobile ? "100%" : "fit-content",
                        marginTop: 12,
                        padding: 4,
                        borderRadius: T.radius.pill,
                        background: T.surf,
                        boxShadow: T.shadowPanelInset,
                      }}
                    >
                      {/* Sliding thumb: glides between options instead of
                          each button snapping its own background. */}
                      <div
                        aria-hidden
                        style={{
                          position: "absolute",
                          top: 4,
                          bottom: 4,
                          left: 4,
                          width: "calc((100% - 8px) / 3)",
                          borderRadius: T.radius.pill,
                          background: T.accent,
                          boxShadow: T.shadowButton,
                          transform: `translateX(${activeIdx * 100}%)`,
                          transition:
                            "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
                          pointerEvents: "none",
                        }}
                      />
                      {OPTS.map((opt, idx) => {
                        const isBaseOption = opt === district.absorption;
                        const isActive = idx === activeIdx;
                        return (
                          <button
                            key={opt}
                            role="radio"
                            aria-checked={isActive}
                            onClick={() => {
                              setScenario(isBaseOption ? "Base" : opt);
                              setManualOverride(true);
                            }}
                            style={{
                              position: "relative",
                              zIndex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              fontSize: 14,
                              fontWeight: 600,
                              fontFamily: T.display,
                              padding: isMobile ? "8px 10px" : "8px 22px",
                              borderRadius: T.radius.pill,
                              cursor: "pointer",
                              border: "none",
                              background: "transparent",
                              color: isActive ? T.accentOn : T.sec,
                              transition: "color 0.24s ease",
                              whiteSpace: "nowrap",
                              WebkitTapHighlightColor: "transparent",
                            }}
                          >
                            {opt}
                            {isBaseOption && (
                              <span
                                style={{
                                  fontSize: 14,
                                  fontWeight: 700,
                                  letterSpacing: 0.6,
                                  textTransform: "uppercase",
                                  opacity: isActive ? 0.75 : 0.55,
                                  transition: "opacity 0.24s ease",
                                }}
                              >
                                Base
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div
                ref={statsPanelRef}
                style={{
                  marginTop: isMobile ? 12 : 20,
                  padding: isMobile ? 16 : 20,
                  borderRadius: T.radius.md,
                  clipPath: statsPanelClip || SQUIRCLE,
                  background: T.raised,
                  boxShadow: T.shadowFloat,
                  // Desktop: these four stats read as a stack of tall rows
                  // at full card width, each one mostly whitespace beside a
                  // couple of big numbers. Laying them out as a 4-column
                  // grid uses that width instead of scrolling past it.
                  // Mobile keeps the stack -- there's no spare width for
                  // columns there.
                  // Mobile: 2x2 grid instead of four stacked rows -- cuts
                  // this panel's height roughly in half.
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)",
                  gap: isMobile ? "14px 16px" : 20,
                }}
              >
                {[
                  [
                    "Recommended land",
                    formatLandSize(
                      recommendedLandSizeSqm,
                      displayLandUnit,
                      district.city,
                    ),
                  ],
                  ["Building type", effective.unitMix.unitType.label],
                  [
                    "Size per unit",
                    formatLandSize(effective.unitMix.unitType.sizeSqm, "m²"),
                  ],
                  [
                    "Probable cost of land",
                    fmtMoney(sim.landCost, displayCurrency),
                  ],
                ].map(([k, v], i) => (
                  <div
                    key={k}
                    style={{
                      animation: "fadeUp 0.28s ease-out both",
                      animationDelay: `${i * 40}ms`,
                      // Desktop: dividers between the four columns. Mobile:
                      // plain 2x2 cells, no dividers (gap does the spacing).
                      minWidth: 0,
                      paddingRight: !isMobile && i !== 3 ? 20 : 0,
                      borderRight: !isMobile && i !== 3 ? `1px solid ${T.borderLight}` : "none",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 14,
                        color: T.dim,
                        textTransform: "uppercase",
                        fontWeight: 600,
                        letterSpacing: 0.4,
                        marginBottom: 3,
                      }}
                    >
                      {k}
                    </div>
                    <div
                      style={{
                        fontFamily: T.display,
                        fontSize: isMobile ? 18 : 22,
                        lineHeight: 1.15,
                        color: T.pri,
                        fontWeight: 700,
                        letterSpacing: -0.2,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {v}
                    </div>
                    {k === "Building type" && (
                      <div
                        style={{
                          fontFamily: T.display,
                          fontSize: 14,
                          color: T.sec,
                          fontWeight: 500,
                          marginTop: 1,
                        }}
                      >
                        {effective.unitMix.unitCount} unit
                        {effective.unitMix.unitCount === 1 ? "" : "s"}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div
                ref={moneyPanelRef}
                style={{
                  display: "grid",
                  // Desktop has the width to show cost/funding figures
                  // side-by-side instead of stacked; mobile keeps one
                  // column since horizontal space is scarce there.
                  // Mobile: the headline figure gets its own full-width row,
                  // the two risk figures sit side by side beneath it.
                  gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, 1fr)",
                  gap: isMobile ? "12px 16px" : 18,
                  marginTop: isMobile ? 12 : 16,
                  padding: isMobile ? 16 : 20,
                  borderRadius: T.radius.md,
                  clipPath: moneyPanelClip || SQUIRCLE,
                  background: T.raised,
                  boxShadow: T.shadowFloat,
                }}
              >
                {[
                  // ["Likely profit", fmtMoney(sim.p50Npv, displayCurrency)],
                  // [
                  //   "Worst case / Best case profit",
                  //   `${fmtMoney(sim.p10Npv, displayCurrency)} / ${fmtMoney(sim.p90Npv, displayCurrency)}`,
                  // ],
                  // ["Expected return", `${(sim.p50Roi * 100).toFixed(1)}%`],
                  [
                    "Money you'll need",
                    fmtMoney(sim.baselineCost, displayCurrency),
                  ],
                  [
                    "Rental income vs. cost",
                    `${(sim.yieldOnCost * 100).toFixed(1)}%`,
                  ],
                  // [
                  //   "Odds of turning a profit",
                  //   `${(sim.positiveNpvProbability * 100).toFixed(0)}%`,
                  // ],
                  [
                    "Chance of going over budget",
                    `${(sim.overrunProbability * 100).toFixed(0)}%`,
                  ],
                  // [
                  //   "Building size (of what's allowed)",
                  //   `${sim.gfa.toFixed(0)} / ${sim.permittedGfa.toFixed(0)} m²`,
                  // ],
                  // [
                  //   "Floors (funded / allowed)",
                  //   `${unitMix.floorsUsed} / ${unitMix.maxFloors}`,
                  // ],
                ].map(([k, v], i) => {
                  const isPrimary = k === "Money you'll need";
                  return (
                    <div
                      key={k}
                      style={{
                        animation: "fadeUp 0.28s ease-out both",
                        animationDelay: `${(i + 2) * 40}ms`,
                        minWidth: 0,
                        gridColumn: isMobile && isPrimary ? "1 / -1" : undefined,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 14,
                          color: T.dim,
                          textTransform: "uppercase",
                          fontWeight: 600,
                          letterSpacing: 0.4,
                          marginBottom: 3,
                        }}
                      >
                        {k}
                      </div>
                      <div
                        style={{
                          fontFamily: isPrimary ? T.display : T.mono,
                          fontSize: isPrimary ? (isMobile ? 20 : 22) : 16,
                          lineHeight: 1.15,
                          color: isPrimary ? T.accent : T.pri,
                          fontWeight: isPrimary ? 700 : 600,
                          letterSpacing: -0.2,
                          fontVariantNumeric: isPrimary ? "tabular-nums" : "normal",
                        }}
                      >
                        {v}
                      </div>
                      {k === "Building size (of what's allowed)" && (
                        <div
                          style={{
                            marginTop: 6,
                            height: 4,
                            borderRadius: 2,
                            background: T.border,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={(() => {
                              const hasAreaData =
                                Number.isFinite(sim.gfa) &&
                                Number.isFinite(sim.permittedGfa) &&
                                sim.permittedGfa > 0;
                              const utilPct = hasAreaData
                                ? Math.min(100, (sim.gfa / sim.permittedGfa) * 100)
                                : 0;
                              const isNearFull =
                                hasAreaData && sim.gfa / sim.permittedGfa >= 0.999;
                              return {
                                height: "100%",
                                width: `${utilPct}%`,
                                borderRadius: 2,
                                background: isNearFull ? T.amber : T.accent,
                              };
                            })()}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Everything below fills in one section at a time as the card
              expands, instead of appearing as one static block. */}
              {sim.isCapitalConstrained && (
                <div
                  ref={alertRef}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 14px",
                    background: `${T.amber}0D`,
                    border: "none",
                    borderRadius: T.radius.sm,
                    clipPath: alertClip || SQUIRCLE,
                    boxShadow: T.shadowFloat,
                    marginTop: 12,
                    animation: "fadeUp 0.3s ease-out both",
                    animationDelay: "160ms",
                  }}
                >
                  <AlertTriangle
                    size={14}
                    color={T.amber}
                    style={{ flexShrink: 0 }}
                  />
                  <div style={{ fontSize: 14, color: T.sec, lineHeight: 1.45 }}>
                    Budget builds{" "}
                    <span style={{ color: T.pri, fontWeight: 600 }}>
                      {sim.gfa.toFixed(0)} of {sim.permittedGfa.toFixed(0)} m²
                    </span>{" "}
                    allowed.{" "}
                    <span style={{ color: T.amber, fontWeight: 700 }}>
                      +{fmtMoney(sim.fundingGapForFullFAR, displayCurrency)}
                    </span>{" "}
                    unlocks the max.
                  </div>
                </div>
              )}
              {/* <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: `1px solid ${T.border}`,
              animation: "fadeUp 0.32s ease-out both",
              animationDelay: "180ms",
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
              Numbers behind this estimate
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
              {[
                [
                  "Land price",
                  fmtMoney(derived.landCost.value, displayCurrency) + "/m²",
                  derived.landCost.confidence,
                ],
                [
                  "Building cost",
                  fmtMoney(derived.buildCost.value, displayCurrency) + "/m²",
                  derived.buildCost.confidence,
                ],
                [
                  "How full it stays",
                  (derived.occupancy.value * 100).toFixed(0) + "%",
                  derived.occupancy.confidence,
                ],
                [
                  "Roads & utilities score",
                  derived.infra.value.toFixed(0),
                  derived.infra.confidence,
                ],
                [
                  "Max building density",
                  derived.far.value.toFixed(2),
                  derived.far.confidence,
                ],
                [
                  "Max floors allowed",
                  `${derived.floors.value} floor${derived.floors.value === 1 ? "" : "s"}`,
                  derived.floors.confidence,
                ],
              ].map(([k, v, c], i) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    minWidth: 90,
                    animation: "fadeUp 0.28s ease-out both",
                    animationDelay: `${200 + i * 40}ms`,
                  }}
                >
                  <div style={{ fontSize: 14, color: T.dim }}>{k}</div>
                  <div
                    style={{ fontFamily: T.mono, fontSize: 14, color: T.pri }}
                  >
                    {v}
                  </div>
                  <span
                    style={{
                      fontSize: 14,
                      fontFamily: T.mono,
                      color: CONF_STYLE[c].color,
                      background: `${CONF_STYLE[c].color}18`,
                      borderRadius: 3,
                      padding: "1px 4px",
                      width: "fit-content",
                    }}
                  >
                    {CONF_STYLE[c].label}
                  </span>
                </div>
              ))}
            </div>
          </div> */}

              {/* <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: `1px solid ${T.border}`,
              animation: "fadeUp 0.32s ease-out both",
              animationDelay: "300ms",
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
              At a glance, how this district scores
            </div>
            <div
              style={{
                display: "grid",
                // More width on desktop means the indicator tiles can run
                // 3-up instead of 2, so the panel reads as a compact grid
                // rather than a tall stack; mobile stays 2-up since that's
                // about as narrow as the tiles can go and stay legible.
                gridTemplateColumns: isMobile ? "1fr 1fr" : "1fr 1fr 1fr",
                gap: 10,
              }}
            >
              {Object.entries(score.indicators).map(([k, v], i) => {
                const light = scoreLight(v);
                return (
                  <div
                    key={k}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "6px 8px",
                      background: T.raised,
                      borderRadius: 8,
                      border: "none",
                      boxShadow: T.shadowFloat,
                      animation: "fadeUp 0.26s ease-out both",
                      animationDelay: `${320 + i * 40}ms`,
                    }}
                  >
                    <span style={{ fontSize: 16, lineHeight: 1 }}>
                      {light.emoji}
                    </span>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 1,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 14,
                          color: T.sec,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {k}
                      </div>
                      <div
                        style={{
                          fontSize: 14,
                          fontFamily: T.mono,
                          color: light.color,
                          fontWeight: 700,
                        }}
                      >
                        {light.label} · {Math.round(v)}/100
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div> */}

    </>
  );
}