// src/domains/homes/reports/pdfBrand.ts
//
// Shared Beavle PDF house style, matched to the EstimOS report template:
//   - charcoal header band with the BEAVLE wordmark (left) and the product
//     wordmark (right), a rust stripe under it, repeated on every page
//   - rust eyebrow + short rust rule, big charcoal title, grey subtitle
//   - teal hero box with a rust bottom edge
//   - cream callout with a rust left bar
//   - teal section bars with a rust left tab
//   - alternating white / cream rows: bold name left, bold value right,
//     small grey sub-line underneath
//   - footer: "<Product> | <site>   Page X of N   <date>"
//
// Both LOC8d PDF generators (district card, portfolio) draw through this
// file so the two exports can never drift apart again. Page backgrounds are
// plain white; the old watermark tile is no longer used by the PDFs.

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hex(h: string): RGB {
  const n = h.replace("#", "");
  return {
    r: parseInt(n.slice(0, 2), 16) / 255,
    g: parseInt(n.slice(2, 4), 16) / 255,
    b: parseInt(n.slice(4, 6), 16) / 255,
  };
}
export function mix(a: RGB, b: RGB, t: number): RGB {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}
export function withAlpha(fg: RGB, bg: RGB, alpha: number): RGB {
  // pdf-lib has no native alpha for fills; translucent tints are pre-mixed.
  return mix(bg, fg, alpha);
}
const c = (col: RGB) => rgb(col.r, col.g, col.b);

// Sampled from the EstimOS template.
export const BRAND = {
  header: hex("#2F3337"),
  rust: hex("#AF5239"),
  teal: hex("#1D6966"),
  cream: hex("#F9F5EB"),
  white: hex("#FFFFFF"),
  ink: hex("#2F3337"), // titles, row names, values
  body: hex("#636669"), // paragraph text
  grey: hex("#97999B"), // sub-lines, footer
  rule: hex("#E6E6E6"),
  // data accents (charts, bars) -- kept inside the brand family
  red: hex("#AF5239"),
  green: hex("#1D6966"),
  amber: hex("#B8893C"),
};

export const PAGE_W = 595.28; // A4 pt
export const PAGE_H = 841.89;
export const MARGIN = 50;
export const CONTENT_W = PAGE_W - MARGIN * 2;
export const HEADER_H = 106;
export const STRIPE_H = 4;
export const FOOTER_Y = 34;
export const BOTTOM_LIMIT = 70; // content must stay above this (footer zone)
export const CONTENT_TOP = PAGE_H - HEADER_H - STRIPE_H - 34;

export function toWinAnsiSafe(t: string): string {
  return t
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

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

export interface BrandAssets {
  fonts: Fonts;
  beavleLogo: PDFImage;
  productLogo: PDFImage;
  /** Shown in the footer, e.g. "LOC8d | loc8d.beavle.com". */
  footerLabel: string;
}

async function fetchPng(doc: PDFDocument, path: string): Promise<PDFImage> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load PDF asset (${path}): ${res.status}`);
  return doc.embedPng(await res.arrayBuffer());
}

export async function loadBrandAssets(
  doc: PDFDocument,
  opts: { productLogoPath: string; footerLabel: string },
): Promise<BrandAssets> {
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const [beavleLogo, productLogo] = await Promise.all([
    fetchPng(doc, "/pdf/beavle-wordmark-white.png"),
    fetchPng(doc, opts.productLogoPath),
  ]);
  return { fonts, beavleLogo, productLogo, footerLabel: opts.footerLabel };
}

// ---------- primitives ----------

export function rect(
  page: PDFPage,
  o: { x: number; y: number; w: number; h: number; color: RGB; border?: RGB; borderWidth?: number },
): void {
  page.drawRectangle({
    x: o.x,
    y: o.y,
    width: o.w,
    height: o.h,
    color: c(o.color),
    borderColor: o.border ? c(o.border) : undefined,
    borderWidth: o.border ? (o.borderWidth ?? 1) : undefined,
  });
}

export function text(
  page: PDFPage,
  str: string,
  x: number,
  y: number,
  o: { font: PDFFont; size: number; color: RGB },
): void {
  page.drawText(toWinAnsiSafe(str), { x, y, size: o.size, font: o.font, color: c(o.color) });
}

export function textRight(
  page: PDFPage,
  str: string,
  xRight: number,
  y: number,
  o: { font: PDFFont; size: number; color: RGB },
): void {
  const safe = toWinAnsiSafe(str);
  const w = o.font.widthOfTextAtSize(safe, o.size);
  page.drawText(safe, { x: xRight - w, y, size: o.size, font: o.font, color: c(o.color) });
}

/** Letter-spaced caps for eyebrows / callout headings. */
export function spacedText(
  page: PDFPage,
  str: string,
  x: number,
  y: number,
  o: { font: PDFFont; size: number; color: RGB; spacing?: number },
): void {
  const spacing = o.spacing ?? 0.7;
  let cx = x;
  for (const ch of toWinAnsiSafe(str)) {
    page.drawText(ch, { x: cx, y, size: o.size, font: o.font, color: c(o.color) });
    cx += o.font.widthOfTextAtSize(ch, o.size) + spacing;
  }
}

export function wrapText(str: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsiSafe(str).split(" ");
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

/** Shrinks a font size until the string fits, so long figures never clip. */
export function fitSize(str: string, font: PDFFont, maxSize: number, maxWidth: number): number {
  const safe = toWinAnsiSafe(str);
  let s = maxSize;
  while (s > 8 && font.widthOfTextAtSize(safe, s) > maxWidth) s -= 0.5;
  return s;
}

// ---------- page chrome ----------

/** A fresh white page with the charcoal header band, wordmarks and rust stripe. */
export function addBrandPage(doc: PDFDocument, assets: BrandAssets): PDFPage {
  const page = doc.addPage([PAGE_W, PAGE_H]);
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: rgb(1, 1, 1) });
  rect(page, { x: 0, y: PAGE_H - HEADER_H, w: PAGE_W, h: HEADER_H, color: BRAND.header });
  rect(page, { x: 0, y: PAGE_H - HEADER_H - STRIPE_H, w: PAGE_W, h: STRIPE_H, color: BRAND.rust });

  const midY = PAGE_H - HEADER_H / 2;
  const bH = 15;
  const bW = bH * (assets.beavleLogo.width / assets.beavleLogo.height);
  page.drawImage(assets.beavleLogo, { x: MARGIN, y: midY - bH / 2, width: bW, height: bH });

  const pH = 17;
  const pW = pH * (assets.productLogo.width / assets.productLogo.height);
  page.drawImage(assets.productLogo, { x: PAGE_W - MARGIN - pW, y: midY - pH / 2, width: pW, height: pH });
  return page;
}

/**
 * Stamps "<footerLabel>   Page X of N   <date>" on every page. Call once,
 * after all pages exist. `liftByPage` raises the footer on a page (used when
 * a full-bleed ad sits along the bottom edge of the last page).
 */
export function drawFooters(doc: PDFDocument, assets: BrandAssets, liftByPage: Record<number, number> = {}): void {
  const pages = doc.getPages();
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const { regular } = assets.fonts;
  const size = 7.5;
  pages.forEach((page, i) => {
    const y = FOOTER_Y + (liftByPage[i] ?? 0);
    rect(page, { x: MARGIN, y: y + 13, w: CONTENT_W, h: 0.6, color: BRAND.rule });
    const [name, ...rest] = assets.footerLabel.split("|");
    const nameW = assets.fonts.bold.widthOfTextAtSize(toWinAnsiSafe(name.trim()), size);
    text(page, name.trim(), MARGIN, y, { font: assets.fonts.bold, size, color: BRAND.ink });
    text(page, "|", MARGIN + nameW + 4, y, { font: regular, size, color: BRAND.rust });
    text(page, rest.join("|").trim(), MARGIN + nameW + 12, y, { font: regular, size, color: BRAND.grey });

    const mid = `Page ${i + 1} of ${pages.length}`;
    const midW = regular.widthOfTextAtSize(mid, size);
    text(page, mid, (PAGE_W - midW) / 2, y, { font: regular, size, color: BRAND.grey });
    textRight(page, date, PAGE_W - MARGIN, y, { font: regular, size, color: BRAND.grey });
  });
}

// ---------- blocks ----------

/** Rust eyebrow + short rule, big title, grey subtitle. Returns the next y. */
export function drawTitleBlock(
  page: PDFPage,
  fonts: Fonts,
  y: number,
  o: { eyebrow: string; title: string; subtitle?: string },
): number {
  spacedText(page, o.eyebrow.toUpperCase(), MARGIN, y, { font: fonts.bold, size: 7.5, color: BRAND.rust, spacing: 0.8 });
  rect(page, { x: MARGIN, y: y - 10, w: 28, h: 2, color: BRAND.rust });
  const size = fitSize(o.title, fonts.bold, 26, CONTENT_W);
  text(page, o.title, MARGIN, y - 38, { font: fonts.bold, size, color: BRAND.ink });
  let next = y - 38;
  if (o.subtitle) {
    next -= 20;
    text(page, o.subtitle, MARGIN, next, { font: fonts.regular, size: 9.5, color: BRAND.body });
  }
  return next - 26;
}

/** Teal hero box (label + big figure) with a rust bottom edge. */
export function drawHero(page: PDFPage, fonts: Fonts, y: number, o: { label: string; value: string }): number {
  const h = 78;
  rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h, color: BRAND.teal });
  rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h: 4, color: BRAND.rust });
  text(page, o.label, MARGIN + 22, y - 26, { font: fonts.regular, size: 9.5, color: withAlpha(BRAND.white, BRAND.teal, 0.85) });
  const size = fitSize(o.value, fonts.bold, 30, CONTENT_W - 44);
  text(page, o.value, MARGIN + 22, y - 58, { font: fonts.bold, size, color: BRAND.white });
  return y - h - 26;
}

/** Cream callout with a rust left bar. */
export function drawCallout(page: PDFPage, fonts: Fonts, y: number, o: { heading: string; body: string }): number {
  const lines = wrapText(o.body, fonts.regular, 8.5, CONTENT_W - 44);
  const h = 36 + lines.length * 12;
  rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h, color: BRAND.cream });
  rect(page, { x: MARGIN, y: y - h, w: 4, h, color: BRAND.rust });
  spacedText(page, o.heading.toUpperCase(), MARGIN + 20, y - 18, { font: fonts.bold, size: 7.5, color: BRAND.rust, spacing: 0.5 });
  let ly = y - 36;
  lines.forEach((l) => {
    text(page, l, MARGIN + 20, ly, { font: fonts.regular, size: 8.5, color: BRAND.body });
    ly -= 12;
  });
  return y - h - 26;
}

/** Teal section bar with a rust left tab. */
export function drawSectionBar(page: PDFPage, fonts: Fonts, y: number, title: string): number {
  const h = 26;
  rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h, color: BRAND.teal });
  rect(page, { x: MARGIN, y: y - h, w: 4, h, color: BRAND.rust });
  text(page, title, MARGIN + 16, y - 17, { font: fonts.bold, size: 10.5, color: BRAND.white });
  return y - h;
}

export const ROW_H = 32;
export const ROW_H_PLAIN = 24;

/** One striped row: bold name left, bold value right, grey sub-line below. */
export function drawRow(
  page: PDFPage,
  fonts: Fonts,
  y: number,
  index: number,
  o: { name: string; value: string; sub?: string; valueColor?: RGB; swatch?: RGB },
): number {
  const h = o.sub ? ROW_H : ROW_H_PLAIN;
  if (index % 2 === 1) rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h, color: BRAND.cream });
  const nameY = o.sub ? y - 13 : y - 15;
  const valueW = fonts.bold.widthOfTextAtSize(toWinAnsiSafe(o.value), 9.5);
  let nameX = MARGIN + 12;
  if (o.swatch) {
    rect(page, { x: nameX, y: nameY - 1, w: 8, h: 8, color: o.swatch });
    nameX += 16;
  }
  text(page, o.name, nameX, nameY, { font: fonts.bold, size: 9.5, color: BRAND.ink });
  textRight(page, o.value, PAGE_W - MARGIN - 12, nameY, { font: fonts.bold, size: 9.5, color: o.valueColor ?? BRAND.ink });
  if (o.sub) {
    const maxW = CONTENT_W - 24 - valueW - 12;
    const sub = wrapText(o.sub, fonts.regular, 7.5, maxW)[0] ?? "";
    text(page, sub, MARGIN + 12, y - 25, { font: fonts.regular, size: 7.5, color: BRAND.grey });
  }
  return y - h;
}

/** Row variant that draws a thin score bar in the sub-line position. */
export function drawBarRow(
  page: PDFPage,
  fonts: Fonts,
  y: number,
  index: number,
  o: { name: string; value: string; fraction: number },
): number {
  const h = ROW_H;
  if (index % 2 === 1) rect(page, { x: MARGIN, y: y - h, w: CONTENT_W, h, color: BRAND.cream });
  text(page, o.name, MARGIN + 12, y - 13, { font: fonts.bold, size: 9.5, color: BRAND.ink });
  textRight(page, o.value, PAGE_W - MARGIN - 12, y - 13, { font: fonts.bold, size: 9.5, color: BRAND.ink });
  const barW = CONTENT_W - 24;
  rect(page, { x: MARGIN + 12, y: y - 26, w: barW, h: 4, color: BRAND.rule });
  rect(page, { x: MARGIN + 12, y: y - 26, w: barW * Math.min(1, Math.max(0, o.fraction)), h: 4, color: BRAND.teal });
  return y - h;
}

export function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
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

// ---------- page flow ----------

export interface Flow {
  doc: PDFDocument;
  assets: BrandAssets;
  page: PDFPage;
  y: number;
}

/** Starts a new branded page if `h` won't fit above the footer zone. Returns true if it did. */
export function ensure(flow: Flow, h: number): boolean {
  if (flow.y - h >= BOTTOM_LIMIT) return false;
  flow.page = addBrandPage(flow.doc, flow.assets);
  flow.y = CONTENT_TOP;
  return true;
}

export interface SectionRow {
  name: string;
  value: string;
  sub?: string;
  swatch?: RGB;
  valueColor?: RGB;
}

/** Teal bar + striped rows; repeats the bar (marked "cont.") after a page break. */
export function drawSection(flow: Flow, title: string, rows: SectionRow[]): void {
  const { fonts } = flow.assets;
  const total = 26 + rows.reduce((s, r) => s + (r.sub ? ROW_H : ROW_H_PLAIN), 0);
  // Keep a section whole when it fits on one page; only long lists split.
  if (total <= CONTENT_TOP - BOTTOM_LIMIT) ensure(flow, total);
  else ensure(flow, 26 + ROW_H * 2);
  flow.y = drawSectionBar(flow.page, fonts, flow.y, title);
  rows.forEach((r, i) => {
    if (ensure(flow, r.sub ? ROW_H : ROW_H_PLAIN)) flow.y = drawSectionBar(flow.page, fonts, flow.y, `${title} (cont.)`);
    flow.y = drawRow(flow.page, fonts, flow.y, i, r);
  });
  flow.y -= 24;
}
