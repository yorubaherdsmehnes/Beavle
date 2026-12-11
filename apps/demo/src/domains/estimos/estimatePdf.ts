import type { EstimateData } from "@/domains/estimos/estimateData";

export type PdfFact = [string, string];

const CHARCOAL: [number, number, number] = [48, 52, 56];
const MUTED: [number, number, number] = [98, 103, 108];
const TEAL: [number, number, number] = [30, 106, 102];
const TERRACOTTA: [number, number, number] = [176, 83, 58];
const LINE: [number, number, number] = [230, 222, 208];
const IVORY: [number, number, number] = [250, 246, 236];

const money = (cur: string, n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`;
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "-");

/** Builds the one-page EstimOS Lite summary. jsPDF is imported on demand so it stays out of the first page load. */
export async function buildEstimatePdf(data: EstimateData, facts: PdfFact[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210, M = 20, R = W - M;
  let y = 0;

  // Header band
  doc.setFillColor(...CHARCOAL);
  doc.rect(0, 0, W, 34, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...IVORY);
  doc.text("Estim", M, 22);
  const w1 = doc.getTextWidth("Estim");
  doc.setTextColor(226, 149, 125);
  doc.text("OS", M + w1, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...IVORY);
  doc.text("Cost estimate summary", R, 22, { align: "right" });

  // Title
  y = 50;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...CHARCOAL);
  doc.text(data.house.charAt(0).toUpperCase() + data.house.slice(1), M, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  doc.text(`${data.location}  |  ${data.finish} finish  |  ${data.size}`, M, y);

  // Total box
  y += 10;
  doc.setFillColor(...TEAL);
  doc.roundedRect(M, y, R - M, 34, 3, 3, "F");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("Estimated cost to build", M + 8, y + 11);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text(money(data.currency, data.total), M + 8, y + 25);
  y += 34 + 14;

  // Table helper
  const sectionTitle = (t: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...CHARCOAL);
    doc.text(t, M, y);
    doc.setDrawColor(...TERRACOTTA);
    doc.setLineWidth(0.6);
    doc.line(M, y + 2, M + 12, y + 2);
    y += 10;
  };
  const row = (label: string, value: string, extra = "", bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(11);
    doc.setTextColor(...(bold ? CHARCOAL : MUTED));
    doc.text(label, M, y);
    doc.setTextColor(...CHARCOAL);
    doc.setFont("helvetica", "bold");
    doc.text(value, extra ? R - 22 : R, y, { align: "right" });
    if (extra) {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(extra, R, y, { align: "right" });
    }
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(M, y + 3.2, R, y + 3.2);
    y += 9;
  };

  sectionTitle("Cost breakdown");
  row("Materials", money(data.currency, data.materials), pct(data.materials, data.total));
  row("Labour", money(data.currency, data.labour), pct(data.labour, data.total));
  row("Total", money(data.currency, data.total), "100%", true);

  y += 8;
  sectionTitle("Building details");
  row("State", data.location);
  row("Finish tier", data.finish);
  row("Size", data.size);
  facts.forEach(([k, v]) => row(k, v));

  // Notes
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  const note = `Rates as of ${data.ratesDate}. This is an early estimate from the EstimOS Lite demo, not a quotation. It excludes land, approvals and professional fees.`;
  doc.text(doc.splitTextToSize(note, R - M), M, y);

  // Footer
  doc.setDrawColor(...LINE);
  doc.line(M, 280, R, 280);
  doc.setFontSize(9);
  doc.text("EstimOS Lite  |  estimos.beavle.com", M, 286);
  doc.text(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), R, 286, { align: "right" });

  return doc;
}
