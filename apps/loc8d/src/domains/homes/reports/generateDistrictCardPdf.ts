"use client";

// src/domains/homes/reports/generateDistrictCardPdf.ts
//
// Single-district LOC8d assessment PDF (and the multi-district cluster
// variant). Styled to the Beavle house template -- charcoal header band with
// wordmarks, rust stripe, teal hero figure, cream callout, teal section bars
// with striped rows, page-numbered footer -- via the shared ./pdfBrand.ts,
// the same module generatePortfolioPdf.ts draws through.
//
// The capital-drawdown chart and BOQ donut are, when supplied, PNG
// screenshots of the live on-screen Recharts charts (HomesEngine.tsx's
// export captures them via chartCapture.ts and passes the bytes in as
// `args.drawdown.drawdownChartPng` / `boqDonutPng`). The hand-drawn vector
// fallbacks below are used only when no screenshot exists (cluster export,
// whose districts aren't mounted). Chart/legend data colours are deliberately
// NOT re-themed so the legend always matches the on-screen charts.
//
// Page flow: title + hero + disclaimer, then numbered teal sections
// (Site & Building, Projected Returns, Capital Drawdown, Where the Money
// Goes, Indicator Breakdown) and, when `args.narrative` is supplied, the
// narrator's "honest take". Sections flow onto further pages as needed,
// each page carrying the header band.

import { reportError } from "@/lib/errors/client";
import { PDFDocument, rgb, type PDFImage, type PDFPage } from "pdf-lib";
import { buildPdfNarrative, NARRATIVE_HIGHLIGHT_MARKER } from "../lib/districtNarrator";
import type { BuildAiPromptArgs } from "../lib/shareTextBuilders";
import {
  BRAND,
  CONTENT_TOP,
  CONTENT_W,
  MARGIN,
  PAGE_W,
  ROW_H,
  addBrandPage,
  drawBarRow,
  drawCallout,
  drawFooters,
  drawHero,
  drawRow,
  drawSection,
  drawSectionBar,
  drawTitleBlock,
  ensure,
  hex,
  loadBrandAssets,
  rect,
  text,
  triggerPdfDownload,
  wrapText,
  type BrandAssets,
  type Flow,
  type Fonts,
  type RGB,
} from "./pdfBrand";

// Chart / legend data colours (match the on-screen Recharts charts).
const DATA = {
  land: hex("#5B6B78"),
  building: hex("#1F3864"),
  fees: hex("#7D6478"),
  external: hex("#6B7A52"),
  contingency: hex("#A98544"),
  lineBoq: hex("#B0412E"),
  lineInflow: hex("#5C6E3B"),
  lineGap: hex("#C79A3E"),
};

const PRODUCT_LOGO_PATH = "/pdf/loc8d-wordmark-white.png";
const FOOTER_LABEL = "LOC8d | loc8d.beavle.com";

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
// above which the footer is lifted (see drawFooters' liftByPage), never on every page — same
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
): Promise<number> {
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

  text(page, "SPONSORED", MARGIN, y + h + 6, { font: fonts.regular, size: 7.5, color: BRAND.grey });
  page.drawImage(image, { x, y, width: w, height: h });
  return h;
}

// ---------- Line chart: capital drawdown plan ----------

function drawDrawdownLineChart(flow: Flow, args: HomesCardReportArgs, chartImg?: PDFImage): void {
  const { fonts } = flow.assets;
  const { chartData } = args.drawdown;
  const barTitle = "3. Capital Drawdown";

  const boxH = chartImg ? 160 : chartData.length < 2 ? 24 : 190;
  ensure(flow, 26 + 18 + boxH + 30);
  flow.y = drawSectionBar(flow.page, fonts, flow.y, barTitle);
  const page = flow.page;
  let y = flow.y - 18;

  text(page, "BOQ disbursement vs. capital inflow (NGN M)", MARGIN, y, { font: fonts.regular, size: 8, color: BRAND.grey });
  y -= 14;

  if (chartImg) {
    const scale = Math.min(CONTENT_W / chartImg.width, boxH / chartImg.height);
    const w = chartImg.width * scale;
    const h = chartImg.height * scale;
    page.drawImage(chartImg, { x: MARGIN, y: y - h, width: w, height: h });
    flow.y = y - h - 14;
  } else if (chartData.length < 2) {
    text(page, "Not enough drawdown data to chart.", MARGIN, y - 10, { font: fonts.regular, size: 9, color: BRAND.body });
    flow.y = y - 30;
  } else {
    const CHART_H = 140;
    const AXIS_W = 44;
    const plotW = CONTENT_W - AXIS_W;
    const plotH = CHART_H - 24;
    const chartLeft = MARGIN + AXIS_W;
    const chartBottom = y - 6 - plotH;

    const months = chartData.map((d) => d.month);
    const disbursement = chartData.map((d) => d.disbursementM);
    const inflow = chartData.map((d) => d.inflowM);
    const gap = chartData.map((d) => d.gapM);

    const rawMax = Math.max(1, ...disbursement, ...inflow, ...gap);
    const niceMax = Math.ceil(rawMax / 4) * 4 || 4;
    const step = niceMax / 4;
    const minMonth = months[0];
    const monthSpan = Math.max(1, months[months.length - 1] - minMonth);
    const xFor = (m: number) => chartLeft + ((m - minMonth) / monthSpan) * plotW;
    const yFor = (v: number) => chartBottom + (Math.max(0, v) / niceMax) * plotH;

    for (let gv = 0; gv <= niceMax + 0.01; gv += step) {
      const gy = yFor(gv);
      page.drawLine({ start: { x: chartLeft, y: gy }, end: { x: chartLeft + plotW, y: gy }, thickness: 0.5, color: rgb(BRAND.rule.r, BRAND.rule.g, BRAND.rule.b), dashArray: [2, 2] });
      const label = Math.round(gv).toString();
      const lw = fonts.regular.widthOfTextAtSize(label, 7);
      text(page, label, chartLeft - lw - 6, gy - 3, { font: fonts.regular, size: 7, color: BRAND.grey });
    }
    const tickEvery = Math.max(1, Math.ceil(months.length / 13));
    months.forEach((m, i) => {
      if (i % tickEvery !== 0 && i !== months.length - 1) return;
      const label = String(m);
      const lw = fonts.regular.widthOfTextAtSize(label, 7);
      text(page, label, xFor(m) - lw / 2, chartBottom - 12, { font: fonts.regular, size: 7, color: BRAND.grey });
    });

    const drawSeries = (arr: number[], color: RGB) => {
      for (let i = 1; i < arr.length; i++) {
        page.drawLine({
          start: { x: xFor(months[i - 1]), y: yFor(arr[i - 1]) },
          end: { x: xFor(months[i]), y: yFor(arr[i]) },
          thickness: 1.6,
          color: rgb(color.r, color.g, color.b),
        });
      }
    };
    drawSeries(disbursement, DATA.lineBoq);
    drawSeries(inflow, DATA.lineInflow);
    drawSeries(gap, DATA.lineGap);

    y = chartBottom - 30;
    let lx = MARGIN;
    const legendDot = (label: string, color: RGB) => {
      page.drawCircle({ x: lx + 4, y: y + 3, size: 4, color: rgb(color.r, color.g, color.b) });
      lx += 12;
      text(page, label, lx, y, { font: fonts.regular, size: 8.5, color: BRAND.body });
      lx += fonts.regular.widthOfTextAtSize(label, 8.5) + 20;
    };
    legendDot("BOQ disbursement", DATA.lineBoq);
    legendDot("Capital inflow", DATA.lineInflow);
    legendDot("Funding gap", DATA.lineGap);
    flow.y = y - 16;
  }

  if (chartData.some((d) => d.gapM > 0)) {
    const peak = chartData.reduce((m, d) => (d.gapM > m.gapM ? d : m), chartData[0]);
    text(flow.page, `Peak funding gap: ${args.fmtMoneyValue(peak.gapM * 1e6)} around month ${peak.month}`, MARGIN, flow.y, { font: fonts.bold, size: 9, color: BRAND.rust });
    flow.y -= 18;
  }
  flow.y -= 10;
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

function drawBoqSection(flow: Flow, args: HomesCardReportArgs, donutImg?: PDFImage): void {
  const { fonts } = flow.assets;
  const boq = args.drawdown.boq;
  const slices: Array<{ label: string; value: number; color: RGB }> = [
    { label: "Land", value: boq.landCost, color: DATA.land },
    { label: "Building", value: boq.buildingTotal, color: DATA.building },
    { label: "Professional fees", value: boq.feesTotal, color: DATA.fees },
    { label: "External works", value: boq.externalTotal, color: DATA.external },
    { label: "Contingency", value: boq.contingencyTotal, color: DATA.contingency },
  ];
  const total = slices.reduce((s, r) => s + r.value, 0) || 1;
  const title = "4. Where the Money Goes";

  ensure(flow, 26 + 14 + 100 + 12 + ROW_H * slices.length);
  flow.y = drawSectionBar(flow.page, fonts, flow.y, title);

  const box = 100;
  const cx = MARGIN + CONTENT_W / 2;
  const cy = flow.y - 14 - box / 2;
  if (donutImg) {
    const scale = Math.min(box / donutImg.width, box / donutImg.height);
    const w = donutImg.width * scale;
    const h = donutImg.height * scale;
    flow.page.drawImage(donutImg, { x: cx - w / 2, y: cy - h / 2, width: w, height: h });
  } else {
    drawDonut(flow.page, cx, cy, 48, 27, slices);
  }
  flow.y = cy - box / 2 - 12;

  slices.forEach((r, i) => {
    if (ensure(flow, ROW_H)) flow.y = drawSectionBar(flow.page, fonts, flow.y, `${title} (cont.)`);
    flow.y = drawRow(flow.page, fonts, flow.y, i, {
      name: r.label,
      value: args.fmtMoneyValue(r.value),
      sub: `${pct(r.value / total, 0)} of total project cost`,
      swatch: r.color,
    });
  });
  flow.y -= 24;
}

// ---------- Narrative ----------

// Strips the narrator's zero-width highlight marker and returns paragraph
// blocks alongside which block (if any) renders as the highlighted callout,
// per districtNarrator.ts's NARRATIVE_HIGHLIGHT_MARKER convention.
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

function drawNarrative(flow: Flow, args: HomesCardReportArgs): void {
  const { fonts } = flow.assets;
  const raw = buildPdfNarrative(args.narrative!);
  const { title, paragraphs, highlightIndex } = splitNarrative(raw);

  ensure(flow, 26 + 80);
  flow.y = drawSectionBar(flow.page, fonts, flow.y, `6. ${title || "The honest take"}`);
  flow.y -= 20;

  paragraphs.forEach((para, i) => {
    if (i === highlightIndex) {
      const lines = wrapText(para, fonts.bold, 10, CONTENT_W - 36);
      const boxH = lines.length * 14 + 20;
      ensure(flow, boxH + 14);
      rect(flow.page, { x: MARGIN, y: flow.y - boxH, w: CONTENT_W, h: boxH, color: BRAND.cream });
      rect(flow.page, { x: MARGIN, y: flow.y - boxH, w: 4, h: boxH, color: BRAND.rust });
      let ly = flow.y - 18;
      lines.forEach((l) => {
        text(flow.page, l, MARGIN + 20, ly, { font: fonts.bold, size: 10, color: BRAND.ink });
        ly -= 14;
      });
      flow.y -= boxH + 16;
      return;
    }

    // A block whose first line is a ":"-suffixed header (e.g. "Why the
    // numbers look this way:") renders as a teal heading plus bullet list.
    const blockLines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    const isSection = blockLines.length > 1 && /:$/.test(blockLines[0]) && blockLines.slice(1).every((l) => l.startsWith("- "));

    if (isSection) {
      ensure(flow, 40);
      text(flow.page, blockLines[0], MARGIN, flow.y, { font: fonts.bold, size: 10.5, color: BRAND.teal });
      flow.y -= 17;
      blockLines.slice(1).forEach((l) => {
        wrapText(l.replace(/^- /, ""), fonts.regular, 9.5, CONTENT_W - 16).forEach((bl, bi) => {
          ensure(flow, 14);
          if (bi === 0) rect(flow.page, { x: MARGIN + 2, y: flow.y + 2.5, w: 3, h: 3, color: BRAND.rust });
          text(flow.page, bl, MARGIN + 14, flow.y, { font: fonts.regular, size: 9.5, color: BRAND.body });
          flow.y -= 14;
        });
      });
      flow.y -= 8;
      return;
    }

    wrapText(para, fonts.regular, 9.5, CONTENT_W).forEach((l) => {
      ensure(flow, 14);
      text(flow.page, l, MARGIN, flow.y, { font: fonts.regular, size: 9.5, color: BRAND.body });
      flow.y -= 14;
    });
    flow.y -= 8;
  });
}

/**
 * Draws one district into an already-created PDFDocument. Factored out so a
 * combined multi-district report can put several districts in ONE document /
 * ONE download (see generateHomesClusterReportPdf).
 */
async function drawDistrictIntoDoc(doc: PDFDocument, assets: BrandAssets, args: HomesCardReportArgs): Promise<void> {
  const { fonts } = assets;
  const drawdownChartImg = args.drawdown.drawdownChartPng ? await doc.embedPng(args.drawdown.drawdownChartPng) : undefined;
  const boqDonutImg = args.drawdown.boqDonutPng ? await doc.embedPng(args.drawdown.boqDonutPng) : undefined;

  const flow: Flow = { doc, assets, page: addBrandPage(doc, assets), y: CONTENT_TOP };
  const { unitMix, sim } = args;

  const subtitle = [
    args.district.city,
    `${args.scenario} scenario`,
    `Score ${args.score.overall.toFixed(0)}/100`,
    typeof args.rank === "number" ? `Rank #${args.rank}` : null,
  ]
    .filter(Boolean)
    .join(" \u00B7 ");

  flow.y = drawTitleBlock(flow.page, fonts, flow.y, { eyebrow: "District Assessment", title: args.district.name, subtitle });
  flow.y = drawHero(flow.page, fonts, flow.y, { label: "Money You'll Need", value: args.fmtMoneyValue(sim.baselineCost) });
  flow.y = drawCallout(flow.page, fonts, flow.y, {
    heading: "Preliminary estimate",
    body: "Figures are projections based on typical district assumptions, not a surveyed site or a formal valuation. Verify with a qualified professional before committing capital.",
  });

  drawSection(flow, "1. Site & Building", [
    { name: "Recommended land", value: args.recommendedLandLabel },
    {
      name: "Building type",
      value: `${unitMix.unitCount} x ${unitMix.unitType.label}`,
      sub: `${unitMix.unitType.sizeSqm} sqm each \u00B7 ${unitMix.tier} tier \u00B7 ${unitMix.parkingSpaces} parking`,
    },
    { name: "Storeys", value: `${unitMix.floorsUsed} of ${unitMix.maxFloors}`, sub: "Floors used vs. maximum allowed" },
    {
      name: "Buildable area",
      value: `${Math.round(sim.gfa).toLocaleString()} sqm`,
      sub: `of ${Math.round(sim.permittedGfa).toLocaleString()} sqm permitted (${pct(sim.utilizationPct, 0)})`,
    },
  ]);

  drawSection(flow, "2. Projected Returns", [
    { name: "Projected ROI (P50)", value: pct(sim.p50Roi), sub: "Median projected outcome" },
    { name: "Yield on cost", value: pct(sim.yieldOnCost) },
    {
      name: "Projected NPV (P50)",
      value: args.fmtMoneyValue(sim.p50Npv),
      sub: `P10 ${args.fmtMoneyValue(sim.p10Npv)} \u00B7 P90 ${args.fmtMoneyValue(sim.p90Npv)}`,
    },
    { name: "Chance of going over budget", value: pct(sim.overrunProbability, 0) },
    { name: "Chance of positive NPV", value: pct(sim.positiveNpvProbability, 0) },
  ]);

  drawDrawdownLineChart(flow, args, drawdownChartImg);
  drawBoqSection(flow, args, boqDonutImg);

  const indicators = Object.entries(args.score.indicators);
  if (indicators.length) {
    const title = "5. Indicator Breakdown";
    ensure(flow, 26 + ROW_H * indicators.length);
    flow.y = drawSectionBar(flow.page, fonts, flow.y, title);
    indicators.forEach(([label, value], i) => {
      if (ensure(flow, ROW_H)) flow.y = drawSectionBar(flow.page, fonts, flow.y, `${title} (cont.)`);
      flow.y = drawBarRow(flow.page, fonts, flow.y, i, { name: label, value: `${Math.round(value)}`, fraction: value / 100 });
    });
    flow.y -= 24;
  }

  if (args.narrative) drawNarrative(flow, args);
}

/**
 * Generates and downloads the single-district assessment PDF.
 */
export async function generateHomesCardReportPdf(
  args: HomesCardReportArgs & { adCreative?: PdfAdCreative | null },
): Promise<void> {
  const doc = await PDFDocument.create();
  const assets = await loadBrandAssets(doc, { productLogoPath: PRODUCT_LOGO_PATH, footerLabel: FOOTER_LABEL });
  await drawDistrictIntoDoc(doc, assets, args);

  const lift: Record<number, number> = {};
  if (args.adCreative) {
    const pages = doc.getPages();
    // A bad/incompatible ad creative must never block the report itself --
    // same fail-open posture fetchHomesPdfAd uses for the fetch.
    try {
      const h = await drawPdfImageAd(doc, pages[pages.length - 1], assets.fonts, args.adCreative);
      lift[pages.length - 1] = h + 18;
    } catch (err) {
      reportError(err, "homes/generateDistrictCardPdf:ad");
    }
  }

  drawFooters(doc, assets, lift);
  const bytes = await doc.save();
  triggerPdfDownload(bytes, args.fileName ?? `${args.district.name.replace(/[^a-z0-9]+/gi, "_")}_assessment.pdf`);
}

/**
 * ONE combined PDF covering several districts (e.g. a whole cluster group),
 * each starting on a fresh page, in a single download -- browsers block
 * every automatic download after the first from one click.
 */
export async function generateHomesClusterReportPdf(
  entries: HomesCardReportArgs[],
  fileName = "cluster_assessment.pdf",
  adCreative?: PdfAdCreative | null,
): Promise<void> {
  const doc = await PDFDocument.create();
  const assets = await loadBrandAssets(doc, { productLogoPath: PRODUCT_LOGO_PATH, footerLabel: FOOTER_LABEL });

  for (const entry of entries) {
    await drawDistrictIntoDoc(doc, assets, entry);
  }

  const lift: Record<number, number> = {};
  if (adCreative) {
    const pages = doc.getPages();
    try {
      const h = await drawPdfImageAd(doc, pages[pages.length - 1], assets.fonts, adCreative);
      lift[pages.length - 1] = h + 18;
    } catch (err) {
      reportError(err, "homes/generateDistrictCardPdf:ad");
    }
  }

  drawFooters(doc, assets, lift);
  const bytes = await doc.save();
  triggerPdfDownload(bytes, fileName);
}
