// "Download CSV": the same stage-by-stage report the PDF prints, as a spreadsheet. Built only from the API's snapshot,
// so it carries quantities, stage shares and costs, never unit rates.
import type { BoqSnapshot } from "./boqTypes";

/** Escapes one CSV cell. Cells that a spreadsheet would run as a formula (= + - @ tab CR) are neutralised first. */
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function snapshotToCsv(s: BoqSnapshot, appName = "EstimOS"): string {
  const lines: string[] = [];
  const row = (...cells: unknown[]) => lines.push(cells.map(csvCell).join(","));
  const survey = s.geometrySource === "survey";

  row(`${appName} - ${s.templateName} - ${s.state} - ${s.tier}`);
  row(
    survey
      ? "PRELIMINARY ESTIMATE: quantities are measured from the drawing (footprint, walls, openings, fixtures) with standard ratios for foundations, roof and finishes. Verify against site conditions before procurement or client commitment."
      : "PRELIMINARY ESTIMATE: quantities are geometry-derived from typical dimensions for this building type, not a specific surveyed drawing. Verify before procurement or client commitment.",
  );
  row("Generated", new Date(s.generatedAt).toISOString());
  lines.push("");

  s.stageGroups.forEach((g, i) => {
    row(`${i + 1}. ${g.name}`);
    row("Item", "Unit", "Qty", "Stage %", "Cost (NGN)");
    for (const l of g.lines) row(l.name, l.unit, l.qty, l.fracLabel, Math.round(l.cost));
    row("Stage subtotal", "", "", "", Math.round(g.subtotal));
    lines.push("");
  });

  row("of which: Wastage allowance", "", "", "", Math.round(s.wastageTotal));
  row(`of which: Procurement buffer (${s.procurementBufferPct}%, cement/sand/granite/laterite/hardcore)`, "", "", "", Math.round(s.bufferTotal));
  row("of which: Logistics & haulage", "", "", "", Math.round(s.logisticsTotal));
  row("TOTAL COST TO BUILD (materials + labour)", "", "", "", Math.round(s.grandTotal));

  const notes = Object.entries(s.verificationNotes ?? {});
  if (notes.length) {
    lines.push("");
    row("Material verification checklist (dimensional/strength shortfall: ordering more does not fix this)");
    for (const [category, note] of notes) row(category, note);
  }
  return lines.join("\n");
}

export function downloadCsv(csv: string, fileName: string): void {
  // The BOM makes Excel read UTF-8 correctly; the anchor must be attached for Firefox/Safari.
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
