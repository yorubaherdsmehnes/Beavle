import type { jsPDF } from "jspdf";
import type { PlanGeometry, RenderedViews, Side } from "@/types/plan";
import { compass, entranceIndex } from "./geometry";
import { lenText, unitOf } from "./units";
import { buildMassing, defaultMassing, MASS_COLOURS, type Box, type BoxKind } from "./massing";

export interface Area { x: number; y: number; w: number; h: number }
type RGB = [number, number, number];

const EAVE_W = 0.9, EAVE_H = 0.3;
const NAMES: Record<Side, string> = { N: "NORTH", E: "EAST", S: "SOUTH", W: "WEST" };

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const shade = (c: RGB, f: number): RGB => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f)))) as RGB;
const COLOUR = (k: BoxKind): RGB => hex(MASS_COLOURS[k].hex);
const PRIORITY: Record<BoxKind, number> = { floor: 0, wall: 1, lintel: 1, sill: 1, porch: 2, canopy: 3, column: 3, door: 4, glass: 4 };

export function viewBoxes(g: PlanGeometry): Box[] {
  const o = defaultMassing(g);
  const boxes = buildMassing(g, o);
  for (const r of g.rooms) {
    boxes.push({ kind: "canopy", cx: r.x + r.w / 2, cy: o.wallH - EAVE_H / 2, cz: r.y + r.h / 2, sx: r.w + 2 * EAVE_W, sy: EAVE_H, sz: r.h + 2 * EAVE_W });
  }
  return boxes;
}

export function frontSide(g: PlanGeometry): Side {
  if (g.porch) return g.porch.side;
  const i = entranceIndex(g);
  return i >= 0 ? g.doors[i].s : "S";
}

function poly(doc: jsPDF, pts: [number, number][], fill: RGB, stroke: RGB, lw = 0.12) {
  doc.setFillColor(fill[0], fill[1], fill[2]); doc.setDrawColor(stroke[0], stroke[1], stroke[2]); doc.setLineWidth(lw);
  const rel = pts.slice(1).map(([x, y], i) => [x - pts[i][0], y - pts[i][1]]);
  doc.lines(rel, pts[0][0], pts[0][1], [1, 1], "FD", true);
}

interface Face { u0: number; u1: number; v0: number; v1: number; near: number; kind: BoxKind }

function project(boxes: Box[], s: Side): Face[] {
  return boxes.map((b) => {
    const hx = b.sx / 2, hz = b.sz / 2;
    let u0: number, u1: number, near: number;
    if (s === "S") { u0 = b.cx - hx; u1 = b.cx + hx; near = b.cz + hz; }
    else if (s === "N") { u0 = -(b.cx + hx); u1 = -(b.cx - hx); near = -(b.cz - hz); }
    else if (s === "E") { u0 = -(b.cz + hz); u1 = -(b.cz - hz); near = b.cx + hx; }
    else { u0 = b.cz - hz; u1 = b.cz + hz; near = -(b.cx - hx); }
    return { u0, u1, v0: b.cy - b.sy / 2, v1: b.cy + b.sy / 2, near, kind: b.kind };
  }).sort((a, c) => a.near - c.near || PRIORITY[a.kind] - PRIORITY[c.kind]);
}

export function drawElevations(doc: jsPDF, g: PlanGeometry, area: Area) {
  const boxes = viewBoxes(g), o = defaultMassing(g), front = frontSide(g);
  const ring: Side[] = ["N", "E", "S", "W"], at = ring.indexOf(front);
  const sides = [0, 1, 2, 3].map((i) => ring[(at + i) % 4]);
  const views = sides.map((s) => ({ s, faces: project(boxes, s) }));
  const ext = views.map(({ faces }) => ({
    u0: Math.min(...faces.map((f) => f.u0)), u1: Math.max(...faces.map((f) => f.u1)),
    v0: Math.min(...faces.map((f) => f.v0)), v1: Math.max(...faces.map((f) => f.v1)),
  }));
  const datum = Math.min(...ext.map((e) => e.v0));
  const top = Math.max(...ext.map((e) => e.v1)) - datum;
  const cw = area.w / 2, ch = area.h / 2, padX = 34, labelH = 11, dimH = 16;
  const k = Math.min(...ext.map((e) => (cw - padX) / (e.u1 - e.u0)), (ch - labelH - dimH) / top);

  views.forEach(({ s, faces }, i) => {
    const cx0 = area.x + (i % 2) * cw, cy0 = area.y + Math.floor(i / 2) * ch;
    const e = ext[i], mid = (e.u0 + e.u1) / 2;
    const spare = (ch - labelH - dimH - top * k) / 2;
    const X = (u: number) => cx0 + cw / 2 + (u - mid) * k, Y = (v: number) => cy0 + ch - dimH - spare - (v - datum) * k;
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(cx0 + 1, cy0 + 1, cw - 2, ch - 2);
    doc.setTextColor(20); doc.setFontSize(10);
    doc.text(`${NAMES[compass(s, g.facing)]} ELEVATION${s === front ? " (FRONT)" : ""}`, cx0 + 5, cy0 + 7);
    doc.setFontSize(7); doc.setTextColor(120);
    doc.text(`Plan side ${s}  |  NOT TO SCALE`, cx0 + cw - 5, cy0 + 7, { align: "right" });

    const gy = Y(datum), gx0 = X(e.u0) - 8, gx1 = X(e.u1) + 8;
    doc.setDrawColor(40); doc.setLineWidth(0.5); doc.line(gx0, gy, gx1, gy);
    doc.setLineWidth(0.15);
    for (let x = gx0; x < gx1 - 2; x += 3) doc.line(x + 2, gy, x, gy + 2);

    for (const f of faces) {
      const c = COLOUR(f.kind), line = shade(c, 0.55);
      if (f.kind === "canopy" || f.kind === "porch") {
        poly(doc, [[X(f.u0), Y(f.v0)], [X(f.u1), Y(f.v0)], [X(f.u1), Y(f.v1)], [X(f.u0), Y(f.v1)]], c, c, 0.05);
        doc.setDrawColor(line[0], line[1], line[2]); doc.setLineWidth(0.12);
        doc.line(X(f.u0), Y(f.v0), X(f.u1), Y(f.v0)); doc.line(X(f.u0), Y(f.v1), X(f.u1), Y(f.v1));
      } else {
        poly(doc, [[X(f.u0), Y(f.v0)], [X(f.u1), Y(f.v0)], [X(f.u1), Y(f.v1)], [X(f.u0), Y(f.v1)]], c, line);
      }
    }
    doc.setDrawColor(40); doc.setLineWidth(0.5); doc.line(gx0, gy, gx1, gy);

    const dy = gy + 8, tick = (x: number, y: number, vert: boolean) => (vert ? doc.line(x - 1.5, y, x + 1.5, y) : doc.line(x, y - 1.5, x, y + 1.5));
    doc.setDrawColor(90); doc.setLineWidth(0.2);
    doc.line(X(e.u0), dy, X(e.u1), dy); tick(X(e.u0), dy, false); tick(X(e.u1), dy, false);
    doc.setFontSize(7.5); doc.setTextColor(60);
    doc.text(`${lenText(e.u1 - e.u0, unitOf(g))} overall`, X(mid), dy + 4, { align: "center" });
    const vx = X(e.u0) - 8, v0 = Y(0), v1 = Y(o.wallH);
    doc.line(vx, v0, vx, v1); tick(vx, v0, true); tick(vx, v1, true);
    doc.text(lenText(o.wallH, unitOf(g)), vx - 2, (v0 + v1) / 2, { angle: 90, align: "center" });
    doc.setFontSize(6.5); doc.setTextColor(120);
    doc.text("FFL ±0.00", X(e.u1) + 9, v0 + 1);
  });
}

function turnToFront(boxes: Box[], front: Side): Box[] {
  if (front === "S") return boxes;
  return boxes.map((b) => {
    if (front === "E") return { ...b, cx: -b.cz, cz: b.cx, sx: b.sz, sz: b.sx };
    if (front === "N") return { ...b, cx: -b.cx, cz: -b.cz };
    return { ...b, cx: b.cz, cz: -b.cx, sx: b.sz, sz: b.sx };
  });
}

function backToFront(bs: Box[]): number[] {
  const n = bs.length, E = 1e-6;
  const lo = bs.map((b) => [b.cx - b.sx / 2, b.cy - b.sy / 2, b.cz - b.sz / 2]);
  const hi = bs.map((b) => [b.cx + b.sx / 2, b.cy + b.sy / 2, b.cz + b.sz / 2]);
  const behind = (a: number, c: number) => hi[a][0] <= lo[c][0] + E || hi[a][1] <= lo[c][1] + E || hi[a][2] <= lo[c][2] + E;
  const before: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const ij = behind(i, j), ji = behind(j, i);
    if (ij && !ji) before[j].push(i); else if (ji && !ij) before[i].push(j);
  }
  const seed = [...Array(n).keys()].sort((a, c) => (bs[a].cx + bs[a].cz + bs[a].cy * 0.01) - (bs[c].cx + bs[c].cz + bs[c].cy * 0.01));
  const state = new Uint8Array(n), out: number[] = [];
  const visit = (k: number) => { if (state[k]) return; state[k] = 1; for (const p of before[k]) visit(p); out.push(k); };
  seed.forEach(visit);
  return out;
}

export function drawIsometric(doc: jsPDF, g: PlanGeometry, area: Area): { front: Side; right: Side } {
  const front = frontSide(g);
  const right: Side = ({ S: "E", E: "N", N: "W", W: "S" } as Record<Side, Side>)[front];
  const bs = turnToFront(viewBoxes(g), front);
  const C = Math.cos(Math.PI / 6), Sn = 0.5;
  const P = (x: number, y: number, z: number): [number, number] => [(x - z) * C, (x + z) * Sn - y];

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const b of bs) for (const x of [b.cx - b.sx / 2, b.cx + b.sx / 2]) for (const y of [b.cy - b.sy / 2, b.cy + b.sy / 2]) for (const z of [b.cz - b.sz / 2, b.cz + b.sz / 2]) {
    const [px, py] = P(x, y, z);
    minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  const padT = 12, k = Math.min(area.w / (maxX - minX), (area.h - padT) / (maxY - minY)) * 0.96;
  const ox = area.x + area.w / 2 - ((minX + maxX) / 2) * k, oy = area.y + padT + (area.h - padT) / 2 - ((minY + maxY) / 2) * k;
  const T = (x: number, y: number, z: number): [number, number] => { const [px, py] = P(x, y, z); return [ox + px * k, oy + py * k]; };

  doc.setTextColor(20); doc.setFontSize(10);
  doc.text("ISOMETRIC VIEW", area.x + 5, area.y + 7);
  doc.setFontSize(7); doc.setTextColor(120);
  doc.text(`${NAMES[compass(front, g.facing)]} (front) and ${NAMES[compass(right, g.facing)]} faces  |  NOT TO SCALE`, area.x + area.w - 5, area.y + 7, { align: "right" });

  for (const i of backToFront(bs)) {
    const b = bs[i], c = COLOUR(b.kind);
    const x0 = b.cx - b.sx / 2, x1 = b.cx + b.sx / 2, y0 = b.cy - b.sy / 2, y1 = b.cy + b.sy / 2, z0 = b.cz - b.sz / 2, z1 = b.cz + b.sz / 2;
    const line = shade(c, 0.5);
    poly(doc, [T(x0, y1, z0), T(x1, y1, z0), T(x1, y1, z1), T(x0, y1, z1)], shade(c, 1.0), line);
    poly(doc, [T(x0, y0, z1), T(x1, y0, z1), T(x1, y1, z1), T(x0, y1, z1)], shade(c, 0.84), line);
    poly(doc, [T(x1, y0, z0), T(x1, y0, z1), T(x1, y1, z1), T(x1, y1, z0)], shade(c, 0.7), line);
  }
  return { front, right };
}

export function drawRenderedElevations(doc: jsPDF, g: PlanGeometry, area: Area, views: RenderedViews) {
  const front = frontSide(g), ring: Side[] = ["N", "E", "S", "W"], at = ring.indexOf(front);
  const sides = [0, 1, 2, 3].map((i) => ring[(at + i) % 4]);
  const cw = area.w / 2, ch = area.h / 2, labelH = 11, dimH = 14;

  sides.forEach((s, i) => {
    const v = views.elev[s];
    const cx0 = area.x + (i % 2) * cw, cy0 = area.y + Math.floor(i / 2) * ch;
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(cx0 + 1, cy0 + 1, cw - 2, ch - 2);
    doc.setTextColor(20); doc.setFontSize(10);
    doc.text(`${NAMES[compass(s, g.facing)]} ELEVATION${s === front ? " (FRONT)" : ""}`, cx0 + 5, cy0 + 7);
    doc.setFontSize(7); doc.setTextColor(120);
    doc.text(`Plan side ${s}  |  NOT TO SCALE`, cx0 + cw - 5, cy0 + 7, { align: "right" });
    if (!v) return;

    const ih = ch - labelH - dimH - 2, iw = Math.min(cw - 8, ih * (v.w / v.h)), ihh = iw * (v.h / v.w);
    const ix = cx0 + (cw - iw) / 2, iy = cy0 + labelH + 1;
    doc.addImage(v.img, "JPEG", ix, iy, iw, ihh, undefined, "FAST");
    doc.setDrawColor(215); doc.setLineWidth(0.15); doc.rect(ix, iy, iw, ihh);

    const X = (f: number) => ix + f * iw, Y = (f: number) => iy + f * ihh;
    const tick = (x: number, y: number, vert: boolean) => (vert ? doc.line(x - 1.5, y, x + 1.5, y) : doc.line(x, y - 1.5, x, y + 1.5));
    const dy = iy + ihh + 5;
    doc.setDrawColor(90); doc.setLineWidth(0.2);
    doc.line(X(v.x0), dy, X(v.x1), dy); tick(X(v.x0), dy, false); tick(X(v.x1), dy, false);
    doc.setFontSize(7.5); doc.setTextColor(60);
    doc.text(`${lenText(v.widthM, unitOf(g))} overall`, (X(v.x0) + X(v.x1)) / 2, dy + 4, { align: "center" });

    doc.setFontSize(7); doc.setTextColor(60); doc.setDrawColor(90);
    const vx = ix - 5;
    doc.line(vx, Y(v.floorAt), vx, Y(v.eaveAt)); tick(vx, Y(v.floorAt), true); tick(vx, Y(v.eaveAt), true);
    doc.text(lenText(v.wallM, unitOf(g)), vx - 1.5, (Y(v.floorAt) + Y(v.eaveAt)) / 2, { angle: 90, align: "center" });
    const rx = ix + iw + 5;
    doc.line(rx, Y(v.ground), rx, Y(v.topAt)); tick(rx, Y(v.ground), true); tick(rx, Y(v.topAt), true);
    doc.text(`${lenText(v.heightM, unitOf(g))} to ridge`, rx + 3.2, (Y(v.ground) + Y(v.topAt)) / 2, { angle: 90, align: "center" });
    doc.setFontSize(6.5); doc.setTextColor(120);
    doc.text("FFL ±0.00", vx + 1, Y(v.floorAt) + 3.5, { align: "right" });
  });
}

export function drawRenderedIsometric(doc: jsPDF, g: PlanGeometry, area: Area, views: RenderedViews): { front: Side; right: Side } {
  const front = frontSide(g);
  const right: Side = ({ S: "E", E: "N", N: "W", W: "S" } as Record<Side, Side>)[front];
  doc.setTextColor(20); doc.setFontSize(10);
  doc.text("ISOMETRIC VIEW", area.x + 5, area.y + 7);
  doc.setFontSize(7); doc.setTextColor(120);
  let caption = `${NAMES[compass(front, g.facing)]} (front) and ${NAMES[compass(right, g.facing)]} faces  |  NOT TO SCALE`;
  if (typeof views.iso.yaw === "number") {
    const sn = Math.sin(views.iso.yaw), cs = Math.cos(views.iso.yaw);
    const nsFace: Side = cs >= 0 ? "S" : "N", ewFace: Side = sn >= 0 ? "E" : "W";
    const [a, b] = Math.abs(cs) >= Math.abs(sn) ? [nsFace, ewFace] : [ewFace, nsFace];
    const tag = (x: Side) => `${NAMES[compass(x, g.facing)]}${x === front ? " (front)" : ""}`;
    caption = `${tag(a)} and ${tag(b)} faces  |  NOT TO SCALE`;
  }
  doc.text(caption, area.x + area.w - 5, area.y + 7, { align: "right" });
  const v = views.iso, top = 11, aw = area.w, ah = area.h - top;
  const k = Math.min(aw / v.w, ah / v.h), w = v.w * k, h = v.h * k;
  doc.addImage(v.img, "JPEG", area.x + (aw - w) / 2, area.y + top + (ah - h) / 2, w, h, undefined, "FAST");
  return { front, right };
}
