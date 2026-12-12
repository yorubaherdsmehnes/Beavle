import type { jsPDF } from "jspdf";
import type { PlanGeometry, PlanRoom, Side } from "@/types/plan";
import { compass, describeOpening, isOpenPlan, sideFrame, totalArea } from "./geometry";
import { FT_PER_M, FT2_PER_M2, unitOf } from "./units";
import type { Area } from "./views";

/* Sheet 4: detailed ground floor plan, drawn from the person's own edited plan so it always matches it. */
const WE = 0.225, INK = "#1f1f22", EXT = "#222226", INT = "#58585e", RED = "#c4162a", BLUE = "#2f78b7";
const n = (v: number) => Math.round(v * 1000) / 1000;
const SIDES: Side[] = ["N", "E", "S", "W"];

/* Stretches of a room side with no neighbouring room across the wall. */
function outside(r: PlanRoom, s: Side, rooms: PlanRoom[]): [number, number][] {
  const horiz = s === "N" || s === "S";
  const len = horiz ? r.w : r.h, start = horiz ? r.x : r.y;
  const covered = rooms.flatMap((q): [number, number][] => {
    const gap = s === "N" ? r.y - (q.y + q.h) : s === "S" ? q.y - (r.y + r.h) : s === "W" ? r.x - (q.x + q.w) : q.x - (r.x + r.w);
    if (q === r || gap < -0.01 || gap > 0.3) return [];
    const a = (horiz ? q.x : q.y) - start;
    return [[a, a + (horiz ? q.w : q.h)]];
  }).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = 0;
  for (const [a, b] of covered) {
    if (a > at) out.push([at, Math.min(a, len)]);
    at = Math.max(at, b);
  }
  if (at < len) out.push([at, len]);
  return out.filter(([a, b]) => b - a > 0.2);
}

/* Grid positions along one axis: nearby room edges share one line. */
function grid(edges: number[]) {
  const groups: number[][] = [];
  for (const e of [...edges].sort((a, b) => a - b)) {
    const g = groups[groups.length - 1];
    if (g && e - g[0] < 0.75) g.push(e); else groups.push([e]);
  }
  return groups.map((g) => (g[0] + g[g.length - 1]) / 2);
}

export function buildDetailSvg(g: PlanGeometry) {
  const rs = g.rooms;
  if (!rs.length) return null;
  const ft = unitOf(g) === "ft";
  const len = (m: number) => {
    if (!ft) return String(Math.round(m * 1000));
    const i = Math.round(m * FT_PER_M * 12);
    return `${Math.floor(i / 12)}'-${i % 12}"`;
  };
  const area = (a: number) => (ft ? `${Math.round(a * FT2_PER_M2)} ft²` : `${a.toFixed(1)} m²`);
  const minX = Math.min(...rs.map((r) => r.x)), maxX = Math.max(...rs.map((r) => r.x + r.w));
  const minY = Math.min(...rs.map((r) => r.y)), maxY = Math.max(...rs.map((r) => r.y + r.h));
  const px = (g.porch?.pts ?? []).map((p) => p[0]), py = (g.porch?.pts ?? []).map((p) => p[1]);
  const x0 = Math.min(minX - WE, ...px), x1 = Math.max(maxX + WE, ...px);
  const y0 = Math.min(minY - WE, ...py), y1 = Math.max(maxY + WE, ...py);
  const u = Math.min(1.8, Math.max(0.9, Math.max(x1 - x0, y1 - y0) / 14));
  const gx = grid(rs.flatMap((r) => [r.x, r.x + r.w])), gy = grid(rs.flatMap((r) => [r.y, r.y + r.h]));

  const o: string[] = [];
  const line = (a: number, b: number, c: number, d: number, col = RED, w = 0.015, dash = false) =>
    o.push(`<line x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}" stroke="${col}" stroke-width="${n(w * u)}"${dash ? ` stroke-dasharray="${n(0.45 * u)} ${n(0.1 * u)} ${n(0.06 * u)} ${n(0.1 * u)}"` : ""}/>`);
  const rect = (x: number, y: number, w: number, h: number, fill: string) =>
    o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"/>`);
  const text = (x: number, y: number, s: string, fs: number, col = INK, anchor = "middle", bold = false, turn = false) =>
    o.push(`<text x="${n(x)}" y="${n(y)}" font-size="${n(fs)}" fill="${col}" text-anchor="${anchor}"${bold ? ' font-weight="bold"' : ""}${turn ? ` transform="rotate(-90 ${n(x)} ${n(y)})"` : ""}>${s.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`);
  const circle = (x: number, y: number, r: number, label: string, col = INK) => {
    o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#ffffff" stroke="${col}" stroke-width="${n(0.025 * u)}"/>`);
    text(x, y + 0.12 * u, label, 0.32 * u, col, "middle", true);
  };

  const M = 4.4 * u, vx0 = x0 - M, vy0 = y0 - M;
  const vw = Math.max(x1 - x0 + 2 * M, 17 * u), vh = y1 - y0 + 2 * M + 2.8 * u;
  rect(vx0, vy0, vw, vh, "#ffffff");

  // Grid lines and bubbles, drawn under the walls
  const b = 2.8 * u;
  gx.forEach((x, i) => { line(x, y0 - b, x, y1 + b, RED, 0.012, true); circle(x, y0 - b, 0.36 * u, String(i + 1)); circle(x, y1 + b, 0.36 * u, String(i + 1)); });
  gy.forEach((y, i) => { const L = String.fromCharCode(65 + i); line(x0 - b, y, x1 + b, y, RED, 0.012, true); circle(x0 - b, y, 0.36 * u, L); circle(x1 + b, y, 0.36 * u, L); });
  // Section marks
  const sy = (minY + maxY) / 2, sx = (minX + maxX) / 2, s = 3.6 * u;
  line(x0 - s, sy, x1 + s, sy, RED, 0.025, true);
  line(sx, y0 - s, sx, y1 + s, RED, 0.025, true);
  circle(x0 - s, sy, 0.42 * u, "A", RED); circle(x1 + s, sy, 0.42 * u, "A", RED);
  circle(sx, y0 - s, 0.42 * u, "B", RED); circle(sx, y1 + s, 0.42 * u, "B", RED);

  const p = g.porch;
  if (p) o.push(`<polygon points="${p.pts.map((q) => `${n(q[0])},${n(q[1])}`).join(" ")}" fill="#f4efe6" stroke="#8a7a5a" stroke-width="0.04"/>`);

  // Walls: a half internal wall around every room, then full external bands on outward faces
  for (const r of rs) rect(r.x - 0.085, r.y - 0.085, r.w + 0.17, r.h + 0.17, INT);
  for (const r of rs) for (const side of SIDES) for (const [a, c] of outside(r, side, rs)) {
    const l = c - a + 2 * WE;
    if (side === "N" || side === "S") rect(r.x + a - WE, side === "N" ? r.y - WE : r.y + r.h, l, WE, EXT);
    else rect(side === "W" ? r.x - WE : r.x + r.w, r.y + a - WE, WE, l, EXT);
  }
  for (const r of rs) rect(r.x, r.y, r.w, r.h, "#ffffff");
  // Open-plan joins
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], c = rs[j];
    if (!isOpenPlan(g, a, c)) continue;
    const l = Math.max(a.x, c.x), rr = Math.min(a.x + a.w, c.x + c.w), t = Math.max(a.y, c.y), bt = Math.min(a.y + a.h, c.y + c.h);
    if (rr - l < bt - t) rect(Math.min(l, rr) - 0.09, t, Math.abs(l - rr) + 0.18, bt - t, "#ffffff");
    else rect(l, Math.min(t, bt) - 0.09, rr - l, Math.abs(t - bt) + 0.18, "#ffffff");
  }
  // Grid lines continue across room floors, not across walls
  for (const r of rs) {
    for (const x of gx) if (x > r.x && x < r.x + r.w) line(x, r.y, x, r.y + r.h, RED, 0.01, true);
    for (const y of gy) if (y > r.y && y < r.y + r.h) line(r.x, y, r.x + r.w, y, RED, 0.01, true);
  }

  // Doors and windows
  const all = [...g.doors.map((d) => ({ d, door: true })), ...g.wins.map((d) => ({ d, door: false }))];
  for (const { d, door } of all) {
    const info = describeOpening(g, d);
    if (!info || info.openPlan) continue;
    const f = sideFrame(info.room, d.s), w = d.w, off = Math.max(0, Math.min(d.o, f.len - w));
    const ax = f.x + f.tx * off, ay = f.y + f.ty * off, bx = ax + f.tx * w, by = ay + f.ty * w;
    const th = info.other ? 0.15 : WE;
    const at = (x: number, y: number, k: number) => `${n(x - f.nx * k)},${n(y - f.ny * k)}`;
    o.push(`<polygon points="${at(ax, ay, -0.02)} ${at(bx, by, -0.02)} ${at(bx, by, th + 0.02)} ${at(ax, ay, th + 0.02)}" fill="#ffffff"/>`);
    if (!door) {
      for (const k of [0, th / 2, th]) line(ax - f.nx * k, ay - f.ny * k, bx - f.nx * k, by - f.ny * k, BLUE, 0.03);
      continue;
    }
    const [hx, hy, tx, ty] = d.h ? [bx, by, ax, ay] : [ax, ay, bx, by];
    const vx = f.nx * (d.f ? -1 : 1), vy = f.ny * (d.f ? -1 : 1);
    const sweep = ((tx - hx) * vy - (ty - hy) * vx) > 0 ? 1 : 0;
    o.push(`<path d="M ${n(hx)} ${n(hy)} L ${n(hx + w * vx)} ${n(hy + w * vy)}" fill="none" stroke="${INK}" stroke-width="0.04"/>`);
    o.push(`<path d="M ${n(tx)} ${n(ty)} A ${n(w)} ${n(w)} 0 0 ${sweep} ${n(hx + w * vx)} ${n(hy + w * vy)}" fill="none" stroke="${INK}" stroke-width="0.02"/>`);
  }
  for (const [x, y] of p?.cols ?? []) rect(x - WE / 2, y - WE / 2, WE, WE, RED);

  // Room labels on white backing
  for (const r of rs) {
    const name = r.name.toUpperCase(), fs = Math.max(0.12 * u, Math.min(0.26 * u, (r.w * 0.9) / (name.length * 0.66)));
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, w = Math.max(name.length * fs * 0.66, fs * 6);
    rect(cx - w / 2, cy - fs * 1.4, w, fs * 3.3, "#ffffff");
    text(cx, cy - fs * 0.3, name, fs, INK, "middle", true);
    text(cx, cy + fs * 0.8, area(r.w * r.h), fs * 0.85, "#555560");
    text(cx, cy + fs * 1.7, `${len(r.w)} × ${len(r.h)}`, fs * 0.7, "#777780");
  }
  if (p) text((Math.min(...px) + Math.max(...px)) / 2, (Math.min(...py) + Math.max(...py)) / 2, `ENTRANCE PORCH ${area(p.areaM2)}`, 0.19 * u, "#6b5b3a", "middle", true);

  // Dimension chains, top and left: bays, then overall
  const fd = 0.2 * u, tick = (x: number, y: number) => line(x - 0.09 * u, y + 0.09 * u, x + 0.09 * u, y - 0.09 * u, RED, 0.03);
  const chain = (v: number[], at: number, vert: boolean) => {
    if (vert) line(at, v[0], at, v[v.length - 1]); else line(v[0], at, v[v.length - 1], at);
    v.forEach((q, i) => {
      if (vert) tick(at, q); else tick(q, at);
      if (!i) return;
      const d = q - v[i - 1], m = (q + v[i - 1]) / 2, str = len(d), size = Math.min(fd, d / (str.length * 0.58));
      if (vert) text(at - 0.08 * u, m, str, size, RED, "middle", false, true); else text(m, at - 0.08 * u, str, size, RED);
    });
  };
  chain(gx, y0 - u, false); chain([minX - WE, maxX + WE], y0 - 1.8 * u, false);
  chain(gy, x0 - u, true); chain([minY - WE, maxY + WE], x0 - 1.8 * u, true);

  // North arrow
  const north = SIDES.find((q) => compass(q, g.facing ?? "S") === "N") ?? "N";
  const [dx, dy] = ({ N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] } as const)[north];
  const cx = vx0 + vw - 1.5 * u, cy = vy0 + 1.5 * u, a = 0.7 * u;
  o.push(`<polygon points="${n(cx + dx * a)},${n(cy + dy * a)} ${n(cx - dx * a * 0.6 - dy * a * 0.4)},${n(cy - dy * a * 0.6 + dx * a * 0.4)} ${n(cx - dx * a * 0.6 + dy * a * 0.4)},${n(cy - dy * a * 0.6 - dx * a * 0.4)}" fill="${INK}"/>`);
  text(cx + dx * a * 1.5, cy + dy * a * 1.5 + 0.12 * u, "N", 0.36 * u, INK, "middle", true);

  // Title and legend
  const ty = y1 + 4.7 * u, tx = vx0 + 0.6 * u, lx = vx0 + vw - 6 * u, ly = y1 + 4.2 * u;
  text(tx, ty, "GROUND FLOOR PLAN", 0.6 * u, INK, "start", true);
  text(tx, ty + 0.75 * u, `2-bedroom plan | GIA ${area(totalArea(g))} | NOT TO SCALE`, 0.28 * u, "#444450", "start");
  text(lx, ly, "LEGEND", 0.24 * u, INK, "start", true);
  const key: [string, string, number][] = [["External wall 225 mm", EXT, 0.24], ["Internal wall", INT, 0.15], ["Window", BLUE, 0.1], ...(p?.cols.length ? [["Porch column 225 × 225 mm", RED, 0.24] as [string, string, number]] : [])];
  key.forEach(([label, col, h], i) => {
    const y = ly + (i + 1) * 0.45 * u;
    rect(lx, y - (h * u) / 2, 0.8 * u, h * u, col);
    text(lx + u, y + 0.08 * u, label, 0.22 * u, INK, "start");
  });
  text(tx, ty + 1.3 * u, ft ? "Dimensions in feet and inches" : "Dimensions in millimetres", 0.22 * u, "#555560", "start");

  const W = 2400, H = Math.round((W * vh) / vw);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${n(vx0)} ${n(vy0)} ${n(vw)} ${n(vh)}" font-family="Helvetica, Arial, sans-serif">${o.join("")}</svg>`, width: W, height: H };
}

/* Places the plan on the current PDF page as vectors. */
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
    doc.text("The detailed ground floor plan could not be drawn on this device.", box.x + box.w / 2, box.y + box.h / 2, { align: "center" });
  } finally {
    host.remove();
  }
}
