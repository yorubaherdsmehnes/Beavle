// "Download spreadsheet": the same stage-by-stage report the PDF prints, as an Excel workbook styled like the page and the PDF
// (charcoal header, teal stage bars, terracotta accents, ivory notes). Built only from the API's snapshot, so it carries
// quantities, stage shares and costs, never unit rates. Headings use Georgia as the page does; body text uses Arial,
// because a spreadsheet cannot embed the page's Inter. Text is always written as a plain string, never a formula.
import type ExcelJS from "exceljs";
import type { Alignment, Fill, Font, Worksheet } from "exceljs";
import type { BoqSnapshot } from "./boqTypes";
import { BEAVLE_WORDMARK, ESTIMOS_WORDMARK } from "./wordmarks";

// The page and PDF palette (theme.css), as ARGB.
const INK = "FF303438", MUTED = "FF62676C", LINE = "FFE6DED0", TERRA = "FFB0533A", TEAL = "FF1E6A66";
const CREAM = "FFFAF6EC", TINT = "FFE6EFEA", WHITE = "FFFFFFFF", MINT = "FFCFE3DF";
const BODY = "Arial", HEAD = "Georgia";

const COL_WIDTHS = [48, 14, 13, 13, 30]; // Item, Unit, Qty, Stage %, Cost
const COLS = COL_WIDTHS.length;
const TOTAL_WIDTH = COL_WIDTHS.reduce((a, b) => a + b, 0);
const NAIRA = '"NGN "#,##0';
const PAGE_POINTS = 860; // usable height of one printed A4 page at the fit-to-width scale, in row-height points

const solid = (argb: string): Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const font = (size: number, color = INK, bold = false, name = BODY): Partial<Font> => ({ name, size, bold, color: { argb: color } });
const edge = (argb: string, style: "thin" | "thick" | "medium" = "thin") => ({ style, color: { argb } });

/** Lines a wrapped paragraph needs across `width` columns. Merged cells do not auto-fit, so row heights are set from this. */
const linesFor = (text: string, size: number, width = TOTAL_WIDTH - 4) =>
  text.split("\n").reduce((sum, part) => sum + Math.max(1, Math.ceil((part.length * size * 0.6) / (width * 7 * 0.75))), 0);
const wrappedHeight = (text: string, size: number, pad = 6) => Math.ceil(linesFor(text, size) * size * 1.45 + pad);

const formatDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const asNumber = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v);

export async function snapshotToXlsx(s: BoqSnapshot, appName = "EstimOS"): Promise<ArrayBuffer> {
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  wb.creator = appName;
  wb.title = `${appName} estimate: ${s.templateName}`;
  wb.created = new Date(s.generatedAt);

  const ws: Worksheet = wb.addWorksheet("Estimate", {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.7, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: `&L&8${appName}  |  estimos.beavle.com&C&8Page &P of &N&R&8${formatDate(s.generatedAt)}` },
  });
  ws.columns = COL_WIDTHS.map((width) => ({ width }));
  let r = 0;
  let used = 0; // row-height points on the current printed page

  /** Appends a row of the given height; `fill` paints all columns so the band reads as one block. */
  const add = (height: number, fill?: string) => {
    r += 1;
    const row = ws.getRow(r);
    row.height = height;
    used += height;
    if (fill) for (let c = 1; c <= COLS; c++) row.getCell(c).fill = solid(fill);
    return row;
  };
  type Row = ReturnType<typeof add>;
  const merged = (row: Row, value: string, f: Partial<Font>, align: Partial<Alignment> = {}, from = 1, to = COLS) => {
    if (to > from) ws.mergeCells(r, from, r, to);
    const cell = row.getCell(from);
    cell.value = value;
    cell.font = f;
    cell.alignment = { vertical: "middle", horizontal: "left", ...align };
    return cell;
  };
  // ExcelJS shares one style object across a merged range, so setting a border on the first cell would draw it in every
  // column. Each cell gets its own style copy, with the edge on column 1 only.
  const accent = (row: Row, argb = TERRA) => {
    for (let c = 1; c <= COLS; c++) {
      const cell = row.getCell(c);
      cell.style = { ...cell.style, border: c === 1 ? { left: edge(argb, "thick") } : {} };
    }
  };
  const spacer = (height = 14) => add(height);
  /** Starts a new printed page when the next block would not fit, so a heading is never stranded from its rows. */
  const keepTogether = (need: number) => {
    if (used + need > PAGE_POINTS && r > 0) { ws.getRow(r).addPageBreak(); used = 0; }
  };
  const underline = (row: Row, argb = LINE, from = 1) => {
    for (let c = from; c <= COLS; c++) row.getCell(c).border = { ...row.getCell(c).border, bottom: edge(argb) };
  };

  // Brand header: charcoal band with the BEAVLE and EstimOS wordmarks, then the terracotta stripe.
  const HEAD_POINTS = 48;
  add(HEAD_POINTS, INK);
  ws.mergeCells(r, 1, r, COLS);
  const EMU = 9525; // per pixel
  const colPx = COL_WIDTHS.map((w) => Math.trunc(w * 7 + 5));
  const bandPx = colPx.reduce((sum, w) => sum + w, 0);
  /** The column, and the offset inside it, that sits `x` pixels from the band's left edge. */
  const at = (x: number, y: number) => {
    let col = 0;
    while (col < COLS - 1 && x >= colPx[col]) { x -= colPx[col]; col += 1; }
    // Native anchors are exact; ExcelJS's fractional col/row drifts with custom column widths.
    return { nativeCol: col, nativeColOff: x * EMU, nativeRow: r - 1, nativeRowOff: y * EMU } as ExcelJS.Anchor;
  };
  /** Places a wordmark `height` pixels tall, vertically centred, with its left edge `x` pixels into the band. */
  const place = (mark: typeof BEAVLE_WORDMARK, height: number, x: (width: number) => number) => {
    const width = Math.round((height * mark.width) / mark.height);
    const left = x(width), top = Math.round((HEAD_POINTS * (4 / 3) - height) / 2);
    const id = wb.addImage({ base64: mark.base64, extension: "png" });
    // A two-cell anchor (tl + br). ExcelJS's tl + ext form writes an attribute on its one-cell anchor that the file format does not allow.
    ws.addImage(id, { tl: at(left, top), br: at(left + width, top + height), editAs: "oneCell" });
  };
  place(BEAVLE_WORDMARK, 22, () => 18);
  place(ESTIMOS_WORDMARK, 26, (width) => bandPx - 18 - width);
  add(6, TERRA);
  spacer(26);

  // Title block.
  merged(add(20), "BUILDING ESTIMATES", font(10.5, TERRA, true), { indent: 1 });
  merged(add(wrappedHeight(s.templateName, 26, 14)), s.templateName, font(26, INK, true, HEAD), { indent: 1, wrapText: true });
  merged(add(24), `${s.state}  ·  ${s.tier} tier`, font(12, MUTED), { indent: 1 });
  spacer(16);

  // Summary card: teal block with the headline figure, terracotta edge beneath.
  add(10, TEAL);
  merged(add(24, TEAL), "Estimated Cost to Build", font(13, MINT), { vertical: "bottom", indent: 2 });
  const card = add(60, TEAL);
  const total = merged(card, "", font(32, WHITE, true, HEAD), { indent: 2 });
  total.value = Math.round(s.grandTotal);
  total.numFmt = NAIRA;
  add(10, TEAL);
  add(6, TERRA);
  spacer(18);

  // Preliminary-estimate note: ivory card with a terracotta edge.
  const note = s.geometrySource === "survey"
    ? "Quantities are measured from the plan drawn in iDRAW (footprint, walls, openings, fixtures) with standard ratios for foundations, roof and finishes. Verify against site conditions before procurement or client commitment."
    : "Quantities are geometry-derived from typical dimensions for this building type, not a specific surveyed drawing. Verify before procurement or client commitment.";
  const noteHead = add(26, CREAM);
  merged(noteHead, "PRELIMINARY ESTIMATE", font(10, TERRA, true), { vertical: "bottom", indent: 2 });
  accent(noteHead);
  const noteBody = add(wrappedHeight(note, 10.5, 12), CREAM);
  merged(noteBody, note, font(10.5, MUTED), { vertical: "top", wrapText: true, indent: 2 });
  accent(noteBody);
  spacer(26);

  // Stages: teal bar, column labels, striped lines, tinted subtotal.
  s.stageGroups.forEach((g, i) => {
    const lines = g.lines.filter((l) => l.cost > 0);
    if (!lines.length) return;
    keepTogether(30 + 22 + 26 * Math.min(lines.length, 2));
    const bar = add(30, TEAL);
    merged(bar, `${i + 1}. ${g.name}`, font(13, WHITE, true), { indent: 2 });
    accent(bar);

    const labels = add(22);
    ["Item", "Unit", "Qty", "Stage %", "Cost"].forEach((label, c) => {
      const cell = labels.getCell(c + 1);
      cell.value = label;
      cell.font = font(9.5, MUTED, true);
      cell.alignment = { vertical: "middle", horizontal: c >= 2 ? "right" : "left", indent: c === 0 ? 2 : 1 };
    });
    underline(labels, TEAL);

    lines.forEach((l, li) => {
      const row = add(26, li % 2 === 1 ? CREAM : undefined);
      const item = row.getCell(1);
      item.value = l.name;
      item.font = font(11, INK, true);
      item.alignment = { vertical: "middle", horizontal: "left", indent: 2, wrapText: true };
      const unit = row.getCell(2);
      unit.value = l.unit;
      unit.font = font(10.5, MUTED);
      unit.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      const qty = row.getCell(3);
      qty.value = asNumber(l.qty);
      qty.numFmt = "#,##0.##";
      qty.font = font(10.5, INK);
      qty.alignment = { vertical: "middle", horizontal: "right", indent: 1 };
      const frac = row.getCell(4);
      frac.value = l.fracLabel;
      frac.font = font(10.5, MUTED);
      frac.alignment = { vertical: "middle", horizontal: "right", indent: 1 };
      const cost = row.getCell(5);
      cost.value = Math.round(l.cost);
      cost.numFmt = NAIRA;
      cost.font = font(11, INK, true);
      cost.alignment = { vertical: "middle", horizontal: "right", indent: 2 };
      underline(row);
    });

    const sub = add(30, TINT);
    merged(sub, "Stage Subtotal", font(11, TEAL, true), { indent: 2 }, 1, 4);
    const subCost = sub.getCell(5);
    subCost.value = Math.round(g.subtotal);
    subCost.numFmt = NAIRA;
    subCost.font = font(11.5, TEAL, true);
    subCost.alignment = { vertical: "middle", horizontal: "right", indent: 2 };
    underline(sub);
    spacer(26);
  });

  // Build cost summary: heading with a terracotta rule, allowances, then the terracotta total.
  const heading = (title: string, need = 160) => {
    keepTogether(need);
    merged(add(30), title, font(16, INK, true, HEAD), { vertical: "bottom", indent: 1 });
    const rule = add(5);
    rule.getCell(1).fill = solid(TERRA);
    spacer(10);
  };
  const money = (label: string, value: number) => {
    const row = add(28);
    merged(row, label, font(10.5, INK), { indent: 2 }, 1, 4);
    const cell = row.getCell(5);
    cell.value = Math.round(value);
    cell.numFmt = NAIRA;
    cell.font = font(10.5, INK);
    cell.alignment = { vertical: "middle", horizontal: "right", indent: 2 };
    underline(row);
  };
  heading("Build Cost Summary");
  if (s.wastageTotal > 0) money("Included: Wastage Allowance (cutting/spillage loss on site)", s.wastageTotal);
  if (s.bufferTotal > 0 && s.procurementBufferPct > 0) money(`Included: Procurement Buffer (${s.procurementBufferPct}% - covers short deliveries)`, s.bufferTotal);
  if (s.logisticsTotal > 0) money("Included: Logistics & Haulage", s.logisticsTotal);
  const grand = add(44, TERRA);
  merged(grand, "TOTAL COST TO BUILD (materials + labour)", font(12, WHITE, true), { indent: 2 }, 1, 4);
  const grandCell = grand.getCell(5);
  grandCell.value = Math.round(s.grandTotal);
  grandCell.numFmt = NAIRA;
  grandCell.font = font(15, WHITE, true, HEAD);
  grandCell.alignment = { vertical: "middle", horizontal: "right", indent: 2 };
  spacer(30);

  // Material verification checklist.
  const notes = Object.entries(s.verificationNotes ?? {});
  if (notes.length) {
    heading("Material Verification Checklist");
    const intro = "Dimensional/strength shortfall: ordering more does not fix this. Verify on delivery:";
    merged(add(24), intro, font(10.5, MUTED), { indent: 1 });
    spacer(8);
    for (const [category, detail] of notes) {
      const cat = add(24);
      merged(cat, category, font(11.5, INK, true), { vertical: "bottom", indent: 2 });
      accent(cat);
      const body = add(wrappedHeight(detail, 10.5, 10));
      merged(body, detail, font(10.5, MUTED), { vertical: "top", wrapText: true, indent: 2 });
      accent(body);
      spacer(8);
    }
    spacer(14);
  }

  // Bottom line.
  const rule = add(3);
  for (let c = 1; c <= COLS; c++) rule.getCell(c).fill = solid(TERRA);
  spacer(12);
  merged(add(22), "BOTTOM LINE", font(11, TERRA, true), { indent: 1 });
  const bottom = `Estimated cost to build of NGN ${Math.round(s.grandTotal).toLocaleString("en-NG")}, covering materials and labour. Verify quantities against a real takeoff before client use.`;
  merged(add(wrappedHeight(bottom, 11.5, 8)), bottom, font(11.5, INK), { vertical: "top", wrapText: true, indent: 1 });

  return wb.xlsx.writeBuffer();
}

export function downloadXlsx(bytes: ArrayBuffer, fileName: string): void {
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a); // must be attached for Firefox/Safari
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
