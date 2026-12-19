"use client";

// src/domains/homes/generateHomesPortfolioReportPdf.ts
//
// Dedicated PDF template for portfolio-mode (split-capital) results.
// Deliberately a separate document from generateHomesCardReportPdf.ts (the
// single-district card export) rather than a bolted-on section there, since
// the two answer different questions: "which one district" vs "how to
// split across several". This report lays out the three allocations
// (aggressive / balanced / conservative) plus the candidate pool it was
// drawn from, so the reader sees the split, not just whichever allocation
// happened to be selected on screen when they exported.
//
// Visual design intentionally mirrors generateHomesCardReportPdf.ts: same
// dark header band + accent stripe, same PALETTE hex values, and the same
// eazybuilding watermark background (fetched once per export from
// `public/pdf_background.png`, embedded, and stamped behind every page) --
// see that file's header comment for the asset's rationale. Previously
// this report used its own plain light palette with no watermark at all,
// which made the two export types look like they came from different
// products; that's been dropped in favor of a consistent house style.

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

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

// Same watermarked-export palette as generateHomesCardReportPdf.ts (kept
// as a literal copy rather than a shared import, matching this codebase's
// existing per-file PALETTE convention -- see that file for the source of
// truth if the two ever need to be reconciled).
const PALETTE = {
  headerBg: hex("#101216"),
  accentStripe: hex("#2F5FA8"),
  label: hex("#3B6B4C"), // green section/stat labels
  labelDim: hex("#8A8F80"), // muted gray secondary labels
  value: hex("#151A24"), // dark navy value text
  dim: hex("#6B7280"),
  border: hex("#D7DACB"),
  white: hex("#FFFFFF"),
  accent: hex("#4C5FFF"),
  red: hex("#9B4A3D"),
  green: hex("#6B7A52"),
  amber: hex("#A98544"),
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

// Watermark background asset, served from the Next.js `public/` folder --
// see generateHomesCardReportPdf.ts's header comment for why it's fetched
// rather than bundled as base64.
const PDF_WATERMARK_BG_PATH = "/homes-pdf-watermark.png";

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
  opts: { x: number; y: number; w: number; h: number; color: RGB; borderColor?: RGB; borderWidth?: number },
): void {
  page.drawRectangle({
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    color: rgb(opts.color.r, opts.color.g, opts.color.b),
    borderColor: opts.borderColor ? rgb(opts.borderColor.r, opts.borderColor.g, opts.borderColor.b) : undefined,
    borderWidth: opts.borderColor ? (opts.borderWidth ?? 1) : undefined,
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

// ---------- Types matching the API's portfolio output ----------

export interface PortfolioAllocationRow {
  id: string;
  weight: number;
  capitalNgn: number;
}

export interface PortfolioFrontierEntry {
  label: "aggressive" | "balanced" | "conservative" | string;
  riskAversion: number;
  weights: PortfolioAllocationRow[];
  expectedRoi: number;
  variance: number;
}

export interface PortfolioCandidate {
  id: string;
  district: { name: string; city?: string };
  meanRoi: number;
  baselineCost: number;
}

export interface HomesPortfolioReportArgs {
  city: string;
  capitalLabel: string; // pre-formatted, e.g. "1,500,000 USD"
  frontier: PortfolioFrontierEntry[]; // aggressive / balanced / conservative
  candidates: PortfolioCandidate[];
  fmtMoneyValue: (n: number) => string; // pre-bound to the app's currency formatter
  fileName?: string;
}

const TAB_LABELS: Record<string, string> = {
  aggressive: "Aggressive",
  balanced: "Balanced",
  conservative: "Conservative",
};
const TAB_BLURBS: Record<string, string> = {
  aggressive: "Chases the highest expected return; the widest spread of outcomes.",
  balanced: "A middle ground between chasing return and avoiding swings.",
  conservative: "Lowest swing between districts' up and down years; usually the widest split.",
};
const TAB_COLOR_KEYS: Record<string, keyof typeof PALETTE> = {
  aggressive: "red",
  balanced: "accent",
  conservative: "green",
};

// ---------- Page scaffolding (watermark background on every page) ----------
// Mirrors generateHomesCardReportPdf.ts's addWatermarkedPage exactly, so
// both export types produce visually identical page backgrounds.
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

function drawHeader(page: PDFPage, fonts: Fonts, args: HomesPortfolioReportArgs): number {
  drawRoundedRect(page, { x: 0, y: PAGE_H - HEADER_H, w: PAGE_W, h: HEADER_H, color: PALETTE.headerBg });
  text(page, "DEMO", MARGIN, PAGE_H - 30, { font: fonts.bold, size: 11, color: PALETTE.white }); // DEMO
  text(page, "Portfolio Capital Split", MARGIN, PAGE_H - 72, { font: fonts.bold, size: 28, color: PALETTE.white });

  const subtitle = `${args.city} - Capital: ${args.capitalLabel} - LOC8d DEMO, restricted`; // DEMO
  text(page, subtitle, MARGIN, PAGE_H - 92, { font: fonts.regular, size: 10.5, color: withAlpha(PALETTE.white, PALETTE.headerBg, 0.7) });

  drawRoundedRect(page, { x: 0, y: PAGE_H - HEADER_H - 4, w: PAGE_W, h: 4, color: PALETTE.accentStripe });

  let y = PAGE_H - HEADER_H - 30;
  const introLines = wrapText(
    "Your budget clears the threshold where spreading capital across a few districts beats putting it all into one. This report lays out three allocations: aggressive, balanced, and conservative, plus the individual district candidates each was drawn from.",
    fonts.regular,
    9.5,
    CONTENT_W,
  );
  introLines.forEach((l) => {
    text(page, l, MARGIN, y, { font: fonts.regular, size: 9.5, color: PALETTE.dim });
    y -= 13;
  });
  return y - 10;
}

function drawAllocationBlock(
  page: PDFPage,
  fonts: Fonts,
  args: HomesPortfolioReportArgs,
  entry: PortfolioFrontierEntry,
  startY: number,
): number {
  let y = startY;
  const colorKey = TAB_COLOR_KEYS[entry.label] ?? "accent";
  const tint = PALETTE[colorKey];

  // Section header pill
  drawRoundedRect(page, { x: MARGIN, y: y - 20, w: CONTENT_W, h: 24, color: withAlpha(tint, PALETTE.white, 0.12), borderColor: withAlpha(tint, PALETTE.white, 0.4), borderWidth: 1 });
  text(page, `${TAB_LABELS[entry.label] ?? entry.label} split`, MARGIN + 10, y - 14, { font: fonts.bold, size: 12, color: tint });
  text(page, `Expected ROI: ${(entry.expectedRoi * 100).toFixed(1)}%`, PAGE_W - MARGIN - 150, y - 14, { font: fonts.monoBold, size: 11, color: PALETTE.value });
  y -= 32;

  const blurb = TAB_BLURBS[entry.label] ?? "";
  if (blurb) {
    const lines = wrapText(blurb, fonts.regular, 9, CONTENT_W);
    lines.forEach((l) => {
      text(page, l, MARGIN, y, { font: fonts.regular, size: 9, color: PALETTE.dim });
      y -= 12;
    });
    y -= 4;
  }

  const allocations = [...entry.weights]
    .filter((w) => w.weight > 0.01)
    .sort((a, b) => b.weight - a.weight);

  // Table header
  // Column layout: District 0-280, Weight bar+% 280-400, Capital 410-end.
  // Capital starts at +410 with the full remaining width (CONTENT_W - 410,
  // ~105pt) reserved for it, comfortably fitting large formatted amounts
  // without colliding with the weight-percent label.
  text(page, "District", MARGIN, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  text(page, "Weight", MARGIN + 280, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  text(page, "Capital", MARGIN + 410, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  y -= 6;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_W - MARGIN, y },
    thickness: 0.5,
    color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b),
  });
  y -= 14;

  allocations.forEach((a) => {
    const cand = args.candidates.find((c) => c.id === a.id);
    const name = cand?.district?.name || a.id;
    text(page, name, MARGIN, y, { font: fonts.regular, size: 10, color: PALETTE.value });

    // Weight bar
    const barX = MARGIN + 280;
    const barW = 60;
    drawRoundedRect(page, { x: barX, y: y - 3, w: barW, h: 5, color: withAlpha(tint, PALETTE.white, 0.18) });
    drawRoundedRect(page, { x: barX, y: y - 3, w: barW * Math.min(1, a.weight), h: 5, color: tint });
    text(page, `${Math.round(a.weight * 100)}%`, barX + barW + 8, y, { font: fonts.mono, size: 9, color: PALETTE.label });

    text(page, args.fmtMoneyValue(a.capitalNgn), MARGIN + 410, y, { font: fonts.mono, size: 10, color: PALETTE.value });
    y -= 16;
  });

  return y - 14;
}

function drawCandidatePoolPage(page: PDFPage, fonts: Fonts, args: HomesPortfolioReportArgs): void {
  let y = PAGE_H - MARGIN - 10;
  text(page, "Candidate pool", MARGIN, y, { font: fonts.bold, size: 14, color: PALETTE.value });
  y -= 18;
  text(
    page,
    "Every district considered for this portfolio split, ranked by its own expected ROI. Not all of these appear in every allocation above, low-weight slivers are trimmed from the tables.",
    MARGIN,
    y,
    { font: fonts.regular, size: 9, color: PALETTE.dim },
  );
  y -= 24;

  text(page, "District", MARGIN, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  text(page, "Mean ROI", MARGIN + 250, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  text(page, "Cost to build", MARGIN + 340, y, { font: fonts.bold, size: 9, color: PALETTE.labelDim });
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.5, color: rgb(PALETTE.border.r, PALETTE.border.g, PALETTE.border.b) });
  y -= 16;

  const sorted = [...args.candidates].sort((a, b) => b.meanRoi - a.meanRoi);
  sorted.forEach((c, i) => {
    if (y < MARGIN + 20) return; // single-page candidate list; overflow is clipped
    text(page, `${i + 1}. ${c.district.name}`, MARGIN, y, { font: fonts.regular, size: 10, color: PALETTE.value });
    text(page, `${(c.meanRoi * 100).toFixed(1)}%`, MARGIN + 250, y, { font: fonts.mono, size: 10, color: PALETTE.value });
    text(page, args.fmtMoneyValue(c.baselineCost), MARGIN + 340, y, { font: fonts.mono, size: 10, color: PALETTE.value });
    y -= 16;
  });

  text(page, `Generated ${new Date().toLocaleDateString()} - WaVES Portfolio Assessment`, MARGIN, MARGIN - 4, { font: fonts.regular, size: 8, color: PALETTE.dim });
}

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
 * Generates and downloads the portfolio-mode split report: one page laying
 * out all three frontier allocations (aggressive / balanced / conservative)
 * stacked top to bottom, plus a second page listing the full candidate
 * pool each allocation was drawn from. Styled to match
 * generateHomesCardReportPdf.ts's dark header + watermark background house
 * style rather than its own separate look.
 */
export async function generateHomesPortfolioReportPdf(args: HomesPortfolioReportArgs): Promise<void> {
  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc);
  const bg = await loadWatermarkBg(doc);

  let page = addWatermarkedPage(doc, bg);
  let y = drawHeader(page, fonts, args);

  // Sort frontier so conservative (the default-highlighted allocation on
  // screen) appears first, then balanced, then aggressive.
  const order = ["conservative", "balanced", "aggressive"];
  const sortedFrontier = [...args.frontier].sort(
    (a, b) => order.indexOf(a.label) - order.indexOf(b.label),
  );

  sortedFrontier.forEach((entry) => {
    if (y < MARGIN + 160) {
      // Not enough room left on this page for another block; start a new one.
      page = addWatermarkedPage(doc, bg);
      y = PAGE_H - MARGIN;
    }
    y = drawAllocationBlock(page, fonts, args, entry, y);
  });

  const candidatePage = addWatermarkedPage(doc, bg);
  drawCandidatePoolPage(candidatePage, fonts, args);

  const bytes = await doc.save();
  triggerPdfDownload(bytes, args.fileName ?? `portfolio_${args.city.replace(/[^a-z0-9]+/gi, "_")}.pdf`);
}