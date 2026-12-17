// EstimOS estimate PDF: charcoal brand header, teal summary card and tables, footer on every page.
import {
  PDFDocument, PDFOperator, PDFOperatorNames, StandardFonts, appendBezierCurve, closePath, lineTo, moveTo,
  popGraphicsState, pushGraphicsState, rgb, setFillingColor, type PDFFont, type PDFPage,
} from "pdf-lib";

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

const W = 595.28, H = 841.89, M = 48, CW = W - M * 2, BOTTOM = 62;
const hex = (h: string) => rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4), 16) / 255);
const INK = hex("303438"), MUTED = hex("62676c"), LINE = hex("e6ded0"), TERRA = hex("b0533a"), TEAL = hex("1e6a66"), CREAM = hex("faf6ec"), TINT = hex("e6efea"), WHITE = rgb(1, 1, 1);

const safe = (t: string) =>
  t.replace(/₦/g, "NGN ").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2013/g, "-").replace(/\u2014/g, "--").replace(/\u2026/g, "...").replace(/[^\x00-\xFF]/g, "");
const formatNaira = (n: number) => "NGN " + Math.round(n).toLocaleString("en-NG");

interface Logo { paths: { d: string; m: number[] }[]; width: number; height: number }
async function loadLogo(url: string): Promise<Logo | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const svg = await res.text();
    const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    // The wordmark's TM mark sits in a <g> with a matrix, and each of its letters is shifted with translate().
    const group = /<g\b[^>]*transform="matrix\(([^)]+)\)"/.exec(svg);
    const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map(([tag]) => {
      const d = /\sd="([^"]+)"/.exec(tag)?.[1] ?? "";
      const shift = /translate\(([-\d.]+)/.exec(tag);
      const [a, b, c, e, f, g] = shift && group ? group[1].split(/[\s,]+/).map(Number) : [1, 0, 0, 1, 0, 0];
      const tx = Number(shift?.[1] ?? 0);
      return { d, m: [a, b, c, e, f + a * tx, g + b * tx] };
    });
    return box && paths.length ? { paths, width: Number(box[1]), height: Number(box[2]) } : null;
  } catch {
    return null; // a missing logo must not break the export
  }
}

export async function generateBoQReportPdf(snapshot: BoQReportSnapshot): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [beavle, estimos] = await Promise.all([loadLogo("/beavle-logo.svg"), loadLogo("/wordmarks/estimos.svg")]);
  let page!: PDFPage;
  let y = 0;

  const text = (t: string, x: number, atY: number, size = 9.5, font: PDFFont = regular, color = INK) =>
    page.drawText(safe(t), { x, y: atY, size, font, color });
  const right = (t: string, x: number, atY: number, size = 9.5, font: PDFFont = regular, color = INK) =>
    text(t, x - font.widthOfTextAtSize(safe(t), size), atY, size, font, color);
  const rect = (x: number, atY: number, width: number, height: number, color = CREAM) => page.drawRectangle({ x, y: atY, width, height, color });
  const rule = (atY: number, color = LINE) => page.drawLine({ start: { x: M, y: atY }, end: { x: M + CW, y: atY }, thickness: 0.6, color });
  const logo = (l: Logo, x: number, top: number, height: number) => {
    const scale = height / l.height;
    // Filled with the even-odd rule, as the SVGs are drawn: page.drawSvgPath fills non-zero, which closes the letter cut-outs.
    const ops = [pushGraphicsState(), setFillingColor(WHITE)];
    for (const { d, m } of l.paths) {
      const at = (u: number, v: number): [number, number] => [x + (m[0] * u + m[2] * v + m[4]) * scale, top - (m[1] * u + m[3] * v + m[5]) * scale];
      let cu = 0, cv = 0; // current point, needed by H and V
      for (const [, cmd, args] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
        const n = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number);
        const size = cmd === "C" ? 6 : cmd === "H" || cmd === "V" ? 1 : 2;
        if (cmd === "Z") ops.push(closePath());
        for (let i = 0; i + size <= n.length; i += size) {
          if (cmd === "C") ops.push(appendBezierCurve(...at(n[i], n[i + 1]), ...at(n[i + 2], n[i + 3]), ...at(n[i + 4], n[i + 5])));
          cu = cmd === "V" ? cu : n[i + size - (cmd === "H" ? 1 : 2)];
          cv = cmd === "H" ? cv : n[i + size - 1];
          if (cmd !== "C") ops.push((cmd === "M" && i === 0 ? moveTo : lineTo)(...at(cu, cv)));
        }
      }
    }
    page.pushOperators(...ops, PDFOperator.of(PDFOperatorNames.FillEvenOdd), popGraphicsState());
  };

  const newPage = () => {
    page = doc.addPage([W, H]);
    rect(0, H - 96, W, 96, INK);
    rect(0, H - 102, W, 6, TERRA);
    if (beavle) logo(beavle, M, H - 39, 19);
    else text("BEAVLE", M, H - 55, 20, bold, WHITE);
    if (estimos) logo(estimos, M + CW - (21 * estimos.width) / estimos.height, H - 37, 21);
    else right("EstimOS", M + CW, H - 55, 20, bold, WHITE);
    y = H - 148;
  };
  const ensure = (need: number) => {
    if (y - need < BOTTOM) newPage();
  };
  const wrap = (t: string, font: PDFFont, size: number, max: number) => {
    const lines: string[] = [];
    let line = "";
    for (const word of safe(t).split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return line ? [...lines, line] : lines;
  };
  const paragraph = (t: string, x: number, size: number, color = MUTED) =>
    wrap(t, regular, size, M + CW - x).forEach((l) => {
      ensure(17);
      text(l, x, y, size, regular, color);
      y -= 16.5;
    });
  const heading = (title: string, need: number) => {
    ensure(need);
    text(title, M, y - 8, 18, bold);
    rect(M, y - 21, 44, 4, TERRA);
    y -= 46;
  };
  const bar = (title: string) => {
    rect(M, y - 34, CW, 34, TEAL);
    rect(M, y - 34, 6, 34, TERRA);
    text(title, M + 20, y - 22, 13, bold, WHITE);
    y -= 34;
  };
  const row = (label: string, value: string, kind: "plain" | "subtotal" | "total" = "plain") => {
    const h = kind === "total" ? 52 : 34;
    ensure(h);
    if (kind !== "plain") rect(M, y - h, CW, h, kind === "total" ? TERRA : TINT);
    const font = kind === "plain" ? regular : bold;
    const size = kind === "total" ? 12 : 10.5;
    const color = kind === "total" ? WHITE : kind === "subtotal" ? TEAL : INK;
    const base = y - h / 2 - size * 0.35;
    text(label, M + 16, base, size, font, color);
    right(value, M + CW - 16, base, kind === "total" ? 16 : size, font, color);
    y -= h;
    if (kind !== "total") rule(y);
  };

  newPage();
  text("BUILDING ESTIMATES", M, y, 10.5, bold, TERRA);
  rect(M, y - 12, 36, 3, TERRA);
  y -= 46;
  wrap(snapshot.templateName, bold, 32, CW).forEach((l) => {
    text(l, M, y, 32, bold);
    y -= 38;
  });
  text(`${snapshot.state}  ·  ${snapshot.tier} tier`, M, y + 8, 12.5, regular, MUTED);
  y -= 30;

  rect(M, y - 130, CW, 130, TEAL);
  rect(M, y - 137, CW, 7, TERRA);
  text("Estimated Cost to Build", M + 28, y - 42, 13.5, regular, hex("cfe3df"));
  text(formatNaira(snapshot.grandTotal), M + 28, y - 98, 44, bold, WHITE);
  y -= 176;

  const note = snapshot.geometrySource === "survey"
    ? "Quantities are measured from the plan drawn in iDRAW (footprint, walls, openings, fixtures) with standard BEGiN ratios for foundations, roof and finishes. Verify against site conditions before procurement or client commitment."
    : "Quantities are geometry-derived from typical dimensions for this building type, not a specific surveyed drawing. Verify before procurement or client commitment.";
  const noteH = 52 + wrap(note, regular, 10.5, CW - 44).length * 17;
  rect(M, y - noteH, CW, noteH);
  rect(M, y - noteH, 5, noteH, TERRA);
  text("PRELIMINARY ESTIMATE", M + 22, y - 25, 10, bold, TERRA);
  y -= 48;
  wrap(note, regular, 10.5, CW - 44).forEach((l) => {
    text(l, M + 22, y, 10.5, regular, MUTED);
    y -= 17;
  });
  y -= 42;

  snapshot.stageGroups.forEach((g, i) => {
    const lines = g.lines.filter((l) => l.cost > 0);
    if (!lines.length) return;
    const title = `${i + 1}. ${g.name}`;
    ensure(130);
    bar(title);
    lines.forEach((l, li) => {
      const detail = [l.qty && l.unit ? `${l.qty} ${l.unit}` : l.qty || l.unit, l.fracLabel ? `${g.name} is ${l.fracLabel} of ${l.name}` : ""].filter(Boolean).join("  -  ");
      const h = detail ? 50 : 34;
      if (y - h < BOTTOM) {
        newPage();
        bar(title);
      }
      if (li % 2 === 1) rect(M, y - h, CW, h, CREAM);
      text(l.name, M + 16, y - 21, 11.5, bold);
      right(formatNaira(l.cost), M + CW - 16, y - 21, 11.5, bold);
      if (detail) text(detail, M + 16, y - 38, 9.5, regular, MUTED);
      y -= h;
      rule(y);
    });
    row("Stage Subtotal", formatNaira(g.subtotal), "subtotal");
    y -= 40;
  });

  heading("Build Cost Summary", 200);
  if (snapshot.wastageTotal > 0) row("Included: Wastage Allowance (cutting/spillage loss on site)", formatNaira(snapshot.wastageTotal));
  if (snapshot.bufferTotal > 0 && snapshot.procurementBufferPct > 0)
    row(`Included: Procurement Buffer (${snapshot.procurementBufferPct}% - covers short deliveries)`, formatNaira(snapshot.bufferTotal));
  if (snapshot.logisticsTotal > 0) row("Included: Logistics & Haulage", formatNaira(snapshot.logisticsTotal));
  row("TOTAL COST TO BUILD (materials + labour)", formatNaira(snapshot.grandTotal), "total");
  y -= 48;

  const notes = Object.entries(snapshot.verificationNotes);
  if (notes.length) {
    heading("Material Verification Checklist", 140);
    paragraph("Dimensional/strength shortfall -- ordering more does not fix this. Verify on delivery:", M, 10.5);
    y -= 16;
    notes.forEach(([category, detail]) => {
      ensure(60);
      rect(M, y, 6, 6, TERRA);
      text(category, M + 18, y, 11.5, bold);
      y -= 19;
      paragraph(detail, M + 18, 10.5);
      y -= 16;
    });
  }

  ensure(100);
  y -= 14;
  rule(y, TERRA);
  y -= 28;
  text("BOTTOM LINE", M, y, 11.5, bold, TERRA);
  y -= 24;
  paragraph(`Estimated cost to build of ${formatNaira(snapshot.grandTotal)}, covering materials and labour. Verify quantities against a real takeoff before client use.`, M, 11.5, INK);

  const date = new Date(snapshot.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    page = p;
    rule(44);
    rect(M, 43, 28, 2, TERRA);
    text("EstimOS  |  estimos.beavle.com", M, 28, 8, regular, MUTED);
    text(`Page ${i + 1} of ${pages.length}`, W / 2 - 22, 28, 8, regular, MUTED);
    right(date, M + CW, 28, 8, regular, MUTED);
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