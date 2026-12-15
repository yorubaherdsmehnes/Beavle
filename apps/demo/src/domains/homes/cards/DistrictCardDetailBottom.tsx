// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Bottom half of DistrictCard's
// expanded detail: capital drawdown chart, BOQ donut, funding strategy
// notes, and the PDF/share action buttons. Fed via the `cardCtx` bag
// built in DistrictCard.tsx.
import { publicError } from "@/lib/errors/client";
import { useState, useRef, useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { ChartBuildingLoader } from "../engine/HomesEngine.Skeletons";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { fmtMoney, exportAssessmentPDF, shareSummary } from "../lib/exportOrchestration";
import { useAccessUser } from "@/hooks/useEntitlement";
import { isPdfAdFree } from "@/shared/HideIfAdFree";
import { captureExpandedHomesCharts } from "../lib/chartCapture";
import { shareText, buildAiPrompt } from "../lib/shareTextBuilders";
import { buildWhatsAppNarrative } from "../lib/districtNarrator";
import { logHomesShare, logReportExport } from "@/lib/engine-session/client";
import { useExportRatingPrompt } from "@/hooks/useExportRatingPrompt";
import ExportRatingModal from "@/shared/ExportRatingModal";

export default function DistrictCardDetailBottom({ ctx }) {
  // homes_pdf_printout tier gate — see exportOrchestration.ts's isAdFree
  // param doc comment.
  const accessUser = useAccessUser();
  // Post-export rating prompt -- see EngineActionsMenu.tsx for the
  // header-menu equivalent. HOMES sits outside src/app/(app) and never
  // goes through EngineActionsMenu, so its share/PDF buttons below
  // previously only wrote to the HOMES-specific audit log
  // (logHomesShare/logReportExport), never notifyExport, and so never
  // had a chance to trigger the rating gate.
  const exportRatingPrompt = useExportRatingPrompt();
  // The chart panel briefly shows a purpose-built loader instead of
  // popping in dead space -- this used to be a plain fadeUp with a
  // multi-second animationDelay (up to 5s), which just left a blank gap
  // where the chart would be. A short, deliberate loading beat reads as
  // "this is being built for you"; anything longer just reads as broken.
  const [chartsReady, setChartsReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setChartsReady(true), 200);
    return () => clearTimeout(t);
  }, []);
  const {
    rank, label, districtId, district, derived, sim, score, unitMix, funding, fundingStrategy, drawdownPlan, capitalNgn, displayCurrency, recommendedLandSizeSqm, displayLandUnit, expanded, onToggle, registerChartEl, globalScenario, revealBaseDelay, pushToast, hideActions, T, user, scenario, setScenario, manualOverride, setManualOverride, pdfGenerating, setPdfGenerating, detailPhase, drawdownChartBoxRef, boqDonutBoxRef, setChartRef, currencyDivisor, currencySymbol, scaleChartData, effective, isMobile,
  } = ctx;
  return (
    <>
              <div>
                {/* <div
              style={{
                fontSize: 14,
                color: T.sec,
                lineHeight: 1.6,
                marginTop: 8,
              }}
            >
              Based on this district's {effective.unitMix.tier.toLowerCase()}{" "}
              price range ({fmtMoney(district.saleSqmMid, displayCurrency)}/m²)
              and {effective.district.absorption.toLowerCase()} sales pace
              {scenario !== "Base" && (
                <span style={{ color: T.amber }}>
                  {" "}
                  (using your what-if pace)
                </span>
              )}{" "}
             , this isn't a fixed template, it's calculated for this site.
              About {(effective.unitMix.efficiency * 100).toFixed(0)}% of the{" "}
              {sim.gfa.toFixed(0)} m² your budget funds ends up as sellable
              space, spread over {effective.unitMix.floorsUsed} floor
              {effective.unitMix.floorsUsed === 1 ? "" : "s"}
              {effective.unitMix.floorsUsed < effective.unitMix.maxFloors && (
                <> (local rules allow up to {effective.unitMix.maxFloors})</>
              )}
              .
            </div> */}
              </div>

              {/* <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: `1px solid ${T.border}`,
              animation: "fadeUp 0.32s ease-out both",
              animationDelay: "380ms",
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
              How to fund it
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: 16,
                fontSize: 14,
                color: T.sec,
                lineHeight: 1.7,
              }}
            >
              {effective.fundingStrategy.map((note, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  {note}
                </li>
              ))}
            </ul>
          </div> */}

              {/* <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: `1px solid ${T.border}`,
              animation: "fadeUp 0.32s ease-out both",
              animationDelay: "420ms",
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
              Money going out vs. money coming in (next 2 years, {currencySymbol}
              Millions)
            </div>
            <div ref={setChartRef} style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                {(() => {
                  const { data: fundingChartData, decimals: fundingDecimals } =
                    scaleChartData(effective.funding.chartData, [
                      "spendM",
                      "cashM",
                      "exposureM",
                    ]);
                  return (
                    <AreaChart
                      data={fundingChartData}
                      margin={{ top: 4, right: 8, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id={`exposure-${districtId}`}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={T.red}
                            stopOpacity={0.35}
                          />
                          <stop
                            offset="100%"
                            stopColor={T.red}
                            stopOpacity={0.05}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        stroke={T.border}
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: T.dim, fontSize: 14 }}
                        tickLine={false}
                        axisLine={{ stroke: T.border }}
                      />
                      <YAxis
                        tick={{ fill: T.dim, fontSize: 14 }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                        tickFormatter={(v) => v.toFixed(fundingDecimals)}
                      />
                      <Tooltip
                        contentStyle={{
                          background: T.raised,
                          border: `1px solid ${T.border}`,
                          borderRadius: 8,
                          fontSize: 14,
                        }}
                        labelStyle={{ color: T.pri }}
                        formatter={(v) =>
                          `${currencySymbol}${v.toFixed(fundingDecimals)}M`
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="exposureM"
                        stroke="none"
                        fill={`url(#exposure-${districtId})`}
                      />
                      <Area
                        type="monotone"
                    dataKey="spendM"
                    name="Spend"
                    stroke={T.red}
                    fill="none"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="cashM"
                    name="Cash"
                    stroke={T.green}
                    fill="none"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div
              style={{
                display: "flex",
                gap: 14,
                padding: "10px 12px",
                background:
                  effective.funding.shortfallMonths > 0
                    ? `${T.red}12`
                    : `${T.green}12`,
                border: `1px solid ${effective.funding.shortfallMonths > 0 ? T.red : T.green}40`,
                borderRadius: 10,
                marginTop: 10,
              }}
            >
              {effective.funding.shortfallMonths > 0 && (
                <AlertTriangle
                  size={13}
                  color={T.red}
                  style={{ flexShrink: 0, marginTop: 1 }}
                />
              )}
              <div style={{ fontSize: 14, color: T.sec, lineHeight: 1.6 }}>
                {effective.funding.shortfallMonths > 0 ? (
                  <>
                    You'll be short by up to{" "}
                    <span style={{ color: T.pri, fontWeight: 700 }}>
                      {fmtMoney(effective.funding.peakGap, displayCurrency)}
                    </span>{" "}
                    around month {effective.funding.peakMonth}, a gap in{" "}
                    {effective.funding.shortfallMonths} of the{" "}
                    {effective.funding.months} months.
                  </>
                ) : (
                  `Your money on hand covers spending in every single month of the ${effective.funding.months}-month plan.`
                )}
              </div>
            </div>
          </div> */}

              <div
                style={{
                  padding: isMobile ? "20px 0" : "24px 0",
                  borderTop: `1px solid ${T.borderCard}`,
                }}
              >
              {!chartsReady && <ChartBuildingLoader />}
              {chartsReady && (
              <div
                style={{
                  animation: "fadeUp 0.32s ease-out both",
                }}
              >
                {/* Desktop: drawdown chart and the donut+breakdown sit
                side by side in a 2-column grid instead of stacking full
                width -- there's enough width on desktop to show both at
                once, and the donut reads better bigger. Mobile keeps the
                stack, where there isn't room for two columns. */}
                <div
                  style={{
                    display: isMobile ? "block" : "grid",
                    gridTemplateColumns: isMobile ? undefined : "1fr 1fr",
                    gap: isMobile ? 0 : 32,
                    alignItems: "start",
                  }}
                >
                <div>
                <div
                  style={{
                    fontSize: 14,
                    color: T.sec,
                    textTransform: "uppercase",
                    fontWeight: 700,
                    letterSpacing: 0.6,
                    lineHeight: 1.25,
                    marginBottom: isMobile ? 14 : 14,
                  }}
                >
                  Capital drawdown vs. inflow ({currencySymbol}
                  {(() => {
                    const peak = Math.max(
                      0,
                      ...drawdownPlan.chartData.flatMap((r) => [
                        r.gapM / currencyDivisor,
                        r.disbursementM / currencyDivisor,
                        r.inflowM / currencyDivisor,
                      ]),
                    );
                    return peak < 1 ? "K" : "M";
                  })()}
                  )
                </div>
                <div ref={drawdownChartBoxRef} style={{ height: isMobile ? 170 : 210 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    {(() => {
                      const {
                        data: drawdownChartData,
                        decimals: drawdownDecimals,
                      } = scaleChartData(drawdownPlan.chartData, [
                        "gapM",
                        "disbursementM",
                        "inflowM",
                      ]);
                      // Build explicit, guaranteed-monotonic "nice" ticks
                      // ourselves rather than relying on Recharts' tickCount
                      // hint -- that hint is approximate and, combined with
                      // a narrow axis width, was producing tick labels that
                      // got their leading digit clipped (e.g. "0.70"
                      // reading as "3.70") and looked non-monotonic.
                      const rawMax = drawdownChartData.reduce((max, row) => {
                        ["gapM", "disbursementM", "inflowM"].forEach((k) => {
                          if (row[k] > max) max = row[k];
                        });
                        return max;
                      }, 0);
                      // Below 1M the axis reads as 0.106 / 0.071 (clipped,
                      // hard to scan); show thousands instead: 106 / 71.
                      const inK = rawMax < 1;
                      const fmtAxis = (v) =>
                        inK ? Math.round(v * 1000).toString() : v.toFixed(Math.min(drawdownDecimals, 1));
                      const fmtTip = (v) =>
                        inK
                          ? `${currencySymbol}${(v * 1000).toFixed(0)}K`
                          : `${currencySymbol}${v.toFixed(drawdownDecimals)}M`;
                      const niceMax = Math.ceil(rawMax * 1.05 * 10 ** drawdownDecimals) / 10 ** drawdownDecimals || 1;
                      // Month labels: the first month, then every 3rd (short plans) or 6th, and always the last.
                      const months = drawdownChartData.map((r) => r.month);
                      const lastMonth = months[months.length - 1];
                      const xStep = months.length <= 12 ? 3 : 6;
                      const xTicks = months.filter(
                        (m, i) => i === 0 || i === months.length - 1 || (m % xStep === 0 && lastMonth - m >= xStep / 2),
                      );
                      const tickValues = [0, niceMax / 3, (niceMax / 3) * 2, niceMax];
                      return (
                        <AreaChart
                          data={drawdownChartData}
                          margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id={`gap-${districtId}`}
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor={T.amber}
                                stopOpacity={0.35}
                              />
                              <stop
                                offset="100%"
                                stopColor={T.amber}
                                stopOpacity={0.05}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid vertical={false} stroke={T.borderCard} strokeDasharray="3 4" />
                          <XAxis
                            dataKey="month"
                            tick={{ fill: T.dim, fontSize: 14 }}
                            tickLine={false}
                            axisLine={false}
                            ticks={xTicks}
                            padding={{ left: 4, right: 4 }}
                            tickMargin={6}
                          />
                          <YAxis
                            tick={{ fill: T.dim, fontSize: 14 }}
                            tickLine={false}
                            axisLine={false}
                            width={36}
                            domain={[0, niceMax]}
                            ticks={tickValues}
                            tickFormatter={fmtAxis}
                          />
                          <Tooltip
                            contentStyle={{
                              background: T.raised,
                              border: "none",
                              borderRadius: T.radius.sm,
                              boxShadow: T.shadowCard,
                              fontSize: 14,
                            }}
                            labelStyle={{ color: T.pri }}
                            formatter={fmtTip}
                          />
                          <Area
                            type="monotone"
                            dataKey="gapM"
                            name="Funding gap"
                            stroke={T.amber}
                            strokeWidth={0}
                            fill={`url(#gap-${districtId})`}
                          />
                          <Area
                            type="monotone"
                            dataKey="disbursementM"
                            name="BOQ disbursement"
                            stroke={T.red}
                            fill="none"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            dot={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="inflowM"
                            name="Capital inflow"
                            stroke={T.green}
                            fill="none"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            dot={false}
                          />
                        </AreaChart>
                      );
                    })()}
                  </ResponsiveContainer>
                </div>
                {/* Legend: a small line swatch per series, left-aligned so it wraps cleanly on a phone. */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "6px 16px",
                    marginTop: 12,
                    fontSize: 14,
                    lineHeight: 1.25,
                    fontWeight: 600,
                    color: T.sec,
                  }}
                >
                  {[
                    ["BOQ disbursement", T.red, false],
                    ["Capital inflow", T.green, false],
                    ["Funding gap", T.amber, true],
                  ].map(([name, color, fill]) => (
                    <span key={name} style={{ display: "inline-flex", alignItems: "center", gap: 7, whiteSpace: "nowrap" }}>
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: fill ? 8 : 3,
                          borderRadius: 2,
                          background: fill ? `${color}59` : color,
                          flexShrink: 0,
                        }}
                      />
                      {name}
                    </span>
                  ))}
                </div>
                </div>
                {/* <div
              style={{
                display: "flex",
                gap: 14,
                padding: "10px 12px",
                background:
                  drawdownPlan.shortfallMonths > 0
                    ? `${T.red}12`
                    : `${T.green}12`,
                border: `1px solid ${drawdownPlan.shortfallMonths > 0 ? T.red : T.green}40`,
                borderRadius: 10,
                marginTop: 10,
              }}
            >
              {drawdownPlan.shortfallMonths > 0 && (
                <AlertTriangle
                  size={13}
                  color={T.red}
                  style={{ flexShrink: 0, marginTop: 1 }}
                />
              )}
              <div style={{ fontSize: 14, color: T.sec, lineHeight: 1.6 }}>
                {drawdownPlan.shortfallMonths > 0 ? (
                  <>
                    BOQ disbursement outruns capital inflow by up to{" "}
                    <span style={{ color: T.pri, fontWeight: 700 }}>
                      {fmtMoney(drawdownPlan.peakGap, displayCurrency)}
                    </span>{" "}
                    around month {drawdownPlan.peakMonth}, a gap in{" "}
                    {drawdownPlan.shortfallMonths} of the {drawdownPlan.months}{" "}
                    months.
                  </>
                ) : (
                  `Capital inflow keeps pace with BOQ disbursement in every month of the ${drawdownPlan.months}-month plan.`
                )}
              </div>
            </div> */}
                {/* <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 14,
                marginTop: 12,
              }}
            >
              {[
                [
                  "Land (month 1)",
                  fmtMoney(drawdownPlan.boq.landCost, displayCurrency),
                ],
                [
                  "Building cost",
                  fmtMoney(drawdownPlan.boq.buildingTotal, displayCurrency),
                ],
                [
                  "Professional fees & approval",
                  fmtMoney(drawdownPlan.boq.feesTotal, displayCurrency),
                ],
                [
                  "External works",
                  fmtMoney(drawdownPlan.boq.externalTotal, displayCurrency),
                ],
                [
                  "Contingency",
                  fmtMoney(drawdownPlan.boq.contingencyTotal, displayCurrency),
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    minWidth: 100,
                  }}
                >
                  <div style={{ fontSize: 14, color: T.dim }}>{k}</div>
                  <div
                    style={{ fontFamily: T.mono, fontSize: 14, color: T.pri }}
                  >
                    {v}
                  </div>
                </div>
              ))}
            </div> */}

                {/* Donut chart, "where does my money go" is much easier to read
                as a proportion of a circle than as five separate numbers.
                Mobile stacks the donut above a full-width list so no label gets cut off. */}
                <div
                  style={{
                    marginTop: isMobile ? 20 : 0,
                    paddingTop: isMobile ? 20 : 0,
                    borderTop: isMobile ? `1px solid ${T.borderCard}` : "none",
                  }}
                >
                <div
                  style={{
                    fontSize: 14,
                    color: T.sec,
                    textTransform: "uppercase",
                    fontWeight: 700,
                    letterSpacing: 0.6,
                    lineHeight: 1.25,
                    marginBottom: 14,
                  }}
                >
                  Where the money goes
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: isMobile ? "column" : "row",
                    alignItems: isMobile ? "stretch" : "center",
                    gap: isMobile ? 16 : 24,
                    flexWrap: isMobile ? "nowrap" : "wrap",
                  }}
                >
                  <div ref={boqDonutBoxRef} style={{ width: isMobile ? 150 : 190, height: isMobile ? 150 : 190, flexShrink: 0, alignSelf: "center" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: "Land", value: drawdownPlan.boq.landCost, color: T.blue },
                            { name: "Building", value: drawdownPlan.boq.buildingTotal, color: T.accent },
                            { name: "Prof. fees", value: drawdownPlan.boq.feesTotal, color: T.purple },
                            { name: "External works", value: drawdownPlan.boq.externalTotal, color: T.green },
                            { name: "Contingency", value: drawdownPlan.boq.contingencyTotal, color: T.amber },
                          ]
                            .filter((d) => d.value > 0)
                            .sort((x, y) => y.value - x.value)}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="64%"
                          outerRadius="98%"
                          startAngle={90}
                          endAngle={-270}
                          paddingAngle={3}
                          cornerRadius={3}
                          stroke="none"
                        >
                          {[...[
                            { value: drawdownPlan.boq.landCost, color: T.blue },
                            { value: drawdownPlan.boq.buildingTotal, color: T.accent },
                            { value: drawdownPlan.boq.feesTotal, color: T.purple },
                            { value: drawdownPlan.boq.externalTotal, color: T.green },
                            { value: drawdownPlan.boq.contingencyTotal, color: T.amber },
                          ]
                            .filter((d) => d.value > 0)
                            .sort((x, y) => y.value - x.value)].map((d, i) => (
                            <Cell key={i} fill={d.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: T.raised,
                            border: "none",
                            borderRadius: T.radius.sm,
                            boxShadow: T.shadowCard,
                            fontSize: 14,
                          }}
                          formatter={(v) => fmtMoney(v, displayCurrency)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 0,
                      flex: 1,
                      minWidth: isMobile ? 0 : 140,
                    }}
                  >
                    {(() => {
                      const total =
                        drawdownPlan.boq.landCost + drawdownPlan.boq.remaining;
                      // Largest first, zero lines dropped: reads as a ranked
                      // list instead of a fixed five-row table.
                      const rows = [
                        ["Land", drawdownPlan.boq.landCost, T.blue],
                        ["Building", drawdownPlan.boq.buildingTotal, T.accent],
                        ["Professional fees", drawdownPlan.boq.feesTotal, T.purple],
                        ["External works", drawdownPlan.boq.externalTotal, T.green],
                        ["Contingency", drawdownPlan.boq.contingencyTotal, T.amber],
                      ]
                        .filter(([, v]) => v > 0)
                        .sort((x, y) => y[1] - x[1]);
                      return rows.map(([k, v, c], ri) => {
                        const pct = total > 0 ? Math.round((v / total) * 100) : 0;
                        return (
                          <div
                            key={k}
                            style={{
                              display: "flex",
                              alignItems: "baseline",
                              gap: 8,
                              fontSize: 14,
                              padding: "9px 0",
                              borderBottom: ri < rows.length - 1 ? `1px solid ${T.borderCard}` : "none",
                            }}
                          >
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: c,
                                flexShrink: 0,
                                alignSelf: "center",
                              }}
                            />
                            <span
                              style={{
                                color: T.sec,
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              {k}
                            </span>
                            <span
                              style={{
                                color: T.pri,
                                fontFamily: T.mono,
                                fontWeight: 600,
                                flexShrink: 0,
                              }}
                            >
                              {fmtMoney(v, displayCurrency)}
                            </span>
                            <span
                              style={{
                                color: T.dim,
                                fontFamily: T.mono,
                                fontSize: 14,
                                width: 36,
                                textAlign: "right",
                                flexShrink: 0,
                              }}
                            >
                              {pct}%
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
                </div>
                </div>
              </div>
              )}
              </div>

              {!hideActions && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: isMobile ? "column-reverse" : "row",
                    gap: 12,
                    paddingTop: isMobile ? 20 : 24,
                    borderTop: `1px solid ${T.borderCard}`,
                  }}
                >
                <button
                  onClick={async (e) => {
                    await shareSummary(
                      {
                        district: effective.district,
                        derived,
                        sim,
                        unitMix: effective.unitMix,
                        funding: effective.funding,
                        fundingStrategy: effective.fundingStrategy,
                        scenario,
                        score,
                        displayCurrency,
                      },
                      e.currentTarget,
                      user?.id,
                    );
                    exportRatingPrompt.notifyExport("homes");
                  }}
                  style={{
                    flex: 1,
                    minHeight: 52,
                    padding: "0 20px",
                    borderRadius: T.radius.pill,
                    border: `1.5px solid ${T.blue}`,
                    background: "transparent",
                    color: T.blue,
                    fontSize: 15,
                    fontWeight: 600,
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                  }}
                >
                  Share summary
                </button>
                <button
                  onClick={async () => {
                    setPdfGenerating(true);
                    try {
                      // Screenshot the actual charts on screen right now,
                      // rather than let generateHomesCardReportPdf redraw
                      // them from raw numbers -- see chartCapture.ts's
                      // header comment. Both refs are guaranteed mounted
                      // here since this button only renders inside the
                      // same expanded panel as the charts themselves.
                      const { drawdownChartPng, boqDonutPng } = await captureExpandedHomesCharts(
                        drawdownChartBoxRef.current,
                        boqDonutBoxRef.current,
                      );
                      await exportAssessmentPDF({
                        district: effective.district,
                        derived,
                        sim,
                        unitMix: effective.unitMix,
                        funding: effective.funding,
                        fundingStrategy: effective.fundingStrategy,
                        scenario,
                        score,
                        rank,
                        displayCurrency,
                        recommendedLandSizeSqm,
                        displayLandUnit,
                        drawdownPlan,
                        drawdownChartPng,
                        boqDonutPng,
                        userId: user?.id,
                        isAdFree: isPdfAdFree(accessUser.tier),
                      });
                      exportRatingPrompt.notifyExport("homes");
                    } catch (err) {
                      const errorText = publicError(err, "homes/DistrictCardDetailBottom:pdf");
                      if (pushToast) {
                        pushToast(
                          errorText,
                          "warn",
                        );
                      } else {
                        alert(errorText);
                      }
                    } finally {
                      setPdfGenerating(false);
                    }
                  }}
                  disabled={pdfGenerating}
                  style={{
                    flex: 1,
                    minHeight: 52,
                    padding: "0 20px",
                    borderRadius: T.radius.pill,
                    border: "none",
                    background: T.accent,
                    boxShadow: T.shadowButton,
                    color: T.accentOn,
                    fontSize: 15,
                    fontWeight: 600,
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                    cursor: pdfGenerating ? "default" : "pointer",
                    opacity: pdfGenerating ? 0.7 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                  }}
                >
                  {pdfGenerating ? "Generating…" : "Download report (.pdf)"}
                </button>
                </div>
              )}

              {exportRatingPrompt.prompt?.open && (
                <ExportRatingModal
                  engine={exportRatingPrompt.prompt.engine}
                  variant={exportRatingPrompt.prompt.variant}
                  onSkip={exportRatingPrompt.handleSkip}
                  onSubmit={exportRatingPrompt.handleSubmit}
                />
              )}

    </>
  );
}