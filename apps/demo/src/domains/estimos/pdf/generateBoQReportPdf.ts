// src/domains/begin/utils/generateBoQReportPdf.ts
//
// Standalone PDF export for BEGiN (the Nigeria Building Estimates
// estimator). BEGiN sits outside the (app) engine tier-gating system
// (see src/app/begin/page.tsx), so this doesn't hook into
// EngineActionsMenu/ExportGateModal like the other engines' PDFs do —
// it's invoked directly from BoQNigeria.tsx's own "Export PDF" button,
// same as exportCSV() is invoked directly for the CSV button.
//
// Reuses the same shared branding kit (src/shared/pdf/pdfBrandLayout.ts)
// every other engine's PDF export uses — same navy header band, same
// tiled watermark background on every page, same KPI stat cards — so a
// BEGiN export looks like it belongs to the same product as a
// Viability/Risk/Funding Gap report instead of a one-off.
//
// Visual hierarchy, top to bottom:
//   1. Navy cover band — report title, project identity, generated date
//   2. KPI stat card — the number a reader wants first (estimated cost to
//      build), before any line-item detail
//   3. Preliminary-estimate disclaimer, set apart in a tinted note
//   4. One section per build stage — zebra-striped line items, a
//      highlighted subtotal row closing each stage
//   5. Build Cost Summary — total cost to build (materials + labour)
//   7. Material verification checklist
//   8. "Bottom line" summary text, flowing inline (not a pinned bottom
//      banner)
//   9. Sponsored ad (when present) — pinned flush to the very bottom
//      edge of the last page (y:0), full page width, no side margins
//      and no internal padding, so the creative bleeds edge to edge and
//      reads as a genuine footer band rather than boxed-in content.
//      Space for it is reserved above (ensureSpace) so it never overlaps
//      the bottom-line text; if it doesn't fit under that text, it
//      starts a fresh page and pins to the bottom of that page instead.
//  10. Footer page numbers — every page EXCEPT the last, since the ad
//      (or, absent an ad, the bottom-line text itself) closes out the
//      last page instead.

import { reportError } from "@/lib/errors/client";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import {
  drawHeaderBand,
  drawStatCardRow,
  drawRowHighlight,
  drawPdfBackground,
  loadPdfBackgroundImage,
  formatNairaShort,
  NAVY,
  RED,
  MUTED_TEXT,
  BORDER_GRAY,
  type Cursor as BrandCursor,
} from "@/shared/pdf/pdfBrandLayout";
import type { PdfAdCreative } from "@/shared/pdf/fetchPdfAdCreative";

function toWinAnsiSafe(text: string): string {
  return text
    .replace(/₦/g, "NGN ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "--")
    .replace(/\u2026/g, "...")
    .replace(/[^\x00-\xFF]/g, "");
}

interface Cursor {
  page: PDFPage;
  y: number;
}


const MARGIN = 50;
const PAGE_W = 595.28; // A4 pt
const PAGE_H = 841.89;
const CONTENT_W = PAGE_W - MARGIN * 2;

function ensureSpace(doc: PDFDocument, cursor: Cursor, needed: number): Cursor {
  if (cursor.y - needed < MARGIN) {
    const page = doc.addPage([PAGE_W, PAGE_H]);
    return { page, y: PAGE_H - MARGIN };
  }
  return cursor;
}

function drawText(
  cursor: Cursor,
  text: string,
  opts: { font: PDFFont; size: number; color?: [number, number, number]; x?: number },
): void {
  cursor.page.drawText(toWinAnsiSafe(text), {
    x: opts.x ?? MARGIN,
    y: cursor.y,
    size: opts.size,
    font: opts.font,
    color: rgb(...(opts.color ?? [0.1, 0.1, 0.12])),
  });
}

/** Section title + rule, small-caps navy label — same visual weight as a report h2. */
function sectionHeader(doc: PDFDocument, cursor: Cursor, bold: PDFFont, title: string, sub?: string): Cursor {
  cursor = ensureSpace(doc, cursor, sub ? 48 : 36);
  cursor.y -= 8;
  drawText(cursor, title.toUpperCase(), { font: bold, size: 12, color: NAVY });
  cursor.y -= 6;
  cursor.page.drawLine({
    start: { x: MARGIN, y: cursor.y },
    end: { x: MARGIN + CONTENT_W, y: cursor.y },
    thickness: 1,
    color: rgb(...NAVY),
  });
  cursor.y -= 14;
  if (sub) {
    drawText(cursor, sub, { font: bold, size: 8.5, color: MUTED_TEXT });
    cursor.y -= 16;
  }
  return cursor;
}

/** A single line-item row: label left, value right, optional zebra fill and bold/emphasis treatment. */
function metricRow(
  doc: PDFDocument,
  cursor: Cursor,
  regular: PDFFont,
  bold: PDFFont,
  label: string,
  value: string,
  opts: { boldRow?: boolean; color?: [number, number, number]; zebra?: boolean; size?: number } = {},
): Cursor {
  cursor = ensureSpace(doc, cursor, 20);
  const size = opts.size ?? 9.5;
  if (opts.zebra) {
    drawRowHighlight(cursor as unknown as BrandCursor, MARGIN, CONTENT_W, size + 8);
  }
  const font = opts.boldRow ? bold : regular;
  drawText(cursor, label, { font, size, color: opts.boldRow ? NAVY : [0.3, 0.3, 0.33] });
  const valueWidth = font.widthOfTextAtSize(value, size);
  drawText(cursor, value, {
    font,
    size,
    color: opts.color ?? (opts.boldRow ? NAVY : [0.1, 0.1, 0.12]),
    x: MARGIN + CONTENT_W - valueWidth,
  });
  cursor.y -= size + 4.5;
  return cursor;
}

/**
 * A stage line item: the item name (bold, small) with its cost right-aligned
 * on the first line, and a dimmer, plain-English detail line underneath
 * ("12 bags (50kg) - 40% of this stage") instead of the old single-line,
 * comma-separated "name - unit, qty, frac%" format. Reads like a real BoQ
 * line rather than a CSV row.
 */
function lineItemRow(
  doc: PDFDocument,
  cursor: Cursor,
  regular: PDFFont,
  bold: PDFFont,
  line: BoQReportStageLine,
  stageName: string,
  opts: { zebra?: boolean } = {},
): Cursor {
  const nameSize = 9.5;
  const detailSize = 8;
  // Format: "This stage is X% of <item>" — reads correctly as "this
  // stage's slice IS X% of the item's total", replacing the old
  // "X% of this stage" wording, which had it backwards (the % is the
  // item's total that landed in this stage, not a share of the stage).
  const detail = [line.qty && line.unit ? `${line.qty} ${line.unit}` : line.qty || line.unit, line.fracLabel ? `${stageName} is ${line.fracLabel} of ${line.name}` : ""]
    .filter(Boolean)
    .join("  -  ");
  const rowHeight = detail ? nameSize + detailSize + 9 : nameSize + 6;
  cursor = ensureSpace(doc, cursor, rowHeight + 2);
  if (opts.zebra) {
    drawRowHighlight(cursor as unknown as BrandCursor, MARGIN, CONTENT_W, rowHeight);
  }
  drawText(cursor, line.name, { font: bold, size: nameSize, color: [0.16, 0.16, 0.2] });
  const value = formatNaira(line.cost);
  const valueWidth = bold.widthOfTextAtSize(value, nameSize);
  drawText(cursor, value, { font: bold, size: nameSize, color: [0.16, 0.16, 0.2], x: MARGIN + CONTENT_W - valueWidth });
  cursor.y -= nameSize + 3;
  if (detail) {
    drawText(cursor, detail, { font: regular, size: detailSize, color: MUTED_TEXT });
    cursor.y -= detailSize + 6;
  } else {
    cursor.y -= 3;
  }
  return cursor;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsiSafe(text).split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ── Public data shape ──────────────────────────────────────────────────
//
// Deliberately a plain data snapshot (not the live component's state/
// refs), so this module stays a pure function of its inputs and can be
// dynamically imported without pulling BoQNigeria.tsx's client tree
// along with it, same reasoning as the other engines' generators.

export interface BoQReportStageLine {
  name: string;
  unit: string;
  qty: string; // pre-formatted, e.g. quantity or day count, already stringified by the caller
  fracLabel: string; // e.g. "40%" or ""
  cost: number;
}

export interface BoQReportStageGroup {
  name: string;
  lines: BoQReportStageLine[];
  subtotal: number;
}

export interface BoQReportSnapshot {
  templateName: string;
  /** "survey" = measured from an iDRAW drawing; anything else = a typical-dimensions template. */
  geometrySource?: "template" | "survey";
  state: string;
  tier: string;
  generatedAt: number;
  stageGroups: BoQReportStageGroup[];
  wastageTotal: number;
  bufferTotal: number;
  procurementBufferPct: number;
  logisticsTotal: number;
  /** Total cost to build: materials + labour. */
  grandTotal: number;
  verificationNotes: Record<string, string>;
}

function formatNaira(n: number): string {
  return "NGN " + Math.round(n).toLocaleString("en-NG");
}

/**
 * "Bottom line" summary — the same headline copy the old pinned navy
 * verdict banner used to carry, now drawn as ordinary flowing content
 * (red label + wrapped body text) rather than a full-bleed bottom-pinned
 * band. Returns the cursor after the text so the ad (or, if there's no
 * ad, the footer) can be drawn underneath it.
 */
function drawBottomLineText(
  doc: PDFDocument,
  cursor: Cursor,
  regular: PDFFont,
  bold: PDFFont,
  body: string,
): Cursor {
  const size = 9.5;
  const lines = wrapText(body, regular, size, CONTENT_W);
  cursor = ensureSpace(doc, cursor, 16 + lines.length * 13);
  cursor.y -= 6;
  drawText(cursor, "BOTTOM LINE", { font: bold, size: 9.5, color: RED });
  cursor.y -= 15;
  lines.forEach((line) => {
    cursor = ensureSpace(doc, cursor, 13);
    drawText(cursor, line, { font: regular, size, color: [0.15, 0.15, 0.18] });
    cursor.y -= 13;
  });
  cursor.y -= 4;
  return cursor;
}

/**
 * Draws exactly one sponsored ad, pinned flush to the very bottom edge
 * of the page (y:0), spanning the FULL page width — not CONTENT_W, no
 * side margins — with no padding around the image itself, so the
 * creative bleeds edge to edge like a true footer band rather than
 * boxed-in content. Height is derived from the image's own aspect ratio
 * at full page width (capped so it can't swallow the whole page).
 *
 * Reserves its full height above the cursor's current position first；
 * if it doesn't fit below whatever content precedes it, starts a fresh
 * page and pins to that page's bottom instead — this is why the
 * function takes/returns a Cursor even though the image itself always
 * lands at y:0 on whichever page it ends up on.
 */
async function drawSingleSponsoredAd(
  doc: PDFDocument,
  cursor: Cursor,
  regular: PDFFont,
  ad: PdfAdCreative,
): Promise<Cursor> {
  const image = ad.imageFormat === "png" ? await doc.embedPng(ad.imageBytes) : await doc.embedJpg(ad.imageBytes);

  // Full page width, no margins. Height follows the image's own aspect
  // ratio at that width, capped at 130pt so an unusually tall/narrow
  // creative can't dominate the page.
  const w = PAGE_W;
  const maxH = 150;
  const h = Math.min(maxH, (image.height / image.width) * w);

  const labelH = 0;
  const labelGap = 0;
  const totalH = labelH + labelGap;

  const c = ensureSpace(doc, cursor, totalH);

  // "SPONSORED" label still respects the normal content margin, even
  // though the image itself doesn't — it's a caption sitting above a
  // full-bleed band, not part of the bleed.
  c.page.drawText("SPONSORED", {
    x: MARGIN,
    y: c.y,
    size: 7,
    font: regular,
    color: rgb(...MUTED_TEXT),
  });

  // Image is pinned to the absolute bottom of THIS page (y:0), full
  // width, regardless of where the cursor happened to land — that's the
  // "fixed to the bottom" placement.
  c.page.drawImage(image, { x: 0, y: 0, width: w, height: h });

  return { page: c.page, y: c.y - labelH - labelGap - h };
}

// begin_pdf_export — a single ad, pinned flush to the bottom edge of the
// last page, full page width, no margins/padding. Space for it is
// reserved above the "Bottom line" text; on the page where the ad is
// drawn, the ad IS the page's footer — no "BEGiN by EazyBuild - Page N
// of M" text is drawn underneath it. `adCreative` is optional/nullable
// so ad-free tiers (checked by the caller via isPdfAdFree) and a
// failed/empty fetch both just fall back to the normal page-number
// footer, same fail-open posture fetchPdfAdCreative itself already uses.
export async function generateBoQReportPdf(
  snapshot: BoQReportSnapshot,
  adCreative?: PdfAdCreative | null,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Shared "eazybuilding" watermark, tiled on every page (including any
  // page added later via ensureSpace's own doc.addPage calls) — same
  // brand treatment every other engine's PDF export uses. Patch
  // doc.addPage BEFORE the first page is created so page one gets it
  // automatically too, no separate first-page special case.
  const bgImage = await loadPdfBackgroundImage(doc);
  if (bgImage) {
    const originalAddPage = doc.addPage.bind(doc);
    doc.addPage = ((...args: Parameters<typeof originalAddPage>) => {
      const page = originalAddPage(...args);
      drawPdfBackground(page, bgImage);
      return page;
    }) as typeof doc.addPage;
  }

  let cursor: Cursor = { page: doc.addPage([PAGE_W, PAGE_H]), y: PAGE_H };

  const generatedDate = new Date(snapshot.generatedAt).toLocaleDateString("en-NG", { dateStyle: "medium" });

  // ── 1. Branded cover band ────────────────────────────────────────────
  const bc = drawHeaderBand(
    { page: cursor.page, y: cursor.y } as BrandCursor,
    {
      contentW: CONTENT_W,
      marginX: MARGIN,
      height: 92,
      title: "BUILDING ESTIMATES",
      subtitle: `${snapshot.templateName} - ${snapshot.state} - ${snapshot.tier} tier`,
      meta: `BEGiN by EazyBuild - Generated ${generatedDate}`,
      bold,
      regular,
    },
  );
  cursor = { page: bc.page, y: bc.y - 18 };

  // ── 2. KPI cards — the headline numbers, before any detail ──────────
  cursor = drawStatCardRow(
    doc,
    cursor as unknown as BrandCursor,
    [
      { caption: "Estimated Cost to Build", value: formatNairaShort(snapshot.grandTotal), valueColor: NAVY },
    ],
    { marginX: MARGIN, contentW: CONTENT_W, bold, regular, perRow: 1, marginTop: MARGIN },
  ) as unknown as Cursor;
  cursor.y -= 10;

  // ── 3. Preliminary-estimate disclaimer, set apart as a tinted note ──
  cursor = ensureSpace(doc, cursor, 54);
  const noteTop = cursor.y;
  const disclaimerLines = wrapText(
    snapshot.geometrySource === "survey"
      ? "Quantities are measured from the plan drawn in iDRAW (footprint, walls, openings, fixtures) with standard BEGiN ratios for foundations, roof and finishes. Verify against site conditions before procurement or client commitment."
      : "Quantities are geometry-derived from typical dimensions for this building type, not a specific surveyed drawing. Verify before procurement or client commitment.",
    regular,
    8.5,
    CONTENT_W - 16,
  );
  const noteHeight = 20 + disclaimerLines.length * 11;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: noteTop - noteHeight,
    width: CONTENT_W,
    height: noteHeight,
    color: rgb(0.98, 0.95, 0.93),
    borderColor: rgb(0.75, 0.5, 0.43),
    borderWidth: 0.75,
  });
  cursor.y -= 14;
  drawText(cursor, "PRELIMINARY ESTIMATE", { font: bold, size: 8.5, x: MARGIN + 10, color: [0.61, 0.29, 0.24] });
  cursor.y -= 12;
  disclaimerLines.forEach((line) => {
    drawText(cursor, line, { font: regular, size: 8.5, x: MARGIN + 10, color: [0.45, 0.35, 0.32] });
    cursor.y -= 11;
  });
  cursor.y = noteTop - noteHeight - 18;

  // ── 4. Stage-by-stage breakdown ──────────────────────────────────────
  // Zero-cost lines (an item overridden to 0, or simply not part of this
  // building type/tier) are left out entirely rather than printed as a
  // "NGN 0" row — a preliminary estimate reads cleaner when every printed
  // line represents real spend.
  snapshot.stageGroups.forEach((g, i) => {
    const lines = g.lines.filter((l) => l.cost > 0);
    if (lines.length === 0) return;
    cursor = sectionHeader(doc, cursor, bold, `${i + 1}. ${g.name}`);
    lines.forEach((l, idx) => {
      cursor = lineItemRow(doc, cursor, regular, bold, l, g.name, { zebra: idx % 2 === 0 });
    });
    cursor.y -= 3;
    cursor = metricRow(doc, cursor, regular, bold, "Stage Subtotal", formatNaira(g.subtotal), {
      boldRow: true,
      color: NAVY,
    });
    cursor.y -= 12;
  });

  // ── 5. Build Cost Summary ────────────────────────────────────────────
  // Only the total itself always prints; every "Included" line above it
  // (wastage, procurement buffer, logistics) is omitted when that setting
  // is 0% / NGN 0, so a reader isn't shown allowances that don't apply.
  cursor = sectionHeader(doc, cursor, bold, "Build Cost Summary");
  let bcsZebra = true;
  if (snapshot.wastageTotal > 0) {
    cursor = metricRow(doc, cursor, regular, bold, "Included: Wastage Allowance (cutting/spillage loss on site)", formatNaira(snapshot.wastageTotal), { zebra: bcsZebra });
    bcsZebra = !bcsZebra;
  }
  if (snapshot.bufferTotal > 0 && snapshot.procurementBufferPct > 0) {
    cursor = metricRow(
      doc, cursor, regular, bold,
      `Included: Procurement Buffer (${snapshot.procurementBufferPct}% - covers short deliveries)`,
      formatNaira(snapshot.bufferTotal),
      { zebra: bcsZebra },
    );
    bcsZebra = !bcsZebra;
  }
  if (snapshot.logisticsTotal > 0) {
    cursor = metricRow(doc, cursor, regular, bold, "Included: Logistics & Haulage", formatNaira(snapshot.logisticsTotal), { zebra: bcsZebra });
    bcsZebra = !bcsZebra;
  }
  cursor.y -= 3;
  cursor = metricRow(doc, cursor, regular, bold, "TOTAL COST TO BUILD (materials + labour)", formatNaira(snapshot.grandTotal), {
    boldRow: true,
    color: NAVY,
    size: 12,
  });
  cursor.y -= 14;

  // ── 7. Material verification checklist ───────────────────────────────
  const notesEntries = Object.entries(snapshot.verificationNotes);
  if (notesEntries.length > 0) {
    cursor = sectionHeader(
      doc, cursor, bold, "Material Verification Checklist",
      "Dimensional/strength shortfall -- ordering more does not fix this. Verify on delivery:",
    );
    notesEntries.forEach(([category, note]) => {
      cursor = ensureSpace(doc, cursor, 26);
      cursor.page.drawCircle({ x: MARGIN + 3, y: cursor.y + 3, size: 2.5, color: rgb(...NAVY) });
      drawText(cursor, category, { font: bold, size: 9, x: MARGIN + 12, color: [0.15, 0.15, 0.18] });
      cursor.y -= 12;
      const lines = wrapText(note, regular, 8.5, CONTENT_W - 12);
      lines.forEach((line) => {
        cursor = ensureSpace(doc, cursor, 12);
        drawText(cursor, line, { font: regular, size: 8.5, color: [0.4, 0.4, 0.43], x: MARGIN + 12 });
        cursor.y -= 11;
      });
      cursor.y -= 5;
    });
  }

  // ── 8. "Bottom line" text — same headline copy the old pinned verdict
  // banner carried, now flowing directly above the ad instead of pinned
  // to the page's bottom edge.
  cursor = drawBottomLineText(
    doc,
    cursor,
    regular,
    bold,
    `Estimated cost to build of ${formatNaira(snapshot.grandTotal)}, covering materials and labour. Verify quantities against a real takeoff before client use.`,
  );

  // ── 9. Sponsored ad — pinned flush to the bottom edge of the page,
  // full page width, no margins/padding. Takes the place of the
  // page-number footer on whichever page it lands on (see step 10).
  let adDrawnOnLastPage = false;
  if (adCreative) {
    try {
      cursor = await drawSingleSponsoredAd(doc, cursor, regular, adCreative);
      adDrawnOnLastPage = true;
    } catch (err) {
      reportError(err, "estimos/generateBoQReportPdf:ad");
    }
  }

  // ── 10. Footer page numbers ──────────────────────────────────────────
  // Every page gets the "Page N of M" footer EXCEPT the last one when an
  // ad was successfully drawn there — the ad itself closes out that
  // page, fully replacing the footer rather than stacking above it.
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    if (adDrawnOnLastPage && i === pages.length - 1) return;
    page.drawText(`BEGiN by EazyBuild - Page ${i + 1} of ${pages.length}`, {
      x: MARGIN,
      y: 24,
      size: 7.5,
      font: regular,
      color: rgb(...BORDER_GRAY),
    });
  });

  return doc.save();
}

export function downloadBoQReportPdf(bytes: Uint8Array, fileName = "BEGiN_BoQ_Report.pdf") {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}