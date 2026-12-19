"use client";

// src/domains/homes/generateHomesCardReportPdf.ts
//
// Single-district "card" PDF export. Redraws the on-screen district card +
// capital drawdown panel natively with pdf-lib (a "screenshot-alike"
// layout, not the generic brand-report layout the other four engines use).
// Companion to generatePortfolioPdf.ts, which handles the split-capital case.
//
// Visual design: every page carries the eazybuilding watermark background
// (fetched once per export from `public/pdf_background.png` and embedded
// into the document, then stamped behind each page's content) under a
// dark header band + stacked "dashboard" key figures, plus the capital
// drawdown chart and BOQ breakdown donut.
//
// Those two charts are, when available, PNG screenshots of the *actual*
// on-screen Recharts charts -- HomesEngine.tsx's export button captures
// them live via chartCapture.ts and passes the bytes in as
// `args.drawdown.drawdownChartPng` / `boqDonutPng` -- rather than a
// pdf-lib reimplementation. This file still carries a hand-drawn vector
// fallback for both charts (drawDrawdownLineChart / drawBoqDonut below,
// used whenever the corresponding *Png arg is absent) for the one case
// with no live chart to screenshot: generateHomesClusterReportPdf's batch
// export loops over
// districts that aren't expanded/mounted in the DOM, so there's nothing
// to capture. The fallback's donut previously had a real bug -- pdf-lib's
// drawSvgPath already flips the y-axis to match SVG's y-down convention,
// and the old code flipped it a second time, which silently inverted
// every arc's sweep direction and produced a lumpy, off-center shape
// instead of a clean ring. Fixed below (see donutSlicePath).
//
// Page 1: score, rank, recommended land size, unit mix, capital drawdown
// chart, BOQ breakdown donut, and the indicator score bars, i.e. the same
// figures shown on the on-screen card. Overflows onto page 2 if it
// doesn't fit. Final page (optional): the narrator's "the honest take"
// prose page, built from districtNarrator.ts's buildPdfNarrative(), only
// rendered when the caller supplies `narrative` (see HomesEngine.tsx's
// exportAssessmentPDF).

import { reportError } from "@/lib/errors/client";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { buildPdfNarrative, NARRATIVE_HIGHLIGHT_MARKER } from "../lib/districtNarrator";
import type { BuildAiPromptArgs } from "../lib/shareTextBuilders";

// Watermark background asset, served from the Next.js `public/` folder
// (i.e. lives at `public/pdf_background.png` in the repo) rather than
// bundled into the JS as base64 -- keeps this module small and lets the
// asset be swapped/cached independently of the code.
const PDF_WATERMARK_BG_PATH = "/homes-pdf-watermark.png";

interface RGB {
  r: number;
  g: number;
  b: number;
}

function hex(h: string): RGB {
  const n = h.replace("#", "");
  return {
    r: parseInt(n.slice(0, 2), 16) / 255,
    g: parseInt(n.slice(2, 4), 16) / 255,
    b: parseInt(n.slice(4, 6), 16) / 255,
  };
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}
function withAlpha(fg: RGB, bg: RGB, alpha: number): RGB {
  // pdf-lib has no native alpha for fills; translucent chips/backgrounds
  // (the "18% tint" pills used on screen) are pre-mixed to a solid color.
  return mix(bg, fg, alpha);
}

// Design palette for the watermarked export. The dark header/navy values
// mirror the branded PDF design (distinct from THEME_LIGHT's on-screen
// card palette, which this export no longer uses directly).
const PALETTE = {
  headerBg: hex("#101216"),
  accentStripe: hex("#2F5FA8"),
  label: hex("#3B6B4C"), // green section/stat labels
  labelDim: hex("#8A8F80"), // muted gray secondary labels
  value: hex("#151A24"), // dark navy value text
  dim: hex("#6B7280"),
  border: hex("#D7DACB"),
  land: hex("#5B6B78"),
  building: hex("#1F3864"),
  fees: hex("#7D6478"),
  external: hex("#6B7A52"),
  contingency: hex("#A98544"),
  lineBoq: hex("#B0412E"),
  lineInflow: hex("#5C6E3B"),
  lineGap: hex("#C79A3E"),
  white: hex("#FFFFFF"),
  accent: hex("#4C5FFF"),
  red: hex("#9B4A3D"),
  green: hex("#6B7A52"),
};

function toWinAnsiSafe(text: string): string {
  return text
    .replace(/₦/g, "NGN ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "--")
    .replace(/\u2026/g, "...")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x00-\xFF]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

// Fetches the watermark PNG from the public folder and embeds it into the
// document. Called once per export (both entry points below share one
// PDFDocument, so the image is only embedded once even for multi-district
// cluster reports).
async function loadWatermarkBg(doc: PDFDocument): Promise<PDFImage> {
  const res = await fetch(PDF_WATERMARK_BG_PATH);
  if (!res.ok) {
    throw new Error(`Failed to load PDF watermark background (${PDF_WATERMARK_BG_PATH}): ${res.status}`);
  }
  const bytes = await res.arrayBuffer();
  return doc.embedPng(bytes);
}

const MARGIN = 40;
const PAGE_W = 595.28; // A4 pt
const PAGE_H = 841.89;
const CONTENT_W = PAGE_W - MARGIN * 2;
const HEADER_H = 108;

function drawRoundedRect(
  page: PDFPage,
  opts: { x: number; y: number; w: number; h: number; color: RGB },
): void {
  page.drawRectangle({
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    color: rgb(opts.color.r, opts.color.g, opts.color.b),
  });
}

function text(
  page: PDFPage,
  str: string,
  x: number,
  y: number,
  opts: { font: PDFFont; size: number; color: RGB },
): void {
  page.drawText(toWinAnsiSafe(str), { x, y, size: opts.size, font: opts.font, color: rgb(opts.color.r, opts.color.g, opts.color.b) });
}

function wrapText(str: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(str);
  const words = safe.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
  monoBold: PDFFont;
}

async function loadFonts(doc: PDFDocument): Promise<Fonts> {
  return {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    mono: await doc.embedFont(StandardFonts.Courier),
    monoBold: await doc.embedFont(StandardFonts.CourierBold),
  };
}

// ---------- Types matching exportAssessmentPDF's call shape in HomesEngine.tsx ----------

export interface DrawdownChartPoint {
  month: number;
  inflowM: number;
  disbursementM: number;
  gapM: number;
}

export interface DrawdownBOQ {
  rows: Array<{
    month: number;
    land: number;
    building: number;
    fees: number;
    external: number;
    contingency: number;
    monthly: number;
    cumulative: number;
  }>;
  landCost: number;
  buildingTotal: number;
  feesTotal: number;
  externalTotal: number;
  contingencyTotal: number;
  remaining: number;
}

export interface HomesCardReportArgs {
  district: { name: string; city?: string };
  rank?: number;
  score: { overall: number; indicators: Record<string, number> };
  sim: {
    gfa: number;
    permittedGfa: number;
    utilizationPct: number;
    baselineCost: number;
    p50Npv: number;
    p10Npv: number;
    p90Npv: number;
    p50Roi: number;
    yieldOnCost: number;
    overrunProbability: number;
    positiveNpvProbability: number;
  };
  recommendedLandLabel: string; // pre-formatted, e.g. "450 sqm (0.11 acres)"
  unitMix: {
    unitType: { label: string; sizeSqm: number };
    unitCount: number;
    parkingSpaces: number;
    tier: string;
    floorsUsed: number;
    maxFloors: number;
  };
  scenario: string;
  fmtMoneyValue: (n: number) => string; // pre-bound to the app's currency formatter
  drawdown: {
    chartData: DrawdownChartPoint[];
    boq: DrawdownBOQ;
    // PNG screenshots of the live on-screen Recharts charts, captured by
    // chartCapture.ts right before export -- see this file's header
    // comment. When present, these are embedded directly instead of
    // redrawing the chart with pdf-lib. Undefined falls back to the
    // hand-drawn vector version (used by generateHomesClusterReportPdf,
    // whose districts have no mounted chart to screenshot).
    drawdownChartPng?: Uint8Array;
    boqDonutPng?: Uint8Array;
  };
  // Appends the narrator's "the honest take" prose page. Only rendered when
  // the caller supplies it -- safe to omit if a future call site doesn't
  // have derived/funding/fundingStrategy handy.
  narrative?: BuildAiPromptArgs;
  fileName?: string;
}

function pct(v: number, digits = 1): string {
  return Number.isFinite(v) ? `${(v * 100).toFixed(digits)}%` : "N/A";
}

// ---------- Homes PDF printout ad slot (rate card: "Homes Engine PDF
// Printout Advert", NGN 20,000/slot) ----------------------------------
//
// Image-based (per Q13), drawn once on the LAST page of the document,
// below the existing footer content, never on every page — same
// "understated, doesn't read as a popup" posture as drawSponsorCredit.ts
// uses for the other PDF generators, just with an image here instead of
// a text line since this is real paid creative inventory, not a house
// credit line. Caller decides whether to pass one at all: tier-gating
// (isPdfAdFree) and fetching the live creative from
// /api/ads/homes_pdf_printout both happen at the call site, this
// function just draws whatever it's given — same division of
// responsibility EngineActionsMenu.tsx already uses for the other PDF
// generators' ads (decide-then-pass, not decide-inside).
//
// No contact bar is drawn — image only, with a small "SPONSORED" label
// above it. A PDF is a static document once it's downloaded/printed, so
// this stays a quiet visual placement rather than a call-to-action block.
export interface PdfAdCreative {
  id: string;
  imageBytes: ArrayBuffer;
  imageFormat: "jpg" | "png";
  contactPhone: string;
  contactEmail?: string;
  advertiserName?: string;
}

async function drawPdfImageAd(
  doc: PDFDocument,
  page: PDFPage,
  fonts: Fonts,
  ad: PdfAdCreative,
): Promise<void> {
  const image = ad.imageFormat === "png" ? await doc.embedPng(ad.imageBytes) : await doc.embedJpg(ad.imageBytes);

  // Full-bleed, edge-to-edge across the entire page width (0 to PAGE_W,
  // ignoring MARGIN), fixed to the very bottom of the page (y: 0).
  // Height is derived from the image's own aspect ratio at full page
  // width, capped so it can't swallow the whole page on a very tall
  // creative.
  const maxH = 200;
  const w = PAGE_W;
  const h = Math.min(maxH, PAGE_W * (image.height / image.width));
  const x = 0;
  const y = 0;

  text(page, "SPONSORED", MARGIN, y + h + 6, { font: fonts.regular, size: 7.5, color: PALETTE.dim });
  page.drawImage(image, { x, y, width: w, height: h });
}

// ---------- Page scaffolding (watermark background on every page) ----------

function addWatermarkedPage(doc: PDFDocument, bg: PDFImage): PDFPage {
  const page = doc.addPage([PAGE_W, PAGE_H]);
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: rgb(1, 1, 1) });
  // The beavle watermark is a tall (501x1024) tile, not A4-proportioned, so it is
  // scaled to "cover" the page (no stretching) and pinned to the top edge.
  const scale = Math.max(PAGE_W / bg.width, PAGE_H / bg.height);
  const bgW = bg.width * scale;
  const bgH = bg.height * scale;
  page.drawImage(bg, { x: (PAGE_W - bgW) / 2, y: PAGE_H - bgH, width: bgW, height: bgH });
  return page;
}

function drawHeader(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs): number {
  drawRoundedRect(page, { x: 0, y: PAGE_H - HEADER_H, w: PAGE_W, h: HEADER_H, color: PALETTE.headerBg });
  text(page, "DEMO", MARGIN, PAGE_H - 30, { font: fonts.bold, size: 11, color: PALETTE.white }); // DEMO
  text(page, args.district.name, MARGIN, PAGE_H - 72, { font: fonts.bold, size: 34, color: PALETTE.white });

  const subtitle = `${args.district.city ? `${args.district.city} - ` : ""}${args.scenario} scenario - LOC8d DEMO, restricted`; // DEMO
  text(page, subtitle, MARGIN, PAGE_H - 92, { font: fonts.regular, size: 10.5, color: withAlpha(PALETTE.white, PALETTE.headerBg, 0.7) });

  const scoreLabel = `Score ${args.score.overall.toFixed(0)}/100`;
  const sw = fonts.bold.widthOfTextAtSize(scoreLabel, 13);
  text(page, scoreLabel, PAGE_W - MARGIN - sw, PAGE_H - 38, { font: fonts.bold, size: 13, color: PALETTE.white });

  if (typeof args.rank === "number") {
    const rankLabel = `#${args.rank}`;
    const rw = fonts.bold.widthOfTextAtSize(rankLabel, 18);
    text(page, rankLabel, PAGE_W - MARGIN - rw, PAGE_H - 58, { font: fonts.bold, size: 18, color: withAlpha(PALETTE.white, PALETTE.headerBg, 0.85) });
  }

  drawRoundedRect(page, { x: 0, y: PAGE_H - HEADER_H - 4, w: PAGE_W, h: 4, color: PALETTE.accentStripe });
  return PAGE_H - HEADER_H - 40;
}

// Big stacked key-figure blocks (score/land/unit mix), matching the
// on-screen card's most load-bearing numbers.
function drawKeyFigures(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs, startY: number): number {
  let y = startY;

  function statBlock(label: string, value: string, sub?: string): void {
    text(page, label.toUpperCase(), MARGIN, y, { font: fonts.bold, size: 8, color: PALETTE.label });
    y -= 13;
    text(page, value, MARGIN, y, { font: fonts.monoBold, size: 16, color: PALETTE.value });
    y -= 15;
    if (sub) {
      text(page, sub, MARGIN, y, { font: fonts.regular, size: 8.5, color: PALETTE.dim });
      y -= 12;
    }
    y -= 9;
  }

  const { unitMix } = args;
  statBlock("Recommended land", args.recommendedLandLabel);
  statBlock(
    "Building type",
    `${unitMix.unitCount} x ${unitMix.unitType.label}`,
    `${unitMix.unitType.sizeSqm} sqm each, ${unitMix.tier} tier, ${unitMix.parkingSpaces} parking`,
  );
  statBlock(
    "Buildable area",
    `${Math.round(args.sim.gfa).toLocaleString()} sqm`,
    `of ${Math.round(args.sim.permittedGfa).toLocaleString()} sqm permitted (${pct(args.sim.utilizationPct, 0)})`,
  );

  y -= 2;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b) });
  y -= 22;

  function miniStat(label: string, value: string): void {
    text(page, label.toUpperCase(), MARGIN, y, { font: fonts.bold, size: 7.5, color: PALETTE.labelDim });
    y -= 11;
    text(page, value, MARGIN, y, { font: fonts.monoBold, size: 12.5, color: PALETTE.value });
    y -= 15;
  }

  miniStat("Money you'll need", args.fmtMoneyValue(args.sim.baselineCost));
  miniStat("Projected ROI (P50)", `${pct(args.sim.p50Roi)}  |  Yield on cost ${pct(args.sim.yieldOnCost)}`);
  miniStat("Projected NPV (P50)", `${args.fmtMoneyValue(args.sim.p50Npv)} (P10 ${args.fmtMoneyValue(args.sim.p10Npv)} / P90 ${args.fmtMoneyValue(args.sim.p90Npv)})`);
  miniStat("Chance of going over budget", `${pct(args.sim.overrunProbability, 0)}  |  Chance of positive NPV ${pct(args.sim.positiveNpvProbability, 0)}`);

  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b) });
  y -= 14;

  return y;
}

// ---------- Line chart: capital drawdown plan ----------

function drawDrawdownLineChart(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs, startY: number, chartImg?: PDFImage): number {
  let y = startY;
  const { chartData } = args.drawdown;

  text(page, "CAPITAL DRAWDOWN PLAN - BOQ DISBURSEMENT VS. CAPITAL INFLOW (NGN M)", MARGIN, y, { font: fonts.bold, size: 8.5, color: PALETTE.dim });
  y -= 18;

  // Preferred path: a screenshot of the real on-screen chart (see this
  // file's header comment). Scaled to fit the same box the vector
  // fallback below would have used, preserving its aspect ratio so it
  // doesn't stretch/squash.
  if (chartImg) {
    const boxH = 160;
    const scale = Math.min(CONTENT_W / chartImg.width, boxH / chartImg.height);
    const w = chartImg.width * scale;
    const h = chartImg.height * scale;
    page.drawImage(chartImg, { x: MARGIN, y: y - h, width: w, height: h });
    return y - h - 12;
  }

  if (chartData.length < 2) {
    text(page, "Not enough drawdown data to chart.", MARGIN, y, { font: fonts.regular, size: 9, color: PALETTE.dim });
    return y - 16;
  }

  const CHART_H = 140;
  const AXIS_W = 44;
  const plotW = CONTENT_W - AXIS_W;
  const plotH = CHART_H - 24;
  const chartLeft = MARGIN + AXIS_W;
  const chartTop = y;
  const chartBottom = chartTop - plotH;

  const months = chartData.map((d) => d.month);
  const disbursement = chartData.map((d) => d.disbursementM);
  const inflow = chartData.map((d) => d.inflowM);
  const gap = chartData.map((d) => d.gapM);

  const rawMax = Math.max(1, ...disbursement, ...inflow, ...gap);
  const niceMax = Math.ceil(rawMax / 4) * 4 || 4;
  const step = niceMax / 4;

  const minMonth = months[0];
  const maxMonth = months[months.length - 1];
  const monthSpan = Math.max(1, maxMonth - minMonth);
  const xFor = (m: number) => chartLeft + ((m - minMonth) / monthSpan) * plotW;
  const yFor = (v: number) => chartBottom + (Math.max(0, v) / niceMax) * plotH;

  for (let gv = 0; gv <= niceMax + 0.01; gv += step) {
    const gy = yFor(gv);
    page.drawLine({ start: { x: chartLeft, y: gy }, end: { x: chartLeft + plotW, y: gy }, thickness: 0.5, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b), dashArray: [2, 2] });
    const label = Math.round(gv).toString();
    const lw = fonts.regular.widthOfTextAtSize(label, 7);
    text(page, label, chartLeft - lw - 6, gy - 3, { font: fonts.regular, size: 7, color: PALETTE.dim });
  }

  // Up to ~13 evenly spaced month ticks so labels don't collide on long plans.
  const tickEvery = Math.max(1, Math.ceil(months.length / 13));
  months.forEach((m, i) => {
    if (i % tickEvery !== 0 && i !== months.length - 1) return;
    const lx = xFor(m);
    const label = String(m);
    const lw = fonts.regular.widthOfTextAtSize(label, 7);
    text(page, label, lx - lw / 2, chartBottom - 12, { font: fonts.regular, size: 7, color: PALETTE.dim });
  });

  function drawSeries(arr: number[], color: RGB): void {
    for (let i = 1; i < arr.length; i++) {
      page.drawLine({
        start: { x: xFor(months[i - 1]), y: yFor(arr[i - 1]) },
        end: { x: xFor(months[i]), y: yFor(arr[i]) },
        thickness: 1.6,
        color: rgb(color.r, color.g, color.b),
      });
    }
  }
  drawSeries(disbursement, PALETTE.lineBoq);
  drawSeries(inflow, PALETTE.lineInflow);
  drawSeries(gap, PALETTE.lineGap);

  y = chartBottom - 28;
  let lx = MARGIN;
  function legendDot(label: string, color: RGB): void {
    page.drawCircle({ x: lx + 4, y: y + 3, size: 4, color: rgb(color.r, color.g, color.b) });
    lx += 12;
    text(page, label, lx, y, { font: fonts.regular, size: 8.5, color: PALETTE.dim });
    lx += fonts.regular.widthOfTextAtSize(label, 8.5) + 20;
  }
  legendDot("BOQ disbursement", PALETTE.lineBoq);
  legendDot("Capital inflow", PALETTE.lineInflow);
  legendDot("Funding gap", PALETTE.lineGap);
  y -= 26;

  const shortfall = chartData.some((d) => d.gapM > 0);
  if (shortfall) {
    const peak = chartData.reduce((m, d) => (d.gapM > m.gapM ? d : m), chartData[0]);
    text(page, `Peak funding gap: ${args.fmtMoneyValue(peak.gapM * 1e6)} around month ${peak.month}`, MARGIN, y, { font: fonts.regular, size: 9, color: PALETTE.red });
    y -= 16;
  }

  return y;
}

// ---------- Donut chart: BOQ breakdown ----------

function toSvgCoord(x: number, yUp: number): { x: number; y: number } {
  return { x, y: -yUp };
}
function polar(cx: number, cy: number, r: number, a: number): { x: number; y: number } {
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function donutSlicePath(cx: number, cy: number, rO: number, rI: number, a0: number, a1: number): string {
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  const p0 = polar(cx, cy, rO, a0);
  const p1 = polar(cx, cy, rO, a1);
  const p2 = polar(cx, cy, rI, a1);
  const p3 = polar(cx, cy, rI, a0);
  const s0 = toSvgCoord(p0.x, p0.y);
  const s1 = toSvgCoord(p1.x, p1.y);
  const s2 = toSvgCoord(p2.x, p2.y);
  const s3 = toSvgCoord(p3.x, p3.y);
  // Sweep-flag bit is 1 (outer) / 0 (inner), not the more "obvious" 0/1 --
  // see this file's header comment for why: pdf-lib's drawSvgPath flips
  // the y-axis for us, and the sweep-flag is defined relative to the
  // pre-flip frame, so the naive 0/1 choice silently swept every arc the
  // wrong way round. Verified against a known-good clean ring, not just
  // derived on paper -- see the PR/commit that introduced this fix for
  // the side-by-side render that caught it.
  return `M ${s0.x} ${s0.y} A ${rO} ${rO} 0 ${large} 1 ${s1.x} ${s1.y} L ${s2.x} ${s2.y} A ${rI} ${rI} 0 ${large} 0 ${s3.x} ${s3.y} Z`;
}
function drawDonut(page: PDFPage, cx: number, cy: number, rO: number, rI: number, slices: Array<{ value: number; color: RGB }>): void {
  const total = slices.reduce((s, sl) => s + sl.value, 0) || 1;
  let angle = Math.PI / 2;
  for (const sl of slices) {
    if (sl.value <= 0) continue;
    const sweep = (sl.value / total) * Math.PI * 2;
    const end = angle - sweep;
    page.drawSvgPath(donutSlicePath(cx, cy, rO, rI, angle, end), { x: 0, y: 0, color: rgb(sl.color.r, sl.color.g, sl.color.b) });
    angle = end;
  }
}

function drawBoqDonut(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs, startY: number, donutImg?: PDFImage): number {
  let y = startY;
  text(page, "WHERE THE MONEY GOES", MARGIN, y, { font: fonts.bold, size: 8.5, color: PALETTE.dim });
  y -= 46;

  const boq = args.drawdown.boq;
  const rows: Array<{ label: string; value: number; color: RGB }> = [
    { label: "Land", value: boq.landCost, color: PALETTE.land },
    { label: "Building", value: boq.buildingTotal, color: PALETTE.building },
    { label: "Professional fees", value: boq.feesTotal, color: PALETTE.fees },
    { label: "External works", value: boq.externalTotal, color: PALETTE.external },
    { label: "Contingency", value: boq.contingencyTotal, color: PALETTE.contingency },
  ];
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;

  const donutCx = MARGIN + 48;
  const donutCy = y - 48;
  // Preferred path: a screenshot of the real on-screen donut (see this
  // file's header comment) drawn into the same ~96x96 box the vector
  // version below would have occupied. The legend text beside it is
  // always hand-drawn from the real numbers either way -- only the
  // circular graphic itself is swapped.
  if (donutImg) {
    const box = 96;
    const scale = Math.min(box / donutImg.width, box / donutImg.height);
    const w = donutImg.width * scale;
    const h = donutImg.height * scale;
    page.drawImage(donutImg, { x: donutCx - w / 2, y: donutCy - h / 2, width: w, height: h });
  } else {
    drawDonut(page, donutCx, donutCy, 48, 27, rows);
  }

  let ly = y - 8;
  const legendX = MARGIN + 170;
  rows.forEach((r) => {
    drawRoundedRect(page, { x: legendX, y: ly - 8, w: 9, h: 9, color: r.color });
    text(page, r.label, legendX + 16, ly - 7, { font: fonts.regular, size: 9.5, color: PALETTE.value });
    text(page, pct(r.value / total, 0), legendX + 190, ly - 7, { font: fonts.mono, size: 9.5, color: PALETTE.value });
    text(page, args.fmtMoneyValue(r.value), legendX + 230, ly - 7, { font: fonts.monoBold, size: 9.5, color: PALETTE.value });
    ly -= 20;
  });

  return Math.min(ly, donutCy - 48) - 14;
}

// ---------- Indicator score bars ----------

function drawIndicatorBars(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs, startY: number): number {
  let y = startY;
  text(page, "INDICATOR BREAKDOWN", MARGIN, y, { font: fonts.bold, size: 8.5, color: PALETTE.dim });
  y -= 16;

  Object.entries(args.score.indicators).forEach(([label, value]) => {
    const barX = MARGIN + 160;
    const barW = CONTENT_W - 160 - 40;
    text(page, label, MARGIN, y, { font: fonts.regular, size: 9, color: PALETTE.dim });
    drawRoundedRect(page, { x: barX, y: y - 3, w: barW, h: 6, color: withAlpha(PALETTE.accent, PALETTE.white, 0.15) });
    drawRoundedRect(page, { x: barX, y: y - 3, w: barW * Math.min(1, Math.max(0, value) / 100), h: 6, color: PALETTE.accent });
    text(page, `${Math.round(value)}`, barX + barW + 8, y, { font: fonts.mono, size: 9, color: PALETTE.label });
    y -= 15;
  });

  return y - 10;
}

// ---------- Narrative page ----------

// Strips the narrator's zero-width highlight marker and returns paragraph
// blocks alongside which block (if any) should render as the bold callout
// box, per districtNarrator.ts's NARRATIVE_HIGHLIGHT_MARKER convention.
// A block may itself be multiple lines (a ":"-suffixed section header
// followed by its "- " bullet lines), which drawNarrativePage renders
// as a bold green header + indented bullet list.
function splitNarrative(raw: string): { title: string; paragraphs: string[]; highlightIndex: number } {
  const allLines = raw.split("\n");
  const title = (allLines[0] || "").trim();
  const body = allLines.slice(1).join("\n");

  const rawParagraphs = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  let highlightIndex = -1;
  const paragraphs = rawParagraphs.map((p, i) => {
    if (p.includes(NARRATIVE_HIGHLIGHT_MARKER)) {
      highlightIndex = i;
      return p.replace(new RegExp(NARRATIVE_HIGHLIGHT_MARKER, "g"), "");
    }
    return p;
  });
  return { title, paragraphs, highlightIndex };
}

function drawNarrativePage(page: PDFPage, fonts: Fonts, args: HomesCardReportArgs, startY: number = PAGE_H - MARGIN - 20): void {
  let y = startY;

  const raw = buildPdfNarrative(args.narrative!);
  const { title, paragraphs, highlightIndex } = splitNarrative(raw);

  text(page, title, MARGIN, y, { font: fonts.bold, size: 18, color: PALETTE.value });
  y -= 30;

  paragraphs.forEach((para, i) => {
    if (y < MARGIN + 40) return; // single-page narrative; overflow is clipped

    if (i === highlightIndex) {
      const lines = wrapText(para, fonts.bold, 11, CONTENT_W - 24);
      const boxH = lines.length * 15 + 16;
      drawRoundedRect(page, { x: MARGIN, y: y - boxH, w: CONTENT_W, h: boxH, color: withAlpha(PALETTE.accent, PALETTE.white, 0.1) });
      let ly = y - 16;
      lines.forEach((l) => {
        text(page, l, MARGIN + 12, ly, { font: fonts.bold, size: 11, color: PALETTE.accent });
        ly -= 15;
      });
      y -= boxH + 14;
      return;
    }

    // A block whose first line is a ":"-suffixed section header (e.g.
    // "Why the numbers look this way:") renders as a bold green heading,
    // with any subsequent "- " lines as an indented bullet list.
    const blockLines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    const isSection = blockLines.length > 1 && /:$/.test(blockLines[0]) && blockLines.slice(1).every((l) => l.startsWith("- "));

    if (isSection) {
      text(page, blockLines[0], MARGIN, y, { font: fonts.bold, size: 11, color: PALETTE.label });
      y -= 16;
      blockLines.slice(1).forEach((l) => {
        const bulletLines = wrapText(l.replace(/^- /, ""), fonts.regular, 10, CONTENT_W - 14);
        bulletLines.forEach((bl, bi) => {
          const prefix = bi === 0 ? "-" : "";
          text(page, prefix, MARGIN, y, { font: fonts.regular, size: 10, color: PALETTE.value });
          text(page, bl, MARGIN + 12, y, { font: fonts.regular, size: 10, color: PALETTE.value });
          y -= 14;
        });
      });
      y -= 8;
      return;
    }

    const lines = wrapText(para, fonts.regular, 10, CONTENT_W);
    lines.forEach((l) => {
      text(page, l, MARGIN, y, { font: fonts.regular, size: 10, color: PALETTE.value });
      y -= 14;
    });
    y -= 8;
  });

  text(page, `Generated ${new Date().toLocaleDateString()} - WaVES District Assessment`, MARGIN, MARGIN - 4, { font: fonts.regular, size: 8, color: PALETTE.dim });
}
// Note: drawNarrativePage always draws its own footer line above, so the
// footer is covered whether the narrative shares a page with the
// indicator bars or lands on a fresh page of its own.

function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Draws one district's pages (summary + drawdown + optional narrative)
 * into an already-created PDFDocument, starting fresh pages each time.
 * Factored out of generateHomesCardReportPdf so a combined multi-district
 * report (see generateHomesClusterReportPdf below) can draw several
 * districts into ONE document/one download, instead of triggering one
 * download per district.
 */
async function drawDistrictIntoDoc(
  doc: PDFDocument,
  fonts: Fonts,
  bg: PDFImage,
  args: HomesCardReportArgs,
): Promise<void> {
  // Embed the captured chart screenshots once, up front, if the caller
  // supplied them -- doc.embedPng needs to happen before any page draws
  // the image, and there's no reason to redo it per page-break retry.
  const drawdownChartImg = args.drawdown.drawdownChartPng
    ? await doc.embedPng(args.drawdown.drawdownChartPng)
    : undefined;
  const boqDonutImg = args.drawdown.boqDonutPng
    ? await doc.embedPng(args.drawdown.boqDonutPng)
    : undefined;

  let page = addWatermarkedPage(doc, bg);
  let y = drawHeader(page, fonts, args);
  y = drawKeyFigures(page, fonts, args, y);

  // The drawdown chart + donut + indicator bars need a fair amount of
  // vertical room; if the key figures block already ran deep, start them
  // on a fresh page rather than cramming/overlapping the footer.
  if (y < MARGIN + 260) {
    page = addWatermarkedPage(doc, bg);
    y = PAGE_H - MARGIN;
  }

  y = drawDrawdownLineChart(page, fonts, args, y, drawdownChartImg);
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b) });
  y -= 16;
  y = drawBoqDonut(page, fonts, args, y, boqDonutImg);

  if (y < MARGIN + 100) {
    page = addWatermarkedPage(doc, bg);
    y = PAGE_H - MARGIN;
  } else {
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b) });
    y -= 16;
  }
  y = drawIndicatorBars(page, fonts, args, y);

  // FIXED: previously this always called addWatermarkedPage() here,
  // forcing the narrative onto a brand-new page even when the indicator
  // bars left plenty of room on the current one (e.g. finishing
  // two-thirds down the page). That's what pushed "the honest take" box
  // onto its own page instead of sitting directly below the indicator
  // breakdown. Now we only start a fresh page when what's left genuinely
  // isn't enough for the narrative's title + a few lines -- otherwise we
  // draw it straight onto the current page, right under the footer-less
  // indicator bars.
  if (args.narrative) {
    const NARRATIVE_MIN_ROOM = 220; // title + a few paragraphs' worth of room
    let narrativePage: PDFPage;
    let narrativeStartY: number;
    if (y < MARGIN + NARRATIVE_MIN_ROOM) {
      narrativePage = addWatermarkedPage(doc, bg);
      narrativeStartY = PAGE_H - MARGIN - 20;
    } else {
      narrativePage = page;
      // Decent gap between the indicator bars and the narrative title
      // (was `y - 10`, which crammed the title right under the last bar
      // with no breathing room) plus a thin divider so the two sections
      // read as visually distinct blocks rather than running together.
      page.drawLine({
        start: { x: MARGIN, y: y - 14 },
        end: { x: PAGE_W - MARGIN, y: y - 14 },
        thickness: 0.75,
        color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b),
      });
      narrativeStartY = y - 46;
    }
    drawNarrativePage(narrativePage, fonts, args, narrativeStartY);
  } else {
    text(page, `Generated ${new Date().toLocaleDateString()} - WaVES District Assessment`, MARGIN, MARGIN - 6, { font: fonts.regular, size: 8, color: PALETTE.dim });
  }
}

/**
 * Generates and downloads the single-district card report: one page with
 * the score, key figures, unit mix, and capital drawdown panel (mirroring
 * the on-screen card), plus an optional final page with the narrator's
 * prose narrative when `args.narrative` is supplied. Every page carries
 * the eazybuilding watermark background.
 */
export async function generateHomesCardReportPdf(
  args: HomesCardReportArgs & { adCreative?: PdfAdCreative | null },
): Promise<void> {
  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc);
  const bg = await loadWatermarkBg(doc);
  await drawDistrictIntoDoc(doc, fonts, bg, args);

  if (args.adCreative) {
    const pages = doc.getPages();
    // A bad/incompatible ad creative (wrong format, corrupt bytes) must
    // never block the report itself from downloading — same fail-open
    // posture fetchHomesPdfAd already uses for the fetch, extended here
    // to the embed/draw step.
    try {
      await drawPdfImageAd(doc, pages[pages.length - 1], fonts, args.adCreative);
    } catch (err) {
      reportError(err, "homes/generateDistrictCardPdf:ad");
    }
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, args.fileName ?? `${args.district.name.replace(/[^a-z0-9]+/gi, "_")}_assessment.pdf`);
}

/**
 * Generates and downloads ONE combined PDF covering several districts
 * (e.g. every district in a selected cluster group), each getting its own
 * page(s) in the same document/download -- rather than one download per
 * district. Multiple `generateHomesCardReportPdf` calls fired in a loop
 * from a single click each trigger a separate browser download, and
 * browsers block/prompt-gate anything past the first automatic download
 * from one user gesture, so only the first PDF would actually reach the
 * user. This keeps everything in a single PDFDocument/single download so
 * the whole cluster's reports arrive reliably in one file.
 */
export async function generateHomesClusterReportPdf(
  entries: HomesCardReportArgs[],
  fileName = "cluster_assessment.pdf",
  adCreative?: PdfAdCreative | null,
): Promise<void> {
  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc);
  const bg = await loadWatermarkBg(doc);

  for (const entry of entries) {
    await drawDistrictIntoDoc(doc, fonts, bg, entry);
  }

  if (adCreative) {
    const pages = doc.getPages();
    try {
      await drawPdfImageAd(doc, pages[pages.length - 1], fonts, adCreative);
    } catch (err) {
      reportError(err, "homes/generateDistrictCardPdf:ad");
    }
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, fileName);
}