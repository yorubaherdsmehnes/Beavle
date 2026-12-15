"use client";

// LOC8d Lite budget summary PDF.
//
// Same look as the EstimOS Lite export: charcoal banner (Beavle left, product wordmark right), a terracotta eyebrow,
// a big title, a teal hero card, plain tables and ivory detail tiles. Page 1 is the summary; pages 2 and 3 are
// "info" pages that are blurred beyond reading, to show what the full LOC8d adds.
// jsPDF is imported on demand so it stays out of the first page load.

import type { jsPDF } from "jspdf";
import type { Result } from "./engine";
import {
  BAND_H, CHARCOAL, FOOT_Y, IVORY, LINE, M, MUTED, PX_PER_MM, R, ROSE, SOFT, TEAL, TEAL_LIGHT, TERRACOTTA, W, WHITE,
  blur, drawSvg, rgbCss, rng, type RGB,
} from "@/domains/estimos/estimatePdf";

const PAGES = 3; // the summary, then two blurred pages

export interface Loc8dSummaryArgs {
  result: Result;
  currency: "NGN" | "USD";
  ngnPerUsd: number;
  fileName?: string;
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// jsPDF's built-in fonts only cover WinAnsi, so swap or drop anything outside it.
const safe = (s: string) =>
  s.replace(/₦/g, "NGN ").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/m²/g, "sqm").replace(/[^\x00-\xFF]/g, "").trim();

/** The banner, identical on every page: Beavle on the left, LOC8d with its LITE tag on the right. */
async function drawBanner(doc: jsPDF) {
  doc.setFillColor(...CHARCOAL);
  doc.rect(0, 0, W, BAND_H, "F");
  doc.setFillColor(...TERRACOTTA);
  doc.rect(0, BAND_H, W, 1, "F");

  const logoH = 5;
  const y = (BAND_H - logoH) / 2;
  const bw = logoH * (384 / 57);
  if (!(await drawSvg(doc, "/beavle-logo.svg", IVORY, M, y, bw, logoH))) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...IVORY);
    doc.text("BEAVLE", M, y + logoH, { charSpace: 0.8 });
  }

  const ew = logoH * (2825 / 434);
  const tagW = 11.5, tagH = 4.6, gap = 3;
  const ex = R - tagW - gap - ew;
  if (!(await drawSvg(doc, "/wordmarks/loc8d.svg", IVORY, ex, y, ew, logoH))) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...IVORY);
    doc.text("LOC8d", R - tagW - gap, y + logoH, { align: "right" });
  }
  doc.setDrawColor(...ROSE);
  doc.setLineWidth(0.35);
  doc.roundedRect(R - tagW, BAND_H / 2 - tagH / 2, tagW, tagH, 1.2, 1.2, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...ROSE);
  doc.text("LITE", R - tagW / 2, BAND_H / 2 + 0.9, { align: "center", charSpace: 0.7 });
}

function drawFooter(doc: jsPDF, page: number) {
  doc.setPage(page);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(M, FOOT_Y, R, FOOT_Y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text("LOC8d Lite  |  loc8d.beavle.com", M, FOOT_Y + 6);
  doc.text(`Page ${page} of ${PAGES}`, W / 2, FOOT_Y + 6, { align: "center" });
  doc.text(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), R, FOOT_Y + 6, { align: "right" });
}

/** A doughnut drawn on a transparent canvas (about 600 dpi) and placed on the page. Arcs start at 12 o'clock. */
function drawDoughnut(doc: jsPDF, cx: number, cy: number, d: number, fraction: number, fill: RGB, track: RGB) {
  const px = Math.round(d * 24);
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const lw = px * 0.16, rad = (px - lw) / 2, mid = px / 2;
  ctx.lineWidth = lw;
  ctx.strokeStyle = rgbCss(track);
  ctx.beginPath();
  ctx.arc(mid, mid, rad, 0, Math.PI * 2);
  ctx.stroke();
  const f = Math.max(0, Math.min(1, fraction));
  if (f > 0) {
    ctx.strokeStyle = rgbCss(fill);
    ctx.lineCap = f >= 1 ? "butt" : "round";
    ctx.beginPath();
    ctx.arc(mid, mid, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
    ctx.stroke();
  }
  doc.addImage(canvas.toDataURL("image/png"), "PNG", cx - d / 2, cy - d / 2, d, d, undefined, "FAST");
}

/* ---------- Blurred "info" pages ---------- */

const MONTHS = ["Month 1", "Month 2", "Month 3", "Month 4", "Month 5", "Month 6", "Month 7", "Month 8", "Month 9"];
const AREAS = ["Road access", "Drainage and flood risk", "Power supply", "Water supply", "Security", "Land title", "Planning rules", "Schools nearby", "Resale demand"];
const WORDS = ["district", "plot", "title", "survey", "approval", "market", "price", "access", "stage", "budget", "land", "permit"];

type PageKind = "funding" | "district";

/** Draws one page of document-looking content onto the canvas. It is blurred straight after, so only its shape matters. */
function paintPage(ctx: CanvasRenderingContext2D, w: number, kind: PageKind, seed: number) {
  const r = rng(seed);
  const mm = (v: number) => v * PX_PER_MM;
  const left = mm(M), right = w - mm(M);
  const font = (pt: number, weight = "normal") => `${weight} ${Math.round(pt * 1.764)}px Helvetica, Arial, sans-serif`;
  const num = (digits: number) => Math.round(r() * Math.pow(10, digits)).toLocaleString("en-US");
  let y = mm(12);

  const title = (t: string, sub: string) => {
    ctx.fillStyle = rgbCss(TERRACOTTA); ctx.font = font(8, "bold"); ctx.fillText(sub.toUpperCase(), left, y); y += mm(9);
    ctx.fillStyle = rgbCss(CHARCOAL); ctx.font = font(20, "bold"); ctx.fillText(t, left, y); y += mm(10);
  };
  const heading = (t: string) => {
    ctx.fillStyle = rgbCss(TEAL); ctx.fillRect(left, y - mm(5), right - left, mm(8));
    ctx.fillStyle = "#fff"; ctx.font = font(10, "bold"); ctx.fillText(t, left + mm(3), y); y += mm(9);
  };
  const row = (a: string, b: string, c: string, d: string, bold = false) => {
    ctx.fillStyle = rgbCss(bold ? CHARCOAL : MUTED); ctx.font = font(10, bold ? "bold" : "normal");
    ctx.fillText(a, left + mm(2), y);
    ctx.textAlign = "right"; ctx.fillText(b, left + mm(98), y); ctx.fillText(c, left + mm(116), y);
    ctx.fillStyle = rgbCss(CHARCOAL); ctx.font = font(10, "bold"); ctx.fillText(d, right - mm(2), y);
    ctx.textAlign = "left";
    ctx.strokeStyle = rgbCss(LINE); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(left, y + mm(2.6)); ctx.lineTo(right, y + mm(2.6)); ctx.stroke();
    y += mm(8.2);
  };
  const bar = (label: string) => {
    ctx.fillStyle = rgbCss(MUTED); ctx.font = font(10); ctx.fillText(label, left + mm(2), y);
    ctx.fillStyle = rgbCss(LINE); ctx.fillRect(left + mm(62), y - mm(3), mm(70), mm(3));
    ctx.fillStyle = rgbCss(TEAL); ctx.fillRect(left + mm(62), y - mm(3), mm(70) * (0.25 + r() * 0.7), mm(3));
    ctx.fillStyle = rgbCss(CHARCOAL); ctx.font = font(10, "bold"); ctx.textAlign = "right"; ctx.fillText(`${Math.round(40 + r() * 55)}/100`, right - mm(2), y); ctx.textAlign = "left";
    y += mm(8.2);
  };
  const paragraph = (lines: number) => {
    ctx.fillStyle = rgbCss(MUTED); ctx.font = font(10);
    for (let i = 0; i < lines; i++) {
      const n = i === lines - 1 ? 4 + Math.floor(r() * 5) : 11 + Math.floor(r() * 3);
      ctx.fillText(Array.from({ length: n }, () => WORDS[Math.floor(r() * WORDS.length)]).join(" "), left, y);
      y += mm(5.6);
    }
    y += mm(5);
  };

  if (kind === "funding") {
    title("Funding timeline", "Full LOC8d");
    heading("Month by month");
    MONTHS.forEach((m) => row(m, `${num(2)}%`, "stage", `NGN ${num(7)}`));
    row("Total", "100%", "", `NGN ${num(8)}`, true);
    y += mm(6);
    heading("When to raise what");
    paragraph(5);
    paragraph(4);
    heading("Cash needed before each stage");
    paragraph(5);
  } else {
    title("District scoring", "Full LOC8d");
    heading("How the district scores");
    AREAS.forEach(bar);
    y += mm(6);
    heading("Land price outlook");
    paragraph(5);
    paragraph(4);
    heading("Other districts to compare");
    paragraph(5);
    paragraph(4);
  }
}

/** Renders a page of content to a JPEG, blurred beyond reading. */
function blurredPage(kind: PageKind, seed: number): { data: string; w: number; h: number } {
  const bodyH = FOOT_Y - BAND_H - 1 - 2;
  const w = W * PX_PER_MM;
  const h = Math.round(bodyH * PX_PER_MM);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  paintPage(ctx, w, kind, seed);
  blur(ctx, w, h, 9);
  return { data: canvas.toDataURL("image/jpeg", 0.82), w, h };
}

/* ---------- The document ---------- */

export async function buildLoc8dSummaryPdf(args: Loc8dSummaryArgs) {
  const { result: r, currency, ngnPerUsd } = args;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const money = (n: number) => `${currency} ${Math.round(n / (currency === "USD" ? ngnPerUsd : 1)).toLocaleString("en-US")}`;

  /* ---------- Page 1: summary ---------- */
  await drawBanner(doc);
  let y = BAND_H + 15;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...TERRACOTTA);
  doc.text("BUDGET CHECK SUMMARY", M, y, { charSpace: 0.9 });
  y += 9;
  doc.setFontSize(23);
  doc.setTextColor(...CHARCOAL);
  doc.text(safe(r.name), M, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...MUTED);
  doc.text(safe(`${r.city}   ·   ${r.plot} m² plot   ·   ${r.verdict}`), M, y);

  // Hero: the one number that matters, with the land / build split under it
  y += 9;
  const heroH = 38;
  const total = r.land + r.build;
  const landPct = pct(r.land, total);
  const buildPct = total > 0 ? 100 - landPct : 0;
  doc.setFillColor(...TEAL);
  doc.roundedRect(M, y, R - M, heroH, 3, 3, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEAL_LIGHT);
  doc.text(r.shortfall > 0 ? "Still to raise" : "Left over", M + 8, y + 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(27);
  doc.setTextColor(...WHITE);
  doc.text(money(r.shortfall > 0 ? r.shortfall : r.buffer), M + 8, y + 22);

  const ringD = 27, ringCx = R - 8 - ringD / 2, ringCy = y + heroH / 2;
  const barX = M + 8, barW = R - M - 16 - ringD - 8, barY = y + 25;
  doc.setFillColor(...ROSE);
  doc.rect(barX, barY, barW, 2.4, "F");
  doc.setFillColor(...WHITE);
  doc.rect(barX, barY, barW * (total > 0 ? r.land / total : 0), 2.4, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEAL_LIGHT);
  doc.setFillColor(...WHITE);
  doc.circle(barX + 1, y + 32.2, 1, "F");
  doc.text(`Land ${landPct}%`, barX + 4, y + 33.2);
  const lx = barX + 4 + doc.getTextWidth(`Land ${landPct}%`) + 8;
  doc.setFillColor(...ROSE);
  doc.circle(lx + 1, y + 32.2, 1, "F");
  doc.text(`Build ${buildPct}%`, lx + 4, y + 33.2);
  // Doughnut: how much of the build the budget covers
  drawDoughnut(doc, ringCx, ringCy, ringD, r.score / 100, ROSE, [60, 132, 128]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...WHITE);
  doc.text(`${r.score}%`, ringCx, ringCy + 0.6, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...TEAL_LIGHT);
  doc.text("of build", ringCx, ringCy + 4.2, { align: "center" });
  y += heroH + 11;

  const sectionTitle = (t: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(...CHARCOAL);
    doc.text(t, M, y);
    doc.setDrawColor(...TERRACOTTA);
    doc.setLineWidth(0.7);
    doc.line(M, y + 2.2, M + 10, y + 2.2);
    y += 9;
  };
  const tableHead = (a: string, b: string, c: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...SOFT);
    doc.text(a, M, y, { charSpace: 0.6 });
    doc.text(b, R - 24 + 0.6, y, { align: "right", charSpace: 0.6 });
    doc.text(c, R + 0.6, y, { align: "right", charSpace: 0.6 });
    y += 3;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(M, y, R, y);
    y += 7;
  };
  const line = (label: string, amount: string, share: string, step = 9) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...MUTED);
    doc.text(label, M, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...CHARCOAL);
    doc.text(amount, R - 24, y, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(share, R, y, { align: "right" });
    doc.setDrawColor(...LINE);
    doc.line(M, y + 3.4, R, y + 3.4);
    y += step;
  };

  // Cost breakdown
  sectionTitle("Cost breakdown");
  tableHead("ITEM", "AMOUNT", "SHARE");
  line("Land", money(r.land), `${landPct}%`);
  line("Build and contingency", money(r.build), `${buildPct}%`);
  doc.setFillColor(...IVORY);
  doc.roundedRect(M - 2, y - 6, R - M + 4, 10, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...CHARCOAL);
  doc.text("Total needed", M, y);
  doc.text(money(total), R - 24, y, { align: "right" });
  doc.text("100%", R, y, { align: "right" });
  y += 14;

  // Build stages
  sectionTitle("Build stages");
  tableHead("STAGE", "COST", "COVERED");
  r.stages.forEach((s) => line(safe(s.label), money(s.cost), `${Math.round(s.progress * 100)}%`, 7.5));
  y += 6;

  // Details: a two-column grid
  sectionTitle("Plot details");
  const details: [string, string][] = [
    ["Plot size", safe(`${r.plot} m²${r.auto ? " (best fit)" : ""}`)],
    ["Home size", safe(`${r.footprint} m²`)],
    ["Build time", `About ${r.months} months`],
    ["Your budget", money(r.capital)],
  ];
  const gap = 4;
  const cellW = (R - M - gap) / 2;
  const cellH = 12;
  details.forEach(([k, v], i) => {
    const cx = M + (i % 2) * (cellW + gap);
    const cy = y + Math.floor(i / 2) * (cellH + 2);
    doc.setFillColor(...IVORY);
    doc.roundedRect(cx, cy, cellW, cellH, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...SOFT);
    doc.text(k.toUpperCase(), cx + 4, cy + 4.6, { charSpace: 0.5 });
    doc.setFontSize(11);
    doc.setTextColor(...CHARCOAL);
    doc.text(v, cx + 4, cy + 9.4);
  });
  y += Math.ceil(details.length / 2) * (cellH + 2) + 4;

  // Note
  const notes = [
    r.clamped && "Lite plots run 300 to 1,000 sqm.",
    r.city === "Lagos" && "Lagos is market data only, with no planning-rule check.",
    "This is an early estimate from the LOC8d Lite demo, not a quote. Open the full LOC8d for district scoring and a funding timeline.",
  ].filter(Boolean).join(" ");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(doc.splitTextToSize(notes, R - M), M, y);

  /* ---------- Pages 2 and 3: blurred info pages ---------- */
  const kinds: PageKind[] = ["funding", "district"];
  for (let i = 0; i < kinds.length; i++) {
    doc.addPage();
    const img = blurredPage(kinds[i], 11 + i * 29);
    doc.addImage(img.data, "JPEG", 0, BAND_H + 1, W, (img.h / img.w) * W, undefined, "FAST");
    await drawBanner(doc);
  }

  for (let p = 1; p <= PAGES; p++) drawFooter(doc, p);
  doc.setProperties({ title: `LOC8d Lite budget check: ${r.name}`, creator: "LOC8d Lite" });
  return doc;
}

export async function downloadLoc8dSummaryPdf(args: Loc8dSummaryArgs): Promise<void> {
  const doc = await buildLoc8dSummaryPdf(args);
  const slug = `${args.result.name}-${args.result.city}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  doc.save(args.fileName ?? `LOC8d-${slug}-summary.pdf`);
}
