import type { PlanGeometry, RenderedViews } from "@/types/plan";
import { planBounds, resolveOpenings, totalArea } from "./geometry";
import { plotArea, plotDims, unitOf } from "./units";
import { drawElevations, drawIsometric, drawRenderedElevations, drawRenderedIsometric } from "./views";
import { drawDetailPlan } from "./detailPlan";

export interface PdfOptions {
  svg?: SVGSVGElement | null;
  views?: RenderedViews | null;
  author?: string;
  onPages?: (n: number) => void;
}

const W = 420, H = 297, M = 15, TB = 38;
const AREA = { x: M, y: M, w: W - 2 * M, h: H - 2 * M - TB };

const plotText = (g: PlanGeometry) => (g.plot ? `Plot ${plotDims(g.plot.w, g.plot.d, 1, unitOf(g))}, ${plotArea(g.plot.w, g.plot.d, 0, unitOf(g))}` : "");

export const CAVEAT = "GUIDE ONLY – NOT FOR CONSTRUCTION. Must be verified by qualified professionals and approved by the relevant authorities before any works begin. Do not scale. Verify all dimensions on site.";

function titleBlock(doc: import("jspdf").jsPDF, g: PlanGeometry, title: string, sheet: string, extra = "") {
  doc.setDrawColor(40); doc.setLineWidth(0.3); doc.rect(M, H - M - TB + 6, W - 2 * M, TB - 6);
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(200, 0, 0);
  const caveatLines: string[] = doc.splitTextToSize(CAVEAT, W - 2 * M - 8);
  caveatLines.forEach((ln, i) => doc.text(ln, M + 4, H - M - TB + 11.5 + i * 4));
  doc.setFont("helvetica", "normal");
  doc.setDrawColor(200); doc.line(M + 2, H - M - 20, W - M - 2, H - M - 20); doc.setDrawColor(40);
  doc.setTextColor(20); doc.setFontSize(11); doc.text(sheet, M + 4, H - M - 15);
  doc.setFontSize(11); doc.text("NOT TO SCALE", W - M - 4, H - M - 15, { align: "right" });
  doc.setFontSize(14); doc.text(title, M + 4, H - M - 4);
  doc.setFontSize(9); doc.setTextColor(90);
  const porchTxt = g.porch ? `Porch ${g.porch.areaM2.toFixed(1)} m²` : "";
  const bits = [plotText(g), `GIA ${totalArea(g).toFixed(1)} m²`, porchTxt, new Date().toLocaleDateString(), extra].filter(Boolean);
  doc.text(bits.join("  |  "), W - M - 4, H - M - 4, { align: "right" });
}

export async function planToPdf(g: PlanGeometry, title: string, opts: PdfOptions = {}): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });
  const bb = planBounds(g);
  const x0 = bb.x0, y0 = bb.y0, pw = bb.x1 - bb.x0, ph = bb.y1 - bb.y0;
  const k = Math.min(AREA.w / pw, AREA.h / ph) * 0.92;
  const ox = (W - pw * k) / 2 - x0 * k, oy = M + (H - 2 * M - TB - ph * k) / 2 - y0 * k;
  const X = (v: number) => ox + v * k, Y = (v: number) => oy + v * k;

  let drewLive = false;
  if (opts.svg) {
    const host = document.createElement("div");
    try {
      const { svg2pdf } = await import("svg2pdf.js");
      const vb = opts.svg.viewBox.baseVal;
      const clone = document.importNode(opts.svg, true) as SVGSVGElement;
      host.style.cssText = "position:fixed;left:-99999px;top:0;visibility:hidden";
      host.appendChild(clone); document.body.appendChild(host);
      const availW = W - 2 * M, availH = H - 2 * M - TB;
      const s = Math.min(availW / (vb.width || 1), availH / (vb.height || 1));
      await svg2pdf(clone, doc, { x: M + (availW - vb.width * s) / 2, y: M + (availH - vb.height * s) / 2, width: vb.width * s, height: vb.height * s });
      drewLive = true;
    } catch { /* fall back to the built-in drawing */ } finally { host.remove(); }
  }
  if (!drewLive) {
    if (g.porch) {
      const p = g.porch;
      doc.setDrawColor(138, 122, 90); doc.setLineWidth(0.4); doc.setFillColor(239, 232, 220);
      doc.setLineDashPattern([2, 1], 0);
      const pts = p.pts.map(([x, y]) => [X(x), Y(y)] as [number, number]);
      const rel = pts.slice(1).map(([x, y], i) => [x - pts[i][0], y - pts[i][1]]);
      doc.lines(rel, pts[0][0], pts[0][1], [1, 1], "FD", true);
      doc.setLineDashPattern([], 0);
      doc.setFillColor(90, 90, 90); for (const [x, y] of p.cols) doc.circle(X(x), Y(y), 0.9, "F");
      const cx = p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length, cy = p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length;
      doc.setFontSize(8); doc.setTextColor(90);
      doc.text(`Porch ${p.areaM2.toFixed(1)} m²`, X(cx), Y(cy), { align: "center" });
    }
    doc.setDrawColor(40); doc.setLineWidth(0.5);
    for (const r of g.rooms) {
      doc.setFillColor(246, 244, 238); doc.rect(X(r.x), Y(r.y), r.w * k, r.h * k, "FD");
      doc.setFontSize(9); doc.setTextColor(30);
      doc.text(r.name, X(r.x + r.w / 2), Y(r.y + r.h / 2), { align: "center" });
      doc.setFontSize(7); doc.setTextColor(110);
      doc.text(`${(r.w * r.h).toFixed(1)} m²`, X(r.x + r.w / 2), Y(r.y + r.h / 2) + 4, { align: "center" });
    }
    doc.setLineWidth(1.4);
    doc.setDrawColor(194, 120, 40);
    resolveOpenings(g, g.doors).forEach(([a, b, c, d]) => doc.line(X(a), Y(b), X(c), Y(d)));
    doc.setDrawColor(60, 130, 190);
    resolveOpenings(g, g.wins).forEach(([a, b, c, d]) => doc.line(X(a), Y(b), X(c), Y(d)));
  }

  titleBlock(doc, g, title, "SHEET 1 · FLOOR PLAN", "orange: doors, blue: windows");

  doc.addPage();
  if (opts.views) drawRenderedElevations(doc, g, AREA, opts.views); else drawElevations(doc, g, AREA);
  titleBlock(doc, g, title, "SHEET 2 · ELEVATIONS", opts.views ? "rendered from the 3D model" : "roof shown as a flat eaves slab");

  doc.addPage();
  if (opts.views) drawRenderedIsometric(doc, g, AREA, opts.views); else drawIsometric(doc, g, AREA);
  titleBlock(doc, g, title, "SHEET 3 · ISOMETRIC VIEW", opts.views ? "rendered from the 3D model" : "roof shown as a flat eaves slab");

  doc.addPage();
  await drawDetailPlan(doc, g, AREA);
  titleBlock(doc, g, title, "SHEET 4 · GROUND FLOOR PLAN", "walls, grid, columns, dimensions in mm");

  doc.setProperties({
    title,
    author: opts.author ?? "iDRAW Lite",
    creator: "iDRAW Lite",
    subject: "Floor plan, elevations, and isometric view (not to scale)",
  });
  opts.onPages?.(doc.getNumberOfPages());
  return new Blob([doc.output("arraybuffer")], { type: "application/pdf" });
}
