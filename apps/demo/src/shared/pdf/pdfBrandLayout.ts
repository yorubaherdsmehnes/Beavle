// src/shared/pdf/pdfBrandLayout.ts
//
// Drawing primitives for the branded "JV Proposal" style report
// (navy header block, circular logo badge, KPI stat card grid,
// shaded total row, strikethrough text, bottom verdict banner).
//
// These are layout-agnostic building blocks, drop them next to your
// existing generateViabilityReportPdf.ts and call them from the
// cover section. Nothing here reads app state directly.

import { rgb, type PDFDocument, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";

// ---------- Shared background watermark ----------
//
// "eazybuilding" tiled watermark (public/pdf_background.png), painted
// full-bleed behind every page of every branded PDF export (HOMES,
// Viability, Compliance/Risk, Funding Gap) so exports are consistently
// on-brand no matter which report generator produced them.
const BACKGROUND_IMAGE_URL = "/pdf_background.png";

export async function loadPdfBackgroundImage(doc: PDFDocument): Promise<PDFImage | null> {
  try {
    const res = await fetch(BACKGROUND_IMAGE_URL);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return await doc.embedPng(bytes);
  } catch {
    return null; // don't let a missing/failed asset break PDF export
  }
}

/** Tiles the watermark image down the full height of a page, edge to edge. */
export function drawPdfBackground(page: PDFPage, img: PDFImage | null): void {
  if (!img) return;
  const pageW = page.getWidth();
  const pageH = page.getHeight();
  const scale = pageW / img.width;
  const tileH = img.height * scale;
  for (let y = pageH - tileH; y > -tileH; y -= tileH) {
    page.drawImage(img, { x: 0, y, width: pageW, height: tileH });
  }
}

export interface Cursor {
  page: PDFPage;
  y: number;
}

export const NAVY: [number, number, number] = [0.102, 0.114, 0.141]; // #1A1D24, --color-ink, Manifest 19 §4
export const RED: [number, number, number] = [0.831, 0.392, 0.353]; // #D4645A, --color-wave-red, Manifest 19 §4
// Report badge/accent color, swapped from RED to the app's own indigo
// accent (--color-indigo / --color-wave-accent, #4C5FFF) so exports read
// as Wave rather than borrowing the danger-adjacent red for branding.
export const INDIGO: [number, number, number] = [0.298, 0.373, 1];
export const LIGHT_GRAY_FILL: [number, number, number] = [0.95, 0.95, 0.96];
export const LIGHT_INDIGO_FILL: [number, number, number] = [0.902, 0.914, 1]; // #E6E9FF
export const BORDER_GRAY: [number, number, number] = [0.85, 0.85, 0.87];
export const MUTED_TEXT: [number, number, number] = [0.45, 0.45, 0.48];

const GRADE_BAND_COLOR: [number, number, number] = INDIGO;

// Shared semantic palette + grade/classification color lookups, so every
// report cover (Viability, Compliance, Risk) colors its headline badge
// the same way instead of each generator inventing its own. Values match
// generateViabilityReportPdf.ts's original FLAG_COLOR/GRADE_COLOR, which
// is where this palette was first defined.
export const FLAG_COLOR = {
  danger: [0.61, 0.29, 0.24] as [number, number, number],
  warning: [0.66, 0.52, 0.27] as [number, number, number],
  ok: [0.42, 0.48, 0.32] as [number, number, number],
  info: [0.32, 0.42, 0.56] as [number, number, number],
};

/** Color for each letterGradeForPercent/letterGradeForRiskScore band, good (A) to bad (F). */
export const GRADE_LETTER_COLOR: Record<"A" | "B" | "C" | "D" | "F", [number, number, number]> = {
  A: FLAG_COLOR.ok,
  B: [0.36, 0.45, 0.5],
  C: FLAG_COLOR.warning,
  D: FLAG_COLOR.danger,
  F: FLAG_COLOR.danger,
};

/**
 * Short classification label + color for a Risk Report's 0–10 riskScore,
 * for use as a header badgeSubLabel, the Risk-report equivalent of
 * Viability's riskClassLabel ("SAFE CAPITAL STORE" etc).
 */
export function riskBandLabel(riskScoreOutOf10: number): { label: string; color: [number, number, number] } {
  if (riskScoreOutOf10 <= 3) return { label: "LOW RISK", color: FLAG_COLOR.ok };
  if (riskScoreOutOf10 <= 6) return { label: "MODERATE RISK", color: FLAG_COLOR.warning };
  return { label: "HIGH RISK", color: FLAG_COLOR.danger };
}

/**
 * Short classification label + color for a Compliance Report's hard-stop /
 * override state, for use as a header badgeSubLabel.
 */
export function complianceBandLabel(opts: {
  hardStop: boolean;
  overridden: boolean;
}): { label: string; color: [number, number, number] } {
  if (!opts.hardStop) return { label: "CLEAR TO PROCEED", color: FLAG_COLOR.ok };
  if (opts.overridden) return { label: "PROCEEDING, PROVISIONAL", color: FLAG_COLOR.warning };
  return { label: "ON HOLD", color: FLAG_COLOR.danger };
}

/**
 * Converts a 0-100 percentage into a letter grade (A/B/C/D/F), the same
 * A-D banding ViabilityReportSnapshot.grade already uses, extended with
 * an F band below 50 so compliance/risk scores (which can go lower than
 * viability's grade ever does) still map to something legible.
 */
export function letterGradeForPercent(percent: number): "A" | "B" | "C" | "D" | "F" {
  if (percent >= 90) return "A";
  if (percent >= 75) return "B";
  if (percent >= 60) return "C";
  if (percent >= 50) return "D";
  return "F";
}

/** Risk score is 0 (clear) to 10 (severe), inverted before grading, since a LOW risk score is a GOOD grade. */
export function letterGradeForRiskScore(riskScoreOutOf10: number): "A" | "B" | "C" | "D" | "F" {
  return letterGradeForPercent((10 - riskScoreOutOf10) * 10);
}

/**
 * Small square badge showing a single letter grade on the indigo brand
 * fill, the "62/100 -> D" / "4/10 -> C" tile from the report mockups.
 * Distinct from drawHeaderBand's circular initial badge: this one always
 * carries a grade letter, not the app initial.
 */
export function drawGradeTile(
  cursor: Cursor,
  opts: { x: number; y: number; size: number; letter: string; bold: PDFFont; color?: [number, number, number] },
): void {
  const size = opts.size;
  cursor.page.drawRectangle({
    x: opts.x,
    y: opts.y,
    width: size,
    height: size,
    color: rgb(...(opts.color ?? GRADE_BAND_COLOR)),
  });
  const fontSize = size * 0.46;
  const w = opts.bold.widthOfTextAtSize(opts.letter, fontSize);
  cursor.page.drawText(opts.letter, {
    x: opts.x + (size - w) / 2,
    y: opts.y + size * 0.3,
    size: fontSize,
    font: opts.bold,
    color: rgb(1, 1, 1),
  });
}

function toWinAnsiSafe(text: string): string {
  return text
    .replace(/₦/g, "N")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "--")
    .replace(/\u2026/g, "...")
    .replace(/[^\x00-\xFF]/g, "");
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

/**
 * Wraps doc.addPage so every page created from here on -- including ones
 * added deep inside pagination helpers (ensureSpace, table/list
 * overflow, etc.) that don't have bgImage threaded into their own
 * signatures -- automatically gets the watermark painted in first, with
 * no changes needed at each individual addPage call site. Call this once,
 * right after loadPdfBackgroundImage, before any page is added.
 */
export function autoBackgroundPages(doc: PDFDocument, bgImage: PDFImage | null): void {
  if (!bgImage) return;
  const originalAddPage = doc.addPage.bind(doc);
  doc.addPage = ((...args: Parameters<typeof originalAddPage>) => {
    const page = originalAddPage(...args);
    drawPdfBackground(page, bgImage);
    return page;
  }) as typeof doc.addPage;
}
export function ensureSpace(doc: PDFDocument, cursor: Cursor, needed: number, marginTop: number, bgImage?: PDFImage | null): Cursor {
  if (cursor.y - needed < marginTop) {
    const page = doc.addPage(cursor.page.getSize() as unknown as [number, number]);
    if (bgImage) drawPdfBackground(page, bgImage);
    return { page, y: cursor.page.getHeight() - marginTop };
  }
  return cursor;
}

/**
 * Full-width dark navy header band with a title, optional subtitle/meta
 * line, and a circular badge (e.g. a single letter) at the right.
 * Mirrors the top block in the JV Proposal reference layout.
 */
export function drawHeaderBand(
  cursor: Cursor,
  opts: {
    contentW: number;
    marginX: number;
    height: number;
    title: string;
    subtitle?: string;
    meta?: string;
    bold: PDFFont;
    regular: PDFFont;
    badgeLetter?: string;
    badgeColor?: [number, number, number];
    // Opt-in, defaults to the original filled-circle badge so Compliance/
    // Risk report callers are unaffected. "text" drops the circle fill
    // entirely and just draws the letter in badgeColor -- for callers
    // where the color itself (not a background chip) is meant to carry
    // the meaning, e.g. viability's grade going green-to-red.
    badgeStyle?: "circle" | "text";
    // Small colored label rendered just under the badge -- e.g. a Risk
    // Classification tag sitting under the Grade letter on the cover.
    badgeSubLabel?: string;
    badgeSubColor?: [number, number, number];
  },
): Cursor {
  const top = cursor.y;
  cursor.page.drawRectangle({
    x: 0,
    y: top - opts.height,
    width: cursor.page.getWidth(),
    height: opts.height,
    color: rgb(...NAVY),
  });

  let textY = top - 42;
  const titleFontSize = 20;
  cursor.page.drawText(toWinAnsiSafe(opts.title), {
    x: opts.marginX,
    y: textY,
    size: titleFontSize,
    font: opts.bold,
    color: rgb(1, 1, 1),
  });

  if (opts.subtitle) {
    textY -= 24;
    cursor.page.drawText(toWinAnsiSafe(opts.subtitle), {
      x: opts.marginX,
      y: textY,
      size: 9,
      font: opts.regular,
      color: rgb(0.8, 0.82, 0.9),
    });
  }

  if (opts.meta) {
    textY -= 14;
    cursor.page.drawText(toWinAnsiSafe(opts.meta), {
      x: opts.marginX,
      y: textY,
      size: 8,
      font: opts.regular,
      color: rgb(0.7, 0.72, 0.82),
    });
  }

  if (opts.badgeLetter) {
    const badgeStyle = opts.badgeStyle ?? "circle";
    // "circle" (Compliance/Risk reports) keeps its original size/position
    // untouched below. "text" (Viability's grade letter) is sized and
    // placed to match the reference sketch: a much larger letter parked
    // in the top-right corner of the band rather than centered on it,
    // with the risk-classification label rendered as an actual filled
    // badge/chip sitting directly under it, right-aligned to the same
    // edge as the letter.
    const badgeFontSize = badgeStyle === "text" ? titleFontSize * 2 : titleFontSize;
    // `size` in pdf-lib's drawCircle is a radius, not a diameter, keep
    // the filled-circle variant (Compliance/Risk reports) comfortably
    // inside the band; "text" style draws no circle at all, so its
    // `circleSize` only sets how far the letter sits from the right
    // margin, and can run bigger without overflowing anything.
    const circleSize = badgeStyle === "circle" ? 32 : 24;
    const cx = cursor.page.getWidth() - opts.marginX - circleSize;
    const cy = badgeStyle === "text" ? top - badgeFontSize * 0.78 : top - opts.height / 2;
    if (badgeStyle === "circle") {
      cursor.page.drawCircle({
        x: cx,
        y: cy,
        size: circleSize,
        color: rgb(...(opts.badgeColor ?? INDIGO)),
      });
    }
    const letterColor = badgeStyle === "text" ? rgb(...(opts.badgeColor ?? INDIGO)) : rgb(1, 1, 1);
    const w = opts.bold.widthOfTextAtSize(opts.badgeLetter, badgeFontSize);
    // Right-aligned to the band's right margin (not centered on cx as
    // the circle variant is) so the letter's own right edge, not its
    // midpoint, is what lines up with the corner and with the badge
    // chip beneath it.
    const letterRightX = cursor.page.getWidth() - opts.marginX;
    cursor.page.drawText(opts.badgeLetter, {
      x: badgeStyle === "text" ? letterRightX - w : cx - w / 2,
      y: cy - badgeFontSize * 0.35,
      size: badgeFontSize,
      font: opts.bold,
      color: letterColor,
    });
    if (opts.badgeSubLabel) {
      const subSize = 15;
      const safeSubLabel = toWinAnsiSafe(opts.badgeSubLabel);
      const subW = opts.bold.widthOfTextAtSize(safeSubLabel, subSize);
      if (badgeStyle === "text") {
        // Bare colored text, no chip background -- sits right-aligned
        // under the big letter, same as the filled-chip version was
        // positioned, just without the rectangle behind it.
        const textY = cy - badgeFontSize * 0.35 - 10 - subSize;
        cursor.page.drawText(safeSubLabel, {
          x: letterRightX - subW,
          y: textY,
          size: subSize,
          font: opts.bold,
          color: rgb(...(opts.badgeSubColor ?? opts.badgeColor ?? INDIGO)),
        });
        return { page: cursor.page, y: top - opts.height - 20 };
      }
      cursor.page.drawText(safeSubLabel, {
        x: cx - subW / 2,
        y: cy - circleSize * 0.75,
        size: subSize,
        font: opts.bold,
        color: rgb(...(opts.badgeSubColor ?? opts.badgeColor ?? INDIGO)),
      });
    }
  }

  return { page: cursor.page, y: top - opts.height - 20 };
}

export interface StatCardSpec {
  value: string;
  caption: string;
  valueColor?: [number, number, number];
  strikethrough?: boolean;
}

/**
 * Draws a row of bordered KPI cards (2-3 across), big value, small caption
 * underneath. Wraps to a new row automatically if more cards are passed
 * than fit `perRow`.
 */
export function drawStatCardRow(
  doc: PDFDocument,
  cursor: Cursor,
  cards: StatCardSpec[],
  opts: { marginX: number; contentW: number; bold: PDFFont; regular: PDFFont; perRow?: number; marginTop: number },
): Cursor {
  const perRow = opts.perRow ?? 3;
  const gap = 10;
  const cardW = (opts.contentW - gap * (perRow - 1)) / perRow;
  const cardH = 62;

  let c = ensureSpace(doc, cursor, cardH + 12, opts.marginTop);
  const rowTop = c.y;

  cards.forEach((card, i) => {
    const col = i % perRow;
    if (i > 0 && col === 0) {
      c = { page: c.page, y: c.y }; // new row uses same cursor.y tracking below
    }
    const x = opts.marginX + col * (cardW + gap);
    const rowY = rowTop - Math.floor(i / perRow) * (cardH + 10);

    c.page.drawRectangle({
      x,
      y: rowY - cardH,
      width: cardW,
      height: cardH,
      color: rgb(...LIGHT_GRAY_FILL),
      borderColor: rgb(...BORDER_GRAY),
      borderWidth: 0.75,
    });

    const valueColor = card.valueColor ?? NAVY;
    const valueSize = 15;
    const safeValue = toWinAnsiSafe(card.value);
    const valueW = opts.bold.widthOfTextAtSize(safeValue, valueSize);
    const valueX = x + (cardW - valueW) / 2;
    const valueY = rowY - 26;

    c.page.drawText(safeValue, {
      x: valueX,
      y: valueY,
      size: valueSize,
      font: opts.bold,
      color: rgb(...valueColor),
    });

    if (card.strikethrough) {
      c.page.drawLine({
        start: { x: valueX - 2, y: valueY + valueSize / 2 - 1 },
        end: { x: valueX + valueW + 2, y: valueY + valueSize / 2 - 1 },
        thickness: 1,
        color: rgb(...valueColor),
      });
    }

    const captionSize = 7;
    const safeCaption = toWinAnsiSafe(card.caption.toUpperCase());
    const captionW = opts.regular.widthOfTextAtSize(safeCaption, captionSize);
    c.page.drawText(safeCaption, {
      x: x + (cardW - captionW) / 2,
      y: rowY - cardH + 12,
      size: captionSize,
      font: opts.regular,
      color: rgb(...MUTED_TEXT),
    });
  });

  const rows = Math.ceil(cards.length / perRow);
  return { page: c.page, y: rowTop - rows * (cardH + 10) };
}

/**
 * Full-width ad banner strip pinned to the very bottom edge of a page
 * (y:0 upward), sitting BELOW the existing "EazyBuild · Page N of M"
 * footer text (drawn at y:24 in both generators) so the two never
 * overlap. Unlike drawSponsorCredit (one quiet line, last page only),
 * this is a visible ad placement, an "AD" chip plus one line of copy,
 * on a light indigo tint band, drawn on EVERY page. Callers decide
 * whether to draw it at all (free users, and student/NYSC users whose
 * PRO access came from a comp entitlement rather than a paid plan).
 */
export function drawAdBannerStrip(
  page: PDFPage,
  opts: { marginX: number; text: string; bold: PDFFont; regular: PDFFont },
): void {
  const bandHeight = 20;
  page.drawRectangle({
    x: 0,
    y: 0,
    width: page.getWidth(),
    height: bandHeight,
    color: rgb(...LIGHT_INDIGO_FILL),
  });

  const tagW = 22;
  const tagH = 12;
  const tagY = (bandHeight - tagH) / 2;
  page.drawRectangle({
    x: opts.marginX,
    y: tagY,
    width: tagW,
    height: tagH,
    color: rgb(...INDIGO),
  });
  page.drawText("AD", {
    x: opts.marginX + 4,
    y: tagY + 3,
    size: 7,
    font: opts.bold,
    color: rgb(1, 1, 1),
  });

  page.drawText(opts.text, {
    x: opts.marginX + tagW + 10,
    y: bandHeight / 2 - 3,
    size: 8,
    font: opts.regular,
    color: rgb(...NAVY),
  });
}
// ---------- Image-based ad placements (engine_pdf_credit / engine_pdf_banner) ----------
//
// engine_pdf_credit and engine_pdf_banner are IMAGE_PLACEMENTS now (see
// src/lib/ads/adTypes.ts) — these draw a real embedded creative image
// instead of the legacy hardcoded text (drawSponsorCredit /
// drawAdBannerStrip below, which stay in place only for sim_png_export's
// still-text-only credit). Fetch the creative first via
// fetchPdfAdCreative(placement) in ./fetchPdfAdCreative.ts, then pass it
// here to embed + draw.

export interface PdfAdCreativeInput {
  imageBytes: ArrayBuffer;
  imageFormat: "jpg" | "png";
  // CONTACT_ONLY_PLACEMENTS (adTypes.ts): phone/email, not a click_url —
  // neither is drawn by drawSponsorCreditImage/drawAdBannerImage below
  // (they're image-only, quiet placements), kept here only so callers
  // passing a PdfAdCreative through don't need to strip fields first.
  contactPhone?: string;
  contactEmail?: string;
  advertiserName?: string;
}

/**
 * Embeds a creative's raw bytes once, up front — pdf-lib's embedPng/
 * embedJpg are async, but both draw functions below are called from
 * inside a synchronous `pages.forEach` in every caller (one draw per
 * page for the banner). Embedding once here and handing the resulting
 * PDFImage to the (synchronous) draw calls avoids the "async work never
 * awaited inside forEach, doc.save() races ahead of it" bug that calling
 * doc.embedPng/embedJpg per-page inside the loop would have caused.
 */
export async function embedPdfAdImage(doc: PDFDocument, ad: PdfAdCreativeInput): Promise<PDFImage> {
  return ad.imageFormat === "png" ? doc.embedPng(ad.imageBytes) : doc.embedJpg(ad.imageBytes);
}

/**
 * Quiet, last-page-only sponsor credit — the image equivalent of
 * drawSponsorCredit. Small (26px tall), sits just above the
 * "EazyBuild · Page N of M" footer (drawn at y:24 elsewhere in each
 * generator), same "one clear subject, not a shout" placement as before,
 * just an embedded image instead of a text line. Pass an already-
 * embedded image from embedPdfAdImage.
 */
export function drawSponsorCreditImage(page: PDFPage, marginX: number, image: PDFImage): void {
  const maxH = 26;
  const scale = Math.min(maxH / image.height, 1);
  const w = image.width * scale;
  const h = image.height * scale;
  page.drawImage(image, { x: marginX, y: 34, width: w, height: h });
}

/**
 * Full-width ad banner strip pinned to the bottom edge of a page, image
 * variant of drawAdBannerStrip. Same "AD" chip + light indigo band, drawn
 * on EVERY page, but the copy line is replaced with the embedded
 * creative image instead of static text. Pass an already-embedded image
 * from embedPdfAdImage (embed once outside the per-page loop, reuse the
 * same PDFImage on every page).
 */
export function drawAdBannerImage(
  page: PDFPage,
  opts: { marginX: number; bold: PDFFont },
  image: PDFImage,
): void {
  const bandHeight = 20;
  page.drawRectangle({
    x: 0,
    y: 0,
    width: page.getWidth(),
    height: bandHeight,
    color: rgb(...LIGHT_INDIGO_FILL),
  });

  const tagW = 22;
  const tagH = 12;
  const tagY = (bandHeight - tagH) / 2;
  page.drawRectangle({
    x: opts.marginX,
    y: tagY,
    width: tagW,
    height: tagH,
    color: rgb(...INDIGO),
  });
  page.drawText("AD", {
    x: opts.marginX + 4,
    y: tagY + 3,
    size: 7,
    font: opts.bold,
    color: rgb(1, 1, 1),
  });

  const maxH = bandHeight - 6;
  const scale = Math.min(maxH / image.height, 1);
  const w = image.width * scale;
  const h = image.height * scale;
  page.drawImage(image, {
    x: opts.marginX + tagW + 10,
    y: (bandHeight - h) / 2,
    width: w,
    height: h,
  });
}

/**
 * Legible "Call ..." / "Email ..." contact strip for a printed ad
 * creative. Replaces the old tiny dim caption line (7.5pt, low-contrast
 * MUTED_TEXT) that used to carry the phone/email under an ad image —
 * on a printed/downloaded document that text is effectively unreadable.
 * This draws a light rounded panel with the advertiser name (if any) in
 * bold navy, and phone/email each on their own line with a small bold
 * label so a reader can actually find and use the number without
 * squinting. Returns the total height consumed so callers can lay out
 * whatever comes next.
 */
export function drawAdContactBar(
  page: PDFPage,
  opts: {
    x: number;
    y: number; // TOP of the bar; content is drawn downward from here
    width: number;
    bold: PDFFont;
    regular: PDFFont;
    contactPhone: string;
    contactEmail?: string;
    advertiserName?: string;
    // Tighter sizing for spots with little vertical room to spare (e.g.
    // BEGiN's single ad, squeezed between the checklist and the verdict
    // banner) — smaller type, tighter line spacing, same layout otherwise.
    compact?: boolean;
    // Draws the panel at this exact height instead of the height its own
    // content needs (e.g. to match an ad image's height when the bar sits
    // beside it rather than underneath it). Content still lays out
    // top-down from opts.y as usual; this only overrides the rectangle/
    // return height, so pick a value tall enough for the text to fit.
    height?: number;
  },
): number {
  const nameSize = opts.compact ? 9 : 10;
  const lineSize = opts.compact ? 8 : 9.5;
  const linePadX = opts.compact ? 8 : 10;
  const lineGap = opts.compact ? 11 : 14;
  const nameGap = opts.compact ? 12 : 16;
  const topPad = opts.compact ? 6 : 8;
  const bottomPad = opts.compact ? 4 : 6;
  const lines: { label: string; value: string }[] = [{ label: "Call", value: opts.contactPhone }];
  if (opts.contactEmail) lines.push({ label: "Email", value: opts.contactEmail });

  // 1. Calculate wrapped lines for the advertiser name first
  const maxTextWidth = opts.width - (linePadX * 2);
  const nameLines = opts.advertiserName ? wrapText(opts.advertiserName, opts.bold, nameSize, maxTextWidth) : [];
  
  // 2. Calculate height dynamically based on how many lines the name requires
  const nameLineHeight = opts.compact ? 10 : 12;
  const nameH = nameLines.length > 0 
    ? (nameLines.length * nameLineHeight) + (nameGap - nameLineHeight) 
    : 0;
  
  const height = opts.height ?? topPad + nameH + lines.length * lineGap + bottomPad;

  page.drawRectangle({
    x: opts.x,
    y: opts.y - height,
    width: opts.width,
    height,
    color: rgb(...LIGHT_INDIGO_FILL),
    borderColor: rgb(...INDIGO),
    borderWidth: 0.75,
  });

  let ty = opts.y - (opts.compact ? 11 : 14);
  
  // 3. Draw the multi-line name
  if (nameLines.length > 0) {
    nameLines.forEach((line) => {
      page.drawText(line, {
        x: opts.x + linePadX,
        y: ty,
        size: nameSize,
        font: opts.bold,
        color: rgb(...NAVY),
      });
      ty -= nameLineHeight; // Step down for each wrapped line
    });
    // Adjust ty for the gap between the last name line and the contact info
    ty -= (nameGap - nameLineHeight); 
  }

  // 4. Draw contact information
  lines.forEach(({ label, value }) => {
    page.drawText(`${label}:`, {
      x: opts.x + linePadX,
      y: ty,
      size: lineSize,
      font: opts.bold,
      color: rgb(...INDIGO),
    });
    const labelW = opts.bold.widthOfTextAtSize(`${label}: `, lineSize);
    page.drawText(value, {
      x: opts.x + linePadX + labelW,
      y: ty,
      size: lineSize,
      font: opts.bold,
      color: rgb(...NAVY),
    });
    ty -= lineGap;
  });

  return height;
}

/**
 * Dedicated "Sponsored" panel that lays out up to 3 ad creatives side
 * by side, each with its own image and a drawAdContactBar underneath —
 * for reports (e.g. BEGiN's export) that show several ads in a row
 * instead of a single quiet credit. This is drawn as its own boxed
 * section (own heading, own space reserved via ensureSpace before the
 * call), never crammed into the page-number footer strip the way a
 * single sponsor credit is — the footer stays footer-only text.
 */
export function drawAdRow(
  doc: PDFDocument,
  page: PDFPage,
  opts: {
    x: number;
    y: number; // TOP of the section, content drawn downward
    width: number;
    bold: PDFFont;
    regular: PDFFont;
  },
  ads: { image: PDFImage; contactPhone: string; contactEmail?: string; advertiserName?: string }[],
): number {
  if (ads.length === 0) return 0;
  const gap = 12;
  const colW = (opts.width - gap * (ads.length - 1)) / ads.length;
  const imgMaxH = 90;

  page.drawText("SPONSORED", {
    x: opts.x,
    y: opts.y,
    size: 8,
    font: opts.regular,
    color: rgb(...MUTED_TEXT),
  });
  let top = opts.y - 14;

  let maxColHeight = 0;
  ads.forEach((ad, i) => {
    const colX = opts.x + i * (colW + gap);
    const scale = Math.min(colW / ad.image.width, imgMaxH / ad.image.height, 1);
    const w = ad.image.width * scale;
    const h = ad.image.height * scale;
    const imgX = colX + (colW - w) / 2;
    page.drawImage(ad.image, { x: imgX, y: top - h, width: w, height: h });
    const barTop = top - h - 6;
    const barH = drawAdContactBar(page, {
      x: colX,
      y: barTop,
      width: colW,
      bold: opts.bold,
      regular: opts.regular,
      contactPhone: ad.contactPhone,
      contactEmail: ad.contactEmail,
      advertiserName: ad.advertiserName,
    });
    const colHeight = 14 + h + 6 + barH;
    if (colHeight > maxColHeight) maxColHeight = colHeight;
  });

  return maxColHeight;
}

export function drawRowHighlight(cursor: Cursor, marginX: number, contentW: number, rowHeight = 16): void {
  cursor.page.drawRectangle({
    x: marginX - 4,
    y: cursor.y - rowHeight + 10,
    width: contentW + 8,
    height: rowHeight,
    color: rgb(...LIGHT_GRAY_FILL),
  });
}

/**
 * Full-width bottom banner (e.g. "VERDICT"), colored label + wrapped
 * paragraph, on a navy (or custom) background band.
 *
 * Pinned to the bottom edge of the page (or the top edge of the ad
 * banner strip, when one will be drawn on this page) rather than
 * floating wherever the preceding content happens to end, pass
 * `bottomY: 20` when the page will carry an ad banner (its 20pt-tall
 * strip lives at y:0–20), or omit/0 for a page with no ad banner.
 */
export function drawVerdictBanner(
  doc: PDFDocument,
  cursor: Cursor,
  opts: {
    marginX: number;
    contentW: number;
    label: string;
    body: string;
    bold: PDFFont;
    regular: PDFFont;
    bg?: [number, number, number];
    labelColor?: [number, number, number];
    bottomY?: number;
    bgImage?: PDFImage | null;
  },
): Cursor {
  const safeBody = toWinAnsiSafe(opts.body);
  const words = safeBody.split(" ");
  const size = 10;
  const maxWidth = opts.contentW;
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (opts.regular.widthOfTextAtSize(test, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const padding = 24;
  const height = padding * 2 + 20 + lines.length * 14;
  const bottomY = opts.bottomY ?? 0;

  // Anchor to the bottom edge (or ad-banner top) regardless of how much
  // space is left above the preceding content, if it doesn't fit
  // cleanly below that content, start a fresh page so the banner still
  // sits flush at the bottom rather than overlapping.
  let page = cursor.page;
  let top = bottomY + height;
  if (top > cursor.y) {
    page = doc.addPage([page.getWidth(), page.getHeight()]);
    if (opts.bgImage) drawPdfBackground(page, opts.bgImage);
    top = bottomY + height;
  }

  page.drawRectangle({
    x: 0,
    y: bottomY,
    width: page.getWidth(),
    height,
    color: rgb(...(opts.bg ?? NAVY)),
  });

  let ty = top - padding - 10;
  page.drawText(toWinAnsiSafe(opts.label.toUpperCase()), {
    x: opts.marginX,
    y: ty,
    size: 10,
    font: opts.bold,
    color: rgb(...(opts.labelColor ?? RED)),
  });
  ty -= 18;

  lines.forEach((l) => {
    page.drawText(l, {
      x: opts.marginX,
      y: ty,
      size,
      font: opts.regular,
      color: rgb(1, 1, 1),
    });
    ty -= 14;
  });

  return { page, y: bottomY };
}

/** Short-form currency: NGN 111.78M / NGN 576K, for KPI cards (vs. the full formatNaira used in line-item tables). */
export function formatNairaShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}N${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}N${(abs / 1_000).toFixed(0)}K`;
  return `${sign}N${abs.toFixed(0)}`;
}