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
import { formatLandSize } from "../lib/sharedUi";

export default function DistrictCardDetailTop({ ctx }) {
  const {
    rank, label, districtId, district, derived, sim, score, unitMix, funding, fundingStrategy, drawdownPlan, capitalNgn, displayCurrency, recommendedLandSizeSqm, displayLandUnit, expanded, onToggle, registerChartEl, globalScenario, revealBaseDelay, pushToast, hideActions, T, user, scenario, setScenario, manualOverride, setManualOverride, pdfGenerating, setPdfGenerating, detailPhase, drawdownChartBoxRef, boqDonutBoxRef, setChartRef, currencyDivisor, currencySymbol, scaleChartData, effective, isMobile,
  } = ctx;
  // Flat sections, not cards: each block sits on the page and is separated from the next by a hairline.
  const section = (extra) => ({
    padding: isMobile ? "20px 0" : "24px 0",
    borderTop: `1px solid ${T.borderCard}`,
    ...extra,
  });
  // Section eyebrow (Sales pace scenario): small caps, bold, so it reads as a heading.
  const labelStyle = {
    fontSize: 14,
    lineHeight: 1.25,
    color: T.sec,
    textTransform: "uppercase",
    fontWeight: 700,
    letterSpacing: 0.6,
  };
  // Label for a figure: quiet sentence case, so the number is what you read first.
  const statLabel = {
    fontSize: 14,
    lineHeight: 1.3,
    color: T.dim,
    fontWeight: 500,
  };

  return (
    <>
              <div
                style={section({
                  marginTop: isMobile ? 10 : 14,
                  animation: "fadeUp 0.32s ease-out both",
                  animationDelay: "0ms",
                })}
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
                    <div style={labelStyle}>Sales pace scenario</div>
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
                        marginTop: 14,
                        padding: 4,
                        borderRadius: T.radius.pill,
                        background: "color-mix(in srgb, #303438 7%, transparent)",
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
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 1,
                              fontSize: 15,
                              fontWeight: 600,
                              lineHeight: 1.2,
                              fontFamily: "inherit",
                              minHeight: 52,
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
                                  fontWeight: 400,
                                  lineHeight: 1.2,
                                  opacity: isActive ? 0.85 : 0.6,
                                  transition: "opacity 0.24s ease",
                                }}
                              >
                                Base case
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Key figures. Phones: a quiet label-left, figure-right list, so a long value never wraps unevenly.
                  Desktop: four columns with dividers. */}
              {(() => {
                const stats = [
                  ["Recommended land", formatLandSize(recommendedLandSizeSqm, displayLandUnit, district.city)],
                  ["Building type", effective.unitMix.unitType.label],
                  ["Size per unit", formatLandSize(effective.unitMix.unitType.sizeSqm, "m²")],
                  ["Probable cost of land", fmtMoney(sim.landCost, displayCurrency)],
                ];
                const units = `${effective.unitMix.unitCount} unit${effective.unitMix.unitCount === 1 ? "" : "s"}`;
                return (
                  <div
                    style={section(
                      isMobile
                        ? { padding: "8px 0" }
                        : { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 },
                    )}
                  >
                    {stats.map(([k, v], i) =>
                      isMobile ? (
                        <div
                          key={k}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "baseline",
                            gap: 16,
                            padding: "13px 0",
                            borderBottom: i < stats.length - 1 ? `1px solid ${T.borderCard}` : "none",
                            animation: "fadeUp 0.28s ease-out both",
                            animationDelay: `${i * 40}ms`,
                          }}
                        >
                          <div style={{ ...statLabel, flexShrink: 0 }}>{k}</div>
                          <div style={{ textAlign: "right", minWidth: 0 }}>
                            <div
                              style={{
                                fontFamily: T.display,
                                fontSize: 18,
                                lineHeight: 1.2,
                                fontWeight: 700,
                                color: T.pri,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {v}
                            </div>
                            {k === "Building type" && (
                              <div style={{ fontSize: 14, color: T.dim, marginTop: 2 }}>{units}</div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div
                          key={k}
                          style={{
                            animation: "fadeUp 0.28s ease-out both",
                            animationDelay: `${i * 40}ms`,
                            minWidth: 0,
                            paddingRight: i !== 3 ? 20 : 0,
                            borderRight: i !== 3 ? `1px solid ${T.borderCard}` : "none",
                          }}
                        >
                          <div style={{ ...statLabel, marginBottom: 6 }}>{k}</div>
                          <div
                            style={{
                              fontFamily: T.display,
                              fontSize: 22,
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
                            <div style={{ fontSize: 14, color: T.dim, marginTop: 2 }}>{units}</div>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                );
              })()}

              {/* The headline figure first and largest, the two risk figures under it. */}
              {(() => {
                const need = fmtMoney(sim.baselineCost, displayCurrency);
                const secondary = [
                  ["Rental income vs. cost", `${(sim.yieldOnCost * 100).toFixed(1)}%`],
                  ["Chance of going over budget", `${(sim.overrunProbability * 100).toFixed(0)}%`],
                ];
                return (
                  <div
                    style={section(
                      isMobile
                        ? {}
                        : { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20, alignItems: "end" },
                    )}
                  >
                    <div style={{ minWidth: 0, animation: "fadeUp 0.28s ease-out both", animationDelay: "80ms" }}>
                      <div style={statLabel}>Money you'll need</div>
                      <div
                        style={{
                          fontFamily: T.display,
                          fontSize: isMobile ? 34 : 30,
                          lineHeight: 1.1,
                          fontWeight: 700,
                          letterSpacing: -0.5,
                          color: T.accent,
                          marginTop: 6,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {need}
                      </div>
                    </div>
                    {isMobile ? (
                      <div style={{ marginTop: 14 }}>
                        {secondary.map(([k, v]) => (
                          <div
                            key={k}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "baseline",
                              gap: 16,
                              padding: "13px 0 0",
                              marginTop: 13,
                              borderTop: `1px solid ${T.borderCard}`,
                            }}
                          >
                            <div style={statLabel}>{k}</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: T.pri, fontVariantNumeric: "tabular-nums" }}>{v}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      secondary.map(([k, v]) => (
                        <div key={k} style={{ minWidth: 0 }}>
                          <div style={statLabel}>{k}</div>
                          <div style={{ fontSize: 22, fontWeight: 700, color: T.pri, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>{v}</div>
                        </div>
                      ))
                    )}
                  </div>
                );
              })()}

              {/* Everything below fills in one section at a time as the card
              expands, instead of appearing as one static block. */}
              {sim.isCapitalConstrained && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "2px 0 2px 12px",
                    borderLeft: `3px solid ${T.amber}`,
                    margin: isMobile ? "0 0 20px" : "0 0 24px",
                    animation: "fadeUp 0.3s ease-out both",
                    animationDelay: "160ms",
                  }}
                >
                  <AlertTriangle
                    size={14}
                    color={T.amber}
                    style={{ flexShrink: 0, marginTop: 3 }}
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