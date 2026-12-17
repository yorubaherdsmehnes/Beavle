import type { jsPDF } from "jspdf";
import type { EstimateData } from "@/domains/estimos/estimateData";

export type PdfFact = [string, string];

export type RGB = [number, number, number];

export const CHARCOAL: RGB = [48, 52, 56];
export const MUTED: RGB = [98, 103, 108];
export const SOFT: RGB = [150, 154, 158];
export const TEAL: RGB = [30, 106, 102];
export const TEAL_LIGHT: RGB = [196, 226, 222];
export const TERRACOTTA: RGB = [176, 83, 58];
export const ROSE: RGB = [226, 149, 125];
export const LINE: RGB = [230, 222, 208];
export const IVORY: RGB = [250, 246, 236];
export const WHITE: RGB = [255, 255, 255];

// A4 portrait, millimetres.
export const W = 210;
export const M = 18;
export const R = W - M;
export const BAND_H = 26;
export const FOOT_Y = 282;
const PAGES = 4; // the summary, then three blurred pages that tease the full report

const money = (cur: string, n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`;
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const rgbCss = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
export const hex = (c: RGB) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * Draws an SVG file from /public into the PDF, rasterised at about 600 dpi on a transparent canvas (an <img> of the SVG,
 * recoloured). Returns false if it could not, and the caller then draws plain text instead.
 */
export async function drawSvg(doc: jsPDF, url: string, color: RGB, x: number, y: number, w: number, h: number): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const PX_PER_MM_HI = 24;
    const pw = Math.round(w * PX_PER_MM_HI);
    const ph = Math.round(h * PX_PER_MM_HI);
    // The artwork only has a viewBox, so give it an explicit pixel size or some browsers will not draw it.
    const text = (await res.text())
      .replace(/currentColor/g, hex(color))
      .replace(/#ffffff/gi, hex(color))
      .replace(/<svg\b/, `<svg width="${pw}" height="${ph}"`);
    const img = new Image();
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(new Error("svg did not load"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    });
    const canvas = document.createElement("canvas");
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, pw, ph);
    doc.addImage(canvas.toDataURL("image/png"), "PNG", x, y, w, h, undefined, "FAST");
    return true;
  } catch {
    return false;
  }
}

/** The top banner, identical on every page: the Beavle wordmark on the left, EstimOS with a DEMO superscript on the right. */
async function drawBanner(doc: jsPDF) {
  doc.setFillColor(...CHARCOAL);
  doc.rect(0, 0, W, BAND_H, "F");
  doc.setFillColor(...TERRACOTTA);
  doc.rect(0, BAND_H, W, 1, "F");

  const logoH = 5;
  const y = (BAND_H - logoH) / 2;

  // Beavle (384 x 57 artwork)
  const bw = logoH * (384 / 57);
  const okB = await drawSvg(doc, "/beavle-logo.svg", IVORY, M, y, bw, logoH);
  if (!okB) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...IVORY);
    doc.text("BEAVLE", M, y + logoH, { charSpace: 0.8 });
  }

  // EstimOS wordmark (2846 x 377 artwork) with DEMO as a superscript, right aligned
  const ew = logoH * (2846 / 377);
  const demoH = 2.1; // cap height of the superscript, mm
  const gap = 1.2;
  const demo = await demoSuperscript(demoH);
  const demoW = demo ? demo.w : 0;
  const ex = R - demoW - (demo ? gap : 0) - ew;
  const okE = await drawSvg(doc, "/wordmarks/estimos.svg", IVORY, ex, y, ew, logoH);
  if (!okE) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...IVORY);
    const tw = doc.getTextWidth("EstimOS");
    const tx = ex + ew - tw;
    doc.text("Estim", tx, y + logoH);
    doc.setTextColor(...ROSE);
    doc.text("OS", tx + doc.getTextWidth("Estim"), y + logoH);
  }
  // Superscript: top-aligned with the wordmark, like the DEMO badge on the site.
  const dx = R - demoW;
  if (demo) {
    doc.addImage(demo.url, "PNG", dx, y - 0.2, demo.w, demo.h, undefined, "FAST");
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...ROSE);
    doc.text("DEMO", R, y + demoH, { align: "right", charSpace: 0.7 });
  }
}

/** "DEMO" in Orbitron (the site's superscript face), drawn to a canvas because jsPDF has no Orbitron. Null if the font or canvas is unavailable. */
async function demoSuperscript(capH: number): Promise<{ url: string; w: number; h: number } | null> {
  try {
    await document.fonts.load('700 40px "Orbitron"');
    if (!document.fonts.check('700 40px "Orbitron"')) return null;
    const px = 40; // render large, then place at capH mm
    const spacing = px * 0.12;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.font = `700 ${px}px "Orbitron"`;
    const text = "DEMO";
    let textW = 0;
    for (const ch of text) textW += ctx.measureText(ch).width + spacing;
    textW -= spacing;
    canvas.width = Math.ceil(textW) + 4;
    canvas.height = Math.ceil(px * 1.1);
    ctx.font = `700 ${px}px "Orbitron"`;
    ctx.fillStyle = rgbCss(ROSE);
    ctx.textBaseline = "alphabetic";
    let cx = 2;
    for (const ch of text) {
      ctx.fillText(ch, cx, px * 0.8);
      cx += ctx.measureText(ch).width + spacing;
    }
    const mmPerPx = capH / (px * 0.72); // Orbitron cap height is about 0.72em
    return { url: canvas.toDataURL("image/png"), w: canvas.width * mmPerPx, h: canvas.height * mmPerPx };
  } catch {
    return null;
  }
}

function drawFooter(doc: jsPDF, page: number) {
  doc.setPage(page);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(M, FOOT_Y, R, FOOT_Y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text("EstimOS Demo  |  estimos.beavle.com", M, FOOT_Y + 6);
  doc.text(`Page ${page} of ${PAGES}`, W / 2, FOOT_Y + 6, { align: "center" });
  doc.text(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), R, FOOT_Y + 6, { align: "right" });
}

/* ---------- Blurred teaser pages ---------- */

export const PX_PER_MM = 5;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Separable box blur, three passes (close to a gaussian). Pure JS so it looks the same in every browser. */
export function blur(ctx: CanvasRenderingContext2D, w: number, h: number, radius: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const tmp = new Uint8ClampedArray(src.length);
  const pass = (from: Uint8ClampedArray, to: Uint8ClampedArray, horizontal: boolean) => {
    const len = horizontal ? w : h;
    const lines = horizontal ? h : w;
    const stride = horizontal ? 4 : w * 4;
    const lineStride = horizontal ? w * 4 : 4;
    const size = radius * 2 + 1;
    for (let l = 0; l < lines; l++) {
      const base = l * lineStride;
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let i = -radius; i <= radius; i++) sum += from[base + Math.min(len - 1, Math.max(0, i)) * stride + c];
        for (let i = 0; i < len; i++) {
          to[base + i * stride + c] = sum / size;
          const add = Math.min(len - 1, i + radius + 1);
          const sub = Math.max(0, i - radius);
          sum += from[base + add * stride + c] - from[base + sub * stride + c];
        }
      }
    }
  };
  for (let n = 0; n < 3; n++) {
    pass(src, tmp, true);
    pass(tmp, src, false);
  }
  ctx.putImageData(img, 0, 0);
}

const ITEMS = [
  "Cement (50kg bag)", "Granite (3/4 inch)", "Sharp sand", "Plaster sand", "Hardcore", "9 inch sandcrete block",
  "6 inch sandcrete block", "Reinforcement bars", "Marine board", "Roofing sheets", "Roof truss timber", "Flush door",
  "Sliding window", "Floor tiles", "Wall tiles", "POP ceiling", "Emulsion paint", "PVC pipes", "Wiring cable",
  "Sockets and switches", "Distribution board", "Waterproofing", "Damp proof membrane", "Binding wire",
];
const STAGES = ["Substructure", "Superstructure", "Roofing", "Doors and windows", "Finishes", "Services"];
const TRADES = ["Mason", "Iron bender", "Carpenter", "Steel erector", "Plumber", "Electrician", "Tiler", "Painter", "Labourer", "Roofer"];

type PageKind = "materials" | "labour" | "notes";

/** Draws one page of document-looking content onto the canvas. It is blurred straight after, so only its shape matters. */
function paintPage(ctx: CanvasRenderingContext2D, w: number, kind: PageKind, seed: number) {
  const r = rng(seed);
  const mm = (v: number) => v * PX_PER_MM;
  const left = mm(M);
  const right = w - mm(M);
  const font = (pt: number, weight = "normal") => `${weight} ${Math.round(pt * 1.764)}px Helvetica, Arial, sans-serif`;
  const num = (digits: number) => Math.round(r() * Math.pow(10, digits)).toLocaleString("en-US");
  let y = mm(12);

  const title = (t: string, sub: string) => {
    ctx.fillStyle = rgbCss(TERRACOTTA);
    ctx.font = font(8, "bold");
    ctx.fillText(sub.toUpperCase(), left, y);
    y += mm(9);
    ctx.fillStyle = rgbCss(CHARCOAL);
    ctx.font = font(20, "bold");
    ctx.fillText(t, left, y);
    y += mm(10);
  };
  const heading = (t: string) => {
    ctx.fillStyle = rgbCss(TEAL);
    ctx.fillRect(left, y - mm(5), right - left, mm(8));
    ctx.fillStyle = "#fff";
    ctx.font = font(10, "bold");
    ctx.fillText(t, left + mm(3), y);
    y += mm(9);
  };
  const row = (a: string, b: string, c: string, d: string, bold = false) => {
    ctx.fillStyle = rgbCss(bold ? CHARCOAL : MUTED);
    ctx.font = font(10, bold ? "bold" : "normal");
    ctx.fillText(a, left + mm(2), y);
    ctx.textAlign = "right";
    ctx.fillText(b, left + mm(98), y);
    ctx.fillText(c, left + mm(116), y);
    ctx.fillStyle = rgbCss(CHARCOAL);
    ctx.font = font(10, "bold");
    ctx.fillText(d, right - mm(2), y);
    ctx.textAlign = "left";
    ctx.strokeStyle = rgbCss(LINE);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, y + mm(2.6));
    ctx.lineTo(right, y + mm(2.6));
    ctx.stroke();
    y += mm(8.2);
  };
  const paragraph = (lines: number) => {
    ctx.fillStyle = rgbCss(MUTED);
    ctx.font = font(10);
    for (let i = 0; i < lines; i++) {
      const words: string[] = [];
      const n = i === lines - 1 ? 4 + Math.floor(r() * 5) : 11 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) words.push(ITEMS[Math.floor(r() * ITEMS.length)].split(" ")[0].toLowerCase());
      ctx.fillText(words.join(" "), left, y);
      y += mm(5.6);
    }
    y += mm(5);
  };

  if (kind === "materials") {
    title("Materials takeoff", "Full estimate");
    for (let s = 0; s < 4; s++) {
      heading(STAGES[s]);
      for (let i = 0; i < 5; i++) row(ITEMS[(s * 5 + i) % ITEMS.length], num(2), "unit", `NGN ${num(7)}`);
      y += mm(4);
    }
  } else if (kind === "labour") {
    title("Labour and stages", "Full estimate");
    heading("Labour by trade");
    TRADES.forEach((t) => row(t, `${num(2)} days`, "day", `NGN ${num(6)}`));
    y += mm(6);
    heading("Cost by stage");
    STAGES.forEach((t) => row(t, `${num(2)}%`, "stage", `NGN ${num(7)}`));
    row("Total", "100%", "", `NGN ${num(8)}`, true);
    y += mm(6);
    heading("Procurement notes");
    paragraph(5);
    paragraph(4);
  } else {
    title("Assumptions and notes", "Full estimate");
    heading("Pricing basis");
    paragraph(5);
    heading("What is included");
    paragraph(6);
    heading("What is not included");
    paragraph(4);
    heading("How to read this report");
    paragraph(5);
    heading("Next steps");
    paragraph(6);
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

/** Builds the EstimOS Demo export: a one-page summary followed by three blurred pages. jsPDF is imported on demand so it stays out of the first page load. */
export async function buildEstimatePdf(data: EstimateData, facts: PdfFact[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  /* ---------- Page 1: summary ---------- */
  await drawBanner(doc);
  let y = BAND_H + 15;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...TERRACOTTA);
  doc.text("COST ESTIMATE SUMMARY", M, y, { charSpace: 0.9 });
  y += 9;
  doc.setFontSize(23);
  doc.setTextColor(...CHARCOAL);
  doc.text(data.house.charAt(0).toUpperCase() + data.house.slice(1), M, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...MUTED);
  doc.text(`${data.location}   ·   ${data.finish} finish   ·   ${data.size}`, M, y);

  // Hero total
  y += 9;
  const heroH = 43;
  doc.setFillColor(...TEAL);
  doc.roundedRect(M, y, R - M, heroH, 3, 3, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEAL_LIGHT);
  doc.text("Estimated cost to build", M + 8, y + 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(27);
  doc.setTextColor(...WHITE);
  doc.text(money(data.currency, data.total), M + 8, y + 22);

  const matPct = pct(data.materials, data.total);
  const labPct = data.total > 0 ? 100 - matPct : 0;
  const barX = M + 8;
  const barW = R - M - 16;
  const barY = y + 29;
  doc.setFillColor(...ROSE);
  doc.rect(barX, barY, barW, 2.4, "F");
  doc.setFillColor(...WHITE);
  doc.rect(barX, barY, barW * (data.total > 0 ? data.materials / data.total : 0), 2.4, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEAL_LIGHT);
  doc.setFillColor(...WHITE);
  doc.circle(barX + 1, y + 37.2, 1, "F");
  doc.text(`Materials ${matPct}%`, barX + 4, y + 38.2);
  const lx = barX + 4 + doc.getTextWidth(`Materials ${matPct}%`) + 8;
  doc.setFillColor(...ROSE);
  doc.circle(lx + 1, y + 37.2, 1, "F");
  doc.text(`Labour ${labPct}%`, lx + 4, y + 38.2);
  y += heroH + 13;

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

  // Cost breakdown
  sectionTitle("Cost breakdown");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...SOFT);
  doc.text("ITEM", M, y, { charSpace: 0.6 });
  doc.text("AMOUNT", R - 24 + 0.6, y, { align: "right", charSpace: 0.6 });
  doc.text("SHARE", R + 0.6, y, { align: "right", charSpace: 0.6 });
  y += 3;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(M, y, R, y);
  y += 7;
  const line = (label: string, amount: string, share: string) => {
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
    y += 9;
  };
  line("Materials", money(data.currency, data.materials), `${matPct}%`);
  line("Labour", money(data.currency, data.labour), `${labPct}%`);
  doc.setFillColor(...IVORY);
  doc.roundedRect(M - 2, y - 6, R - M + 4, 10, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...CHARCOAL);
  doc.text("Total", M, y);
  doc.text(money(data.currency, data.total), R - 24, y, { align: "right" });
  doc.text("100%", R, y, { align: "right" });
  y += 17;

  // Building details: a two-column grid
  sectionTitle("Building details");
  const details: PdfFact[] = [["State", data.location], ["Finish tier", data.finish], ["Size", data.size], ...facts];
  const gap = 4;
  const cellW = (R - M - gap) / 2;
  const cellH = 14;
  details.forEach(([k, v], i) => {
    const cx = M + (i % 2) * (cellW + gap);
    const cy = y + Math.floor(i / 2) * (cellH + 3);
    doc.setFillColor(...IVORY);
    doc.roundedRect(cx, cy, cellW, cellH, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...SOFT);
    doc.text(k.toUpperCase(), cx + 4, cy + 5.2, { charSpace: 0.5 });
    doc.setFontSize(11.5);
    doc.setTextColor(...CHARCOAL);
    doc.text(v, cx + 4, cy + 10.8);
  });
  y += Math.ceil(details.length / 2) * (cellH + 3) + 5;

  // Note
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const note = `Rates as of ${data.ratesDate}. This is an early estimate from the EstimOS demo, not a quotation. It excludes land, approvals and professional fees.`;
  doc.text(doc.splitTextToSize(note, R - M), M, y);

  /* ---------- Pages 2 to 4: blurred teaser ---------- */
  const kinds: PageKind[] = ["materials", "labour", "notes"];
  for (let i = 0; i < kinds.length; i++) {
    doc.addPage();
    const img = blurredPage(kinds[i], 7 + i * 31);
    doc.addImage(img.data, "JPEG", 0, BAND_H + 1, W, (img.h / img.w) * W, undefined, "FAST");
    await drawBanner(doc);
  }

  for (let p = 1; p <= PAGES; p++) drawFooter(doc, p);
  doc.setProperties({ title: `EstimOS Demo estimate: ${data.house}`, creator: "EstimOS Demo" });
  return doc;
}
