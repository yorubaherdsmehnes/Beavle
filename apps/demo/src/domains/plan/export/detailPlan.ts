import type { jsPDF } from "jspdf";
import type { PlanGeometry } from "@/types/plan";
import { buildDetail, detailToSvg } from "./detail";
import type { Area } from "./views";

/*
 * Sheet 4: the working drawing (ground floor plan).
 *
 * This file draws nothing itself. It runs the SAME engine as EazyBuild's "Detail drawings" (detail.ts, ported
 * unchanged from the app): buildDetail() makes the wall, grid, column, door, window, dimension, section-mark and
 * legend primitives from the plan geometry, and detailToSvg() writes them out. The preview, the PDF sheet and the
 * app therefore give the same drawing. Do not re-implement any drawing logic here: change detail.ts instead, and
 * copy it across from the app.
 */
export interface DetailMarkup { svg: string; width: number; height: number }

/** The working drawing as an SVG string in print colours (white sheet), or null when there are no rooms. */
export function buildDetailSvg(g: PlanGeometry): DetailMarkup | null {
  if (!g.rooms.length) return null;
  const m = buildDetail(g);
  const vw = m.view.x1 - m.view.x0, vh = m.view.y1 - m.view.y0;
  // detailToSvg sizes its output at 50 px per metre; the preview only needs the proportions.
  return { svg: detailToSvg(m, "print"), width: vw * 50, height: vh * 50 };
}

/** Places the working drawing on the current PDF page as vectors, fitted to `box`. */
export async function drawDetailPlan(doc: jsPDF, g: PlanGeometry, box: Area) {
  const m = buildDetailSvg(g);
  if (!m) return;
  const host = document.createElement("div");
  try {
    const { svg2pdf } = await import("svg2pdf.js");
    const el = document.importNode(new DOMParser().parseFromString(m.svg, "image/svg+xml").documentElement, true) as unknown as SVGSVGElement;
    host.style.cssText = "position:fixed;left:-99999px;top:0;visibility:hidden";
    host.appendChild(el);
    document.body.appendChild(host);
    const k = Math.min(box.w / m.width, box.h / m.height);
    await svg2pdf(el, doc, { x: box.x + (box.w - m.width * k) / 2, y: box.y + (box.h - m.height * k) / 2, width: m.width * k, height: m.height * k });
  } catch {
    doc.setFontSize(12);
    doc.text("The working drawing could not be drawn on this device.", box.x + box.w / 2, box.y + box.h / 2, { align: "center" });
  } finally {
    host.remove();
  }
}
