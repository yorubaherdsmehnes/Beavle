import type { PlanGeometry, PlanOpening, PlanRoom, Side } from "@/types/plan";
import { describeOpening, EXT_WALL, isOpenPlan, planBounds, roomsAdjacent, sideFrame } from "./geometry";
import { buildSchedule, type OpeningRow } from "./schedule";
import { FT_PER_M, unitOf, type Unit } from "./units";

/**
 * Detailed construction drawing, built once from the plan geometry and drawn by several writers
 * (SVG for the Detail tab / PDF sheet / SVG export, DXF in dxf.ts). Everything is in metres, plan coordinates, y down.
 *
 * Wall model (same as the editor): room rectangles are CLEAR internal faces. An external wall is EXT_WALL (225 mm) thick and sits
 * outside the room edge; an internal wall fills the gap between two adjacent rooms, at least INT_WALL (150 mm).
 * Walls between open-plan rooms are left out. Columns sit on the grid where wall centre lines meet.
 */
export const INT_WALL = 0.15;
export const COL_SIZE = EXT_WALL;

export const DETAIL_LAYERS = {
  extWall: { name: "A-WALL-EXT", aci: 7, cad: "#ffffff", print: "#111111", w: 0.04 },
  intWall: { name: "A-WALL-INT", aci: 8, cad: "#c9c9c9", print: "#444444", w: 0.025 },
  wallFill: { name: "A-WALL-PATT", aci: 8, cad: "#ffffff", print: "#000000", w: 0 },
  cols: { name: "A-COLS", aci: 1, cad: "#ff2b2b", print: "#d40000", w: 0 },
  grid: { name: "A-GRID", aci: 1, cad: "#ff2b2b", print: "#d40000", w: 0.012 },
  gridTag: { name: "A-GRID-IDEN", aci: 7, cad: "#ffffff", print: "#111111", w: 0.02 },
  dims: { name: "A-ANNO-DIMS", aci: 1, cad: "#ff2b2b", print: "#d40000", w: 0.012 },
  doors: { name: "A-DOOR", aci: 2, cad: "#f4f4f4", print: "#222222", w: 0.02 },
  wins: { name: "A-GLAZ", aci: 4, cad: "#4fd1ff", print: "#1f78b4", w: 0.015 },
  tags: { name: "A-ANNO-TAGS", aci: 30, cad: "#ff9f1a", print: "#c26a00", w: 0.015 },
  labels: { name: "A-ANNO-TEXT", aci: 7, cad: "#ffffff", print: "#111111", w: 0 },
  furn: { name: "A-FURN", aci: 8, cad: "#8a8a8a", print: "#8a8a8a", w: 0.01 },
  porch: { name: "A-AREA-PORCH", aci: 6, cad: "#d28bff", print: "#8a7a5a", w: 0.03 },
  sect: { name: "A-ANNO-SECT", aci: 1, cad: "#ff2b2b", print: "#d40000", w: 0.02 },
  note: { name: "A-ANNO-NOTE", aci: 2, cad: "#ffd84d", print: "#555555", w: 0 },
  elevOut: { name: "A-ELEV-OTLN", aci: 7, cad: "#ffffff", print: "#111111", w: 0.035 },
  elevDet: { name: "A-ELEV-DETL", aci: 8, cad: "#b8b8b8", print: "#555555", w: 0.015 },
  ground: { name: "A-ELEV-GRND", aci: 3, cad: "#6be37a", print: "#2d7a3a", w: 0.05 },
  level: { name: "A-ANNO-LEVL", aci: 3, cad: "#6be37a", print: "#2d7a3a", w: 0.015 },
  roofEave: { name: "A-ROOF-EAVE", aci: 7, cad: "#ffffff", print: "#111111", w: 0.04 },
  roofRidge: { name: "A-ROOF-RIDG", aci: 2, cad: "#ffd84d", print: "#8a5a00", w: 0.035 },
  roofValley: { name: "A-ROOF-VALY", aci: 4, cad: "#4fd1ff", print: "#1f78b4", w: 0.025 },
  roofHid: { name: "A-ROOF-HIDD", aci: 8, cad: "#8a8a8a", print: "#777777", w: 0.015 },
  roofFall: { name: "A-ROOF-FALL", aci: 3, cad: "#6be37a", print: "#2d7a3a", w: 0.015 },
  cutFill: { name: "A-SECT-PATT", aci: 7, cad: "#ffffff", print: "#000000", w: 0 },
  cutLine: { name: "A-SECT-CUT", aci: 7, cad: "#ffffff", print: "#000000", w: 0.045 },
  beyond: { name: "A-SECT-BEYD", aci: 8, cad: "#9a9a9a", print: "#666666", w: 0.015 },
  roofTile: { name: "A-ROOF-TILE", aci: 1, cad: "#ff3b30", print: "#c0392b", w: 0.008 },
  roofCover: { name: "A-ROOF-COVR", aci: 1, cad: "#ff2b2b", print: "#b03a2e", w: 0.02 },
  frame: { name: "A-ANNO-TTLB", aci: 8, cad: "#555555", print: "#999999", w: 0.02 },
} as const;
export type DetailLayer = keyof typeof DETAIL_LAYERS;

type P = [number, number];
export type Prim =
  | { k: "line"; l: DetailLayer; a: P; b: P }
  | { k: "poly"; l: DetailLayer; pts: P[]; closed?: boolean; fill?: boolean; alpha?: number }
  | { k: "circle"; l: DetailLayer; c: P; r: number }
  /** Arc from `from` to `to` around `c`; `sweep` is the SVG sweep flag (1 = clockwise on screen, y down). */
  | { k: "arc"; l: DetailLayer; c: P; r: number; from: P; to: P; sweep: 0 | 1 }
  /** `rot` 90 reads bottom to top. `h` is the text height in metres. */
  | { k: "text"; l: DetailLayer; p: P; h: number; s: string; a?: "l" | "c" | "r"; rot?: 0 | 90; bold?: boolean };

export interface GridLine { label: string; axis: "x" | "y"; at: number }
export interface WallSummary { kind: "external" | "internal"; thicknessM: number; lengthM: number }
export interface DetailModel {
  prims: Prim[];
  grids: GridLine[];
  walls: WallSummary[];
  columns: P[];
  /** Section plane positions: A = y of the horizontal cut, B = x of the vertical cut (metres). */
  cuts: { A: number; B: number };
  /** Everything the drawing covers, with room for bubbles and section markers (metres). */
  view: { x0: number; y0: number; x1: number; y1: number };
  /** Outer face of the walls and porch. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  unit: Unit;
  title: string;
  subtitle: string;
}

export interface DetailOptions { fixtures?: boolean; roomDims?: boolean; title?: string }

export interface Rect { x0: number; y0: number; x1: number; y1: number; ext: boolean }
export const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
const inR = (r: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

/** Length text: millimetres, or feet and inches when the editor is set to ft. */
export function dimText(m: number, unit: Unit = "m"): string {
  if (unit === "ft") {
    const inches = Math.round(m * FT_PER_M * 12);
    return `${Math.floor(inches / 12)}'-${inches % 12}"`;
  }
  return String(Math.round(m * 1000));
}

/* ------------------------------ walls ------------------------------ */

function uncovered(len: number, covered: [number, number][]): [number, number][] {
  const c = covered.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out: [number, number][] = [];
  let at = 0;
  for (const [a, b] of c) { if (a > at + 1e-6) out.push([at, Math.min(a, len)]); at = Math.max(at, b); }
  if (at < len - 1e-6) out.push([at, len]);
  return out;
}

/** Wall rectangles: external strips around every uncovered room side, internal walls in the gaps between rooms. */
export function wallRects(g: PlanGeometry): Rect[] {
  const rects: Rect[] = [];
  const T = EXT_WALL;
  for (const r of g.rooms) {
    for (const s of ["N", "E", "S", "W"] as Side[]) {
      const f = sideFrame(r, s);
      const covered: [number, number][] = [];
      for (const q of g.rooms) {
        if (q === r || !roomsAdjacent(r, q)) continue;
        // Which side of r does q touch? Its facing edge must sit on the outward side of this wall, within 0.3 m.
        const out = s === "N" ? r.y - (q.y + q.h) : s === "S" ? q.y - (r.y + r.h) : s === "W" ? r.x - (q.x + q.w) : q.x - (r.x + r.w);
        if (out < -1e-6 || out > 0.3) continue;
        const a = f.tx ? Math.max(r.x, q.x) - r.x : Math.max(r.y, q.y) - r.y;
        const b = f.tx ? Math.min(r.x + r.w, q.x + q.w) - r.x : Math.min(r.y + r.h, q.y + q.h) - r.y;
        if (b - a > 0.3) covered.push([a, b]);
      }
      for (const [a0, b0] of uncovered(f.len, covered)) {
        const a = a0 <= 1e-6 ? a0 - T : a0, b = b0 >= f.len - 1e-6 ? b0 + T : b0;
        const px = (u: number, v: number): P => [f.x + f.tx * u - f.nx * v, f.y + f.ty * u - f.ny * v];
        const p = px(a, 0), q = px(b, T);
        rects.push({ x0: Math.min(p[0], q[0]), y0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), y1: Math.max(p[1], q[1]), ext: true });
      }
    }
  }
  for (let i = 0; i < g.rooms.length; i++) for (let j = i + 1; j < g.rooms.length; j++) {
    const a = g.rooms[i], b = g.rooms[j];
    if (!roomsAdjacent(a, b) || isOpenPlan(g, a, b)) continue;
    const gx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
    if (gx < -0.3) { // stacked: horizontal wall
      const top = a.y < b.y ? a : b, bot = top === a ? b : a;
      let y0 = top.y + top.h, y1 = bot.y;
      if (y1 - y0 < INT_WALL) { const m = (y0 + y1) / 2; y0 = m - INT_WALL / 2; y1 = m + INT_WALL / 2; }
      rects.push({ x0: Math.max(a.x, b.x) - T, x1: Math.min(a.x + a.w, b.x + b.w) + T, y0, y1, ext: false });
    } else if (gy < -0.3) { // side by side: vertical wall
      const lf = a.x < b.x ? a : b, rt = lf === a ? b : a;
      let x0 = lf.x + lf.w, x1 = rt.x;
      if (x1 - x0 < INT_WALL) { const m = (x0 + x1) / 2; x0 = m - INT_WALL / 2; x1 = m + INT_WALL / 2; }
      rects.push({ x0, x1, y0: Math.max(a.y, b.y) - T, y1: Math.min(a.y + a.h, b.y + b.h) + T, ext: false });
    }
  }
  return rects;
}

/** Wall thickness band of an opening, measured outward from its room edge: [lo, hi]. */
export function wallSpan(info: NonNullable<ReturnType<typeof describeOpening>>, side: Side): [number, number] {
  if (!info.other) return [0, EXT_WALL];
  const r = info.room, q = info.other;
  const gap = Math.max(0, side === "N" ? r.y - (q.y + q.h) : side === "S" ? q.y - (r.y + r.h) : side === "W" ? r.x - (q.x + q.w) : q.x - (r.x + r.w));
  return gap >= INT_WALL ? [0, gap] : [-(INT_WALL - gap) / 2, gap + (INT_WALL - gap) / 2];
}

/** Where the A-A (horizontal, looks north) and B-B (vertical, looks east) section planes pass. Chosen to cross rooms and openings and to avoid running along a wall. */
export function sectionCuts(g: PlanGeometry, rects: Rect[] = wallRects(g)): { A: number; B: number } {
  const rx0 = Math.min(...g.rooms.map((r) => r.x)), rx1 = Math.max(...g.rooms.map((r) => r.x + r.w));
  const ry0 = Math.min(...g.rooms.map((r) => r.y)), ry1 = Math.max(...g.rooms.map((r) => r.y + r.h));
  const infos = [...g.doors, ...g.wins].map((d) => describeOpening(g, d)).filter((i): i is NonNullable<typeof i> => !!i && !i.openPlan);
  const best = (lo: number, hi: number, horizontal: boolean) => {
    const mid = (lo + hi) / 2;
    let bc = mid, bs = -1e9;
    for (let c = lo + (hi - lo) * 0.2; c <= hi - (hi - lo) * 0.2; c += 0.05) {
      let sc = -Math.abs(c - mid) * 1.5;
      for (const r of rects) {
        const inY = c > r.y0 + 0.01 && c < r.y1 - 0.01, inX = c > r.x0 + 0.01 && c < r.x1 - 0.01;
        const w = r.x1 - r.x0, h = r.y1 - r.y0;
        if (horizontal ? inY && w > h : inX && h > w) sc -= 100;
      }
      for (const i of infos) {
        const vertical = i.seg[0] === i.seg[2];
        if (horizontal === vertical) { const a = horizontal ? Math.min(i.seg[1], i.seg[3]) : Math.min(i.seg[0], i.seg[2]), b = a + i.w; if (c > a + 0.05 && c < b - 0.05) sc += 3; }
      }
      for (const r of g.rooms) if (horizontal ? c > r.y && c < r.y + r.h : c > r.x && c < r.x + r.w) sc += 1;
      if (sc > bs) { bs = sc; bc = c; }
    }
    return bc;
  };
  return { A: best(ry0, ry1, true), B: best(rx0, rx1, false) };
}

/* ------------------------- occupancy grid -------------------------- */

class Occ {
  xs: number[]; ys: number[]; cell: Uint8Array; nx: number; ny: number;
  constructor(rects: Rect[], rooms: PlanRoom[], cuts: Rect[]) {
    const ux = new Set<number>(), uy = new Set<number>();
    for (const r of [...rects, ...cuts]) { ux.add(r4(r.x0)); ux.add(r4(r.x1)); uy.add(r4(r.y0)); uy.add(r4(r.y1)); }
    for (const r of rooms) { ux.add(r4(r.x)); ux.add(r4(r.x + r.w)); uy.add(r4(r.y)); uy.add(r4(r.y + r.h)); }
    this.xs = [...ux].sort((a, b) => a - b); this.ys = [...uy].sort((a, b) => a - b);
    this.nx = Math.max(0, this.xs.length - 1); this.ny = Math.max(0, this.ys.length - 1);
    this.cell = new Uint8Array(this.nx * this.ny);
    const rr = rooms.map((r) => ({ x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h }));
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) {
      const cx = (this.xs[i] + this.xs[i + 1]) / 2, cy = (this.ys[j] + this.ys[j + 1]) / 2;
      if (rr.some((q) => inR(q, cx, cy)) || cuts.some((q) => inR(q, cx, cy))) continue;
      let kind = 0;
      for (const w of rects) if (inR(w, cx, cy)) { if (w.ext) { kind = 1; break; } kind = 2; }
      this.cell[i * this.ny + j] = kind;
    }
  }
  at(i: number, j: number) { return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? 0 : this.cell[i * this.ny + j]; }
  /** Occupancy at a point (0 empty, 1 external wall, 2 internal wall). */
  probe(x: number, y: number) {
    const f = (a: number[], v: number) => { let lo = 0, hi = a.length - 2; if (v < a[0] || v > a[a.length - 1]) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
    return this.at(f(this.xs, x), f(this.ys, y));
  }
}

function cluster(vals: number[], tol = 0.06): number[] {
  const s = [...vals].sort((a, b) => a - b), out: number[][] = [];
  for (const v of s) { const l = out[out.length - 1]; if (l && v - l[l.length - 1] <= tol) l.push(v); else out.push([v]); }
  return out.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

const letters = (n: number) => (n < 26 ? String.fromCharCode(65 + n) : String.fromCharCode(64 + Math.floor(n / 26)) + String.fromCharCode(65 + (n % 26)));

/* ------------------------------ fixtures --------------------------- */

/**
 * Furniture and sanitary fittings for the working drawing.
 *
 * Each piece is placed by search, not pinned to one wall: every candidate position is scored, and anything that
 * lands on a door (leaf swing + landing), on the straight lanes people walk between doors, or on an open-plan edge
 * is rejected. Windows are a soft penalty (a piece can stand below one if there is no better place). Pieces also
 * keep clear of each other.
 */
interface Box { x0: number; y0: number; x1: number; y1: number }
interface Port { x: number; y: number; nx: number; ny: number; w: number; side: Side }
interface Zones { hard: Box[]; soft: Box[]; ports: Port[]; lanes: Box[] }

const SIDES: Side[] = ["N", "E", "S", "W"];
const FIX_BIG = 1000;
const bboxOf = (pts: P[]): Box => ({ x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) });
const hitBox = (a: Box, b: Box) => a.x0 < b.x1 - 1e-3 && a.x1 > b.x0 + 1e-3 && a.y0 < b.y1 - 1e-3 && a.y1 > b.y0 + 1e-3;
const areaBox = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const inRoom = (r: PlanRoom, b: Box) => b.x0 >= r.x - 1e-6 && b.y0 >= r.y - 1e-6 && b.x1 <= r.x + r.w + 1e-6 && b.y1 <= r.y + r.h + 1e-6;

/** Wall-relative rectangle: u along the wall from its start, v out from the wall into the room. */
function wallBox(r: PlanRoom, s: Side, u0: number, u1: number, v0: number, v1: number): Box {
  const f = sideFrame(r, s);
  const p = (u: number, v: number): P => [f.x + f.tx * u + f.nx * v, f.y + f.ty * u + f.ny * v];
  return bboxOf([p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)]);
}

/** Where an opening of the plan meets room `r`: on one of r's own walls, or on the neighbour's wall that faces r. */
function openingOn(g: PlanGeometry, r: PlanRoom, d: PlanOpening) {
  const info = describeOpening(g, d);
  if (!info || info.openPlan) return null;
  if (info.room === r) return { side: d.s, u0: info.o, u1: info.o + info.w, swingsIn: !d.f, info };
  if (info.other !== r) return null;
  const mx = (info.seg[0] + info.seg[2]) / 2, my = (info.seg[1] + info.seg[3]) / 2;
  let best: { side: Side; dist: number; f: ReturnType<typeof sideFrame> } | null = null;
  for (const s of SIDES) {
    const f = sideFrame(r, s);
    const along = (mx - f.x) * f.tx + (my - f.y) * f.ty, dist = (mx - f.x) * f.nx + (my - f.y) * f.ny;
    if (along < -0.05 || along > f.len + 0.05 || dist > 0.05 || dist < -0.45) continue;
    if (!best || Math.abs(dist) < Math.abs(best.dist)) best = { side: s, dist, f };
  }
  if (!best) return null;
  const f = best.f;
  const ua = (info.seg[0] - f.x) * f.tx + (info.seg[1] - f.y) * f.ty, ub = (info.seg[2] - f.x) * f.tx + (info.seg[3] - f.y) * f.ty;
  return { side: best.side, u0: Math.min(ua, ub), u1: Math.max(ua, ub), swingsIn: !!d.f, info };
}

/** No-go areas inside a room: door swings and landings, walking lanes, open-plan edges (hard); windows (soft). */
function roomZones(g: PlanGeometry, r: PlanRoom): Zones {
  const z: Zones = { hard: [], soft: [], ports: [], lanes: [] };
  for (const d of g.doors) {
    const o = openingOn(g, r, d);
    if (!o) continue;
    const w = o.u1 - o.u0, depth = o.swingsIn ? w + 0.45 : 0.8; // leaf sweep + landing, or just the landing when it swings away
    z.hard.push(wallBox(r, o.side, o.u0 - 0.1, o.u1 + 0.1, 0, depth));
    const f = sideFrame(r, o.side), uc = (o.u0 + o.u1) / 2;
    z.ports.push({ x: f.x + f.tx * uc, y: f.y + f.ty * uc, nx: f.nx, ny: f.ny, w, side: o.side });
  }
  for (const d of g.wins) {
    const o = openingOn(g, r, d);
    if (o) z.soft.push(wallBox(r, o.side, o.u0 - 0.05, o.u1 + 0.05, 0, 0.45));
  }
  // Open-plan edges (living <-> dining): the boundary is a walkway, not a wall.
  for (const q of g.rooms) {
    if (q === r || !roomsAdjacent(r, q) || !isOpenPlan(g, r, q)) continue;
    for (const s of SIDES) {
      const f = sideFrame(r, s);
      const out = s === "N" ? r.y - (q.y + q.h) : s === "S" ? q.y - (r.y + r.h) : s === "W" ? r.x - (q.x + q.w) : q.x - (r.x + r.w);
      if (out < -1e-6 || out > 0.3) continue;
      const a = f.tx ? Math.max(r.x, q.x) - r.x : Math.max(r.y, q.y) - r.y, b = f.tx ? Math.min(r.x + r.w, q.x + q.w) - r.x : Math.min(r.y + r.h, q.y + q.h) - r.y;
      if (b - a <= 0.3) continue;
      z.hard.push(wallBox(r, s, a, b, 0, 0.5));
      const uc = (a + b) / 2;
      z.ports.push({ x: f.x + f.tx * uc, y: f.y + f.ty * uc, nx: f.nx, ny: f.ny, w: Math.min(0.9, b - a), side: s });
    }
  }
  // Walking lanes. Two doors facing each other on one line: a straight lane. Three or more ways in: a lane from each to the middle.
  const clip = (b: Box): Box => ({ x0: Math.max(b.x0, r.x), y0: Math.max(b.y0, r.y), x1: Math.min(b.x1, r.x + r.w), y1: Math.min(b.y1, r.y + r.h) });
  const seg = (ax: number, ay: number, bx: number, by: number, lw: number) => z.lanes.push(clip({ x0: Math.min(ax, bx) - lw / 2, y0: Math.min(ay, by) - lw / 2, x1: Math.max(ax, bx) + lw / 2, y1: Math.max(ay, by) + lw / 2 }));
  const ps = z.ports;
  if (ps.length === 2) {
    const [a, b] = ps;
    const vertical = a.nx === 0 && b.nx === 0 && a.ny === -b.ny, horizontal = a.ny === 0 && b.ny === 0 && a.nx === -b.nx;
    if (vertical || horizontal) {
      const lo = Math.max((vertical ? a.x : a.y) - a.w / 2, (vertical ? b.x : b.y) - b.w / 2), hi = Math.min((vertical ? a.x : a.y) + a.w / 2, (vertical ? b.x : b.y) + b.w / 2);
      if (hi - lo >= 0.5 * Math.min(a.w, b.w)) { // aligned (a straight lane); also covers doors shifted a little
        if (vertical) z.lanes.push(clip({ x0: lo, x1: hi, y0: r.y, y1: r.y + r.h })); else z.lanes.push(clip({ x0: r.x, x1: r.x + r.w, y0: lo, y1: hi }));
      }
    }
  } else if (ps.length >= 3) {
    const hx = r.x + r.w / 2, hy = r.y + r.h / 2, lw = 0.8;
    for (const p of ps) {
      if (p.nx === 0) { seg(p.x, p.y, p.x, hy, lw); seg(p.x, hy, hx, hy, lw); } else { seg(p.x, p.y, hx, p.y, lw); seg(hx, p.y, hx, hy, lw); }
    }
  }
  z.hard.push(...z.lanes);
  return z;
}

interface Placed { s: Side; u: number; b: Box; sc: number }

function fixtures(g: PlanGeometry, out: Prim[]) {
  const poly = (pts: P[]) => out.push({ k: "poly", l: "furn", pts, closed: true });
  const polyB = (b: Box) => poly([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]);
  for (const r of g.rooms) {
    const Z = roomZones(g, r), placed: Box[] = [], t = r.type;
    const W = (s: Side, u0: number, u1: number, v0: number, v1: number) => wallBox(r, s, u0, u1, v0, v1);
    const L = (s: Side) => sideFrame(r, s).len;
    const depthOf = (s: Side) => (s === "N" || s === "S" ? r.h : r.w);
    /** Collision score of a footprint: doors/lanes/open edges and other pieces are barred, windows cost a little. */
    const pen = (b: Box, o: { winOk?: boolean; soft?: number } = {}) => {
      if (!inRoom(r, b)) return Infinity;
      let p = 0;
      for (const h of Z.hard) if (hitBox(b, h)) p += FIX_BIG + FIX_BIG * areaBox(b, h);
      for (const q of placed) if (hitBox(b, q)) p += FIX_BIG + FIX_BIG * areaBox(b, q);
      if (!o.winOk) for (const w of Z.soft) p += (o.soft ?? 80) * areaBox(b, w);
      return p;
    };
    /** Best (side, offset) for a piece `len` along the wall and `dep` deep. `extra` adds preferences (lower is better). */
    const search = (len: number, dep: number, extra: (s: Side, u: number, b: Box) => number, sides: Side[] = SIDES, step = 0.05): Placed | null => {
      let best: Placed | null = null;
      for (const s of sides) {
        const Ls = L(s);
        if (len > Ls + 1e-6) continue;
        const n = Math.floor((Ls - len) / step + 1e-6);
        for (let k = 0; k <= n + 1; k++) {
          const u = k > n ? Ls - len : k * step;
          const b = W(s, u, u + len, 0, dep), sc = pen(b) + extra(s, u, b);
          if (Number.isFinite(sc) && (!best || sc < best.sc - 1e-9)) best = { s, u, b, sc };
        }
      }
      return best;
    };
    const free = (b: Box) => pen(b, { winOk: true }) < FIX_BIG;

    /* ---- kitchen: counter runs along the free wall stretches, on the side the walking lane leaves clear ---- */
    const kitchen = () => {
      if (Math.max(r.w, r.h) < 2) return;
      const CD = 0.62;
      const runsFor = (hard: Box[]) => {
        const runs: { s: Side; a: number; b: number; box: Box }[] = [];
        const extra: Box[] = [];
        for (let pass = 0; pass < 2; pass++) {
          let best: { s: Side; a: number; b: number; score: number } | null = null;
          for (const s of SIDES) {
            const Ls = L(s), strip = W(s, 0, Ls, 0.02, CD);
            const f = sideFrame(r, s);
            const blocked: [number, number][] = [];
            for (const h of [...hard, ...extra]) {
              if (!hitBox(strip, h)) continue;
              const a = f.tx ? h.x0 - f.x : h.y0 - f.y, b = f.tx ? h.x1 - f.x : h.y1 - f.y;
              blocked.push([Math.max(0, Math.min(a, b)), Math.min(Ls, Math.max(a, b))]);
            }
            blocked.sort((p, q) => p[0] - q[0]);
            let at = 0;
            const gaps: [number, number][] = [];
            for (const [a, b] of blocked) { if (a > at) gaps.push([at, a]); at = Math.max(at, b); }
            if (at < Ls) gaps.push([at, Ls]);
            for (const [a, b] of gaps) {
              if (b - a < (pass === 0 ? 1.0 : 0.9)) continue;
              const win = Z.soft.some((w) => hitBox(W(s, a, b, 0, 0.5), w));
              const score = (b - a) + (win ? 0.8 : 0);
              if (!best || score > best.score) best = { s, a, b, score };
            }
          }
          if (!best) break;
          const box = W(best.s, best.a, best.b, 0.02, CD);
          runs.push({ s: best.s, a: best.a, b: best.b, box }); extra.push(box);
        }
        return runs;
      };
      // Ladder: avoid doors AND lanes; else doors only; else the longest wall regardless.
      let runs = runsFor(Z.hard);
      if (!runs.length) runs = runsFor(Z.hard.filter((h) => !Z.lanes.includes(h)));
      if (!runs.length) { const s = [...SIDES].sort((a, b) => L(b) - L(a))[0]; runs = [{ s, a: 0.1, b: L(s) - 0.1, box: W(s, 0.1, L(s) - 0.1, 0.02, CD) }]; }
      for (const run of runs) { polyB(run.box); placed.push(run.box); }
      // sink under a window where there is one, hob on another run (or well away on the same one)
      const winU = (run: (typeof runs)[number]) => {
        for (const w of Z.soft) {
          if (!hitBox(W(run.s, run.a, run.b, 0, 0.5), w)) continue;
          const f = sideFrame(r, run.s), a = f.tx ? w.x0 - f.x : w.y0 - f.y, b = f.tx ? w.x1 - f.x : w.y1 - f.y;
          return (Math.max(run.a, Math.min(a, b)) + Math.min(run.b, Math.max(a, b))) / 2;
        }
        return null;
      };
      const sinkRun = runs.find((q) => winU(q) !== null) ?? runs[0];
      const clampU = (run: (typeof runs)[number], u: number, half: number) => Math.max(run.a + half + 0.1, Math.min(run.b - half - 0.1, u));
      const su = clampU(sinkRun, winU(sinkRun) ?? sinkRun.a + (sinkRun.b - sinkRun.a) * 0.35, 0.4);
      if (sinkRun.b - sinkRun.a >= 0.9) polyB(W(sinkRun.s, su - 0.4, su + 0.4, 0.1, 0.52));
      const hobRun = runs.find((q) => q !== sinkRun && q.b - q.a >= 0.9) ?? (sinkRun.b - sinkRun.a >= 1.9 ? sinkRun : null);
      if (hobRun) {
        let hu = hobRun === sinkRun ? (su - sinkRun.a > sinkRun.b - su ? sinkRun.a + 0.6 : sinkRun.b - 0.6) : clampU(hobRun, hobRun.a + (hobRun.b - hobRun.a) * 0.5, 0.35);
        hu = clampU(hobRun, hu, 0.35);
        if (hobRun !== sinkRun || Math.abs(hu - su) >= 0.8) polyB(W(hobRun.s, hu - 0.35, hu + 0.35, 0.1, 0.52));
      }
    };

    /* ---- dining: table with chairs, shifted clear of doors, lanes and the open edge; chairs that cannot fit are left out ---- */
    const dining = () => {
      let best: { tb: Box; chairs: Box[]; sc: number } | null = null;
      const cx0 = r.x + r.w / 2, cy0 = r.y + r.h / 2;
      for (const long of [r.w >= r.h, r.w < r.h]) {
        const tw = long ? 1.7 : 0.9, th = long ? 0.9 : 1.7;
        for (let cx = r.x + tw / 2 + 0.1; cx <= r.x + r.w - tw / 2 - 0.1 + 1e-6; cx += 0.05) {
          for (let cy = r.y + th / 2 + 0.1; cy <= r.y + r.h - th / 2 - 0.1 + 1e-6; cy += 0.05) {
            const tb: Box = { x0: cx - tw / 2, y0: cy - th / 2, x1: cx + tw / 2, y1: cy + th / 2 };
            let sc = pen(tb) + 3 * Math.hypot(cx - cx0, cy - cy0);
            if (sc >= FIX_BIG) continue;
            const chairs: Box[] = [];
            let dropped = 0;
            for (const k of [-1, 0, 1]) for (const sg of [-1, 1]) {
              const c: Box = long
                ? { x0: cx + k * 0.55 - 0.2, x1: cx + k * 0.55 + 0.2, y0: sg < 0 ? tb.y0 - 0.45 : tb.y1 + 0.05, y1: sg < 0 ? tb.y0 - 0.05 : tb.y1 + 0.45 }
                : { y0: cy + k * 0.55 - 0.2, y1: cy + k * 0.55 + 0.2, x0: sg < 0 ? tb.x0 - 0.45 : tb.x1 + 0.05, x1: sg < 0 ? tb.x0 - 0.05 : tb.x1 + 0.45 };
              if (free(c)) chairs.push(c); else dropped++;
            }
            sc += dropped * 12;
            if (!best || sc < best.sc) best = { tb, chairs, sc };
          }
        }
      }
      if (!best) return;
      polyB(best.tb); placed.push(best.tb);
      for (const c of best.chairs) { polyB(c); placed.push(c); }
    };

    if (/bed/.test(t)) {
      const master = /master/.test(t), bw = master && Math.max(r.w, r.h) >= 3 ? 1.8 : 1.5;
      const sides = SIDES.filter((s) => L(s) >= 2.4 && depthOf(s) >= 2.6);
      const best = sides.length ? search(bw, 2.05, (s, u) => {
        let p = 4 * Math.abs(u + bw / 2 - L(s) / 2);                                     // head centred on its wall
        for (const h of Z.hard) if (hitBox(W(s, u, u + bw, 2.05, 2.6), h)) p += 150;    // keep the foot of the bed clear of doors / lanes
        for (const [a, c] of [[u - 0.5, u], [u + bw, u + bw + 0.5]]) { const sb = W(s, a, c, 0.3, 2.05); for (const h of Z.hard) if (hitBox(sb, h)) p += 40; }
        return p;
      }, sides) : null;
      if (best) {
        const { s, u } = best, cu = u + bw / 2;
        polyB(W(s, u, u + bw, 0.05, 2.05)); placed.push(best.b);
        polyB(W(s, cu - bw / 2 + 0.1, cu - 0.05, 0.12, 0.5)); polyB(W(s, cu + 0.05, cu + bw / 2 - 0.1, 0.12, 0.5)); // pillows
        for (const [a, c] of [[u - 0.5, u - 0.05], [u + bw + 0.05, u + bw + 0.5]]) {                            // bedside tables, only where there is room
          const tb = W(s, a, c, 0.05, 0.5);
          if (a >= 0 && c <= L(s) && free(tb)) { polyB(tb); placed.push(tb); }
        }
      }
    } else if (/bath|toilet|wc|ensuite/.test(t)) {
      const long = Math.max(r.w, r.h), short = Math.min(r.w, r.h);
      // shower tray in a corner
      if (long >= 2.4 && short >= 1.6) {
        let best: Placed | null = null;
        for (const s of SIDES) for (const u of [0.05, L(s) - 0.95]) {
          const b = W(s, u, u + 0.9, 0.05, 0.95), sc = pen(b);
          if (Number.isFinite(sc) && (!best || sc < best.sc)) best = { s, u, b, sc };
        }
        if (best && best.sc < FIX_BIG) { polyB(best.b); placed.push(best.b); }
      }
      // WC: cistern + pan against a wall, with its front kept clear of doors
      const wc = search(0.4, 0.66, (s, u) => { let p = 0; for (const h of Z.hard) if (hitBox(W(s, u - 0.1, u + 0.5, 0.66, 1.25), h)) p += 200; return p; }, SIDES.filter((s) => L(s) >= 0.7));
      if (wc && wc.sc < FIX_BIG) {
        polyB(W(wc.s, wc.u, wc.u + 0.4, 0.04, 0.2)); polyB(W(wc.s, wc.u + 0.01, wc.u + 0.39, 0.2, 0.66)); placed.push(wc.b);
        if (long >= 1.6) { // basin
          const bs = search(0.54, 0.44, (s, u) => { let p = 0; for (const h of Z.hard) if (hitBox(W(s, u, u + 0.54, 0.44, 0.85), h)) p += 100; return p; }, SIDES.filter((s) => L(s) >= 0.8));
          if (bs && bs.sc < FIX_BIG) { polyB(W(bs.s, bs.u, bs.u + 0.54, 0.04, 0.44)); placed.push(bs.b); }
        }
      }
    } else if (/kitchen/.test(t)) {
      kitchen();
    } else if (/living/.test(t)) {
      const withTable = (s: Side, u: number) => (depthOf(s) >= 3.4 ? W(s, u + 0.55, u + 1.55, 1.5, 2.0) : null);
      const best = search(2.1, 0.95, (s, u) => {
        let p = 2 * Math.abs(u + 1.05 - L(s) / 2);
        const tb = withTable(s, u);
        if (tb && !free(tb)) p += 25;                                                // the coffee table can drop out if it cannot fit
        for (const h of Z.hard) if (hitBox(W(s, u, u + 2.1, 0.95, 1.4), h)) p += 60;  // keep room to sit down in front of the settee
        return p;
      }, SIDES.filter((s) => L(s) >= 2.6));
      if (best) {
        polyB(W(best.s, best.u, best.u + 2.1, 0.05, 0.95)); placed.push(best.b);
        const tb = withTable(best.s, best.u);
        if (tb && free(tb)) { polyB(tb); placed.push(tb); }
      }
    } else if (/dining/.test(t) && Math.min(r.w, r.h) >= 2.2) {
      dining();
    } else if (/study|office/.test(t)) {
      const best = search(1.4, 0.72, (s, u) => 3 * Math.abs(u + 0.7 - L(s) / 2), SIDES.filter((s) => L(s) >= 1.8));
      if (best) {
        polyB(W(best.s, best.u, best.u + 1.4, 0.02, 0.72)); placed.push(best.b);
        const ch = W(best.s, best.u + 0.45, best.u + 0.95, 0.85, 1.3);
        if (free(ch)) polyB(ch);
      }
    }
  }
}

/* ------------------------------- model ----------------------------- */

export function buildDetail(g: PlanGeometry, opt: DetailOptions = {}): DetailModel {
  const unit = unitOf(g);
  const prims: Prim[] = [];
  const seen = new Set<string>();
  const add = (p: Prim) => {
    if (p.k === "line") { const a = `${p.l}|${p.a.map(r4)}|${p.b.map(r4)}`, b = `${p.l}|${p.b.map(r4)}|${p.a.map(r4)}`; if (seen.has(a) || seen.has(b)) return; seen.add(a); }
    prims.push(p);
  };
  const line = (l: DetailLayer, a: P, b: P) => add({ k: "line", l, a, b });
  const text = (l: DetailLayer, p: P, h: number, s: string, a: "l" | "c" | "r" = "c", rot: 0 | 90 = 0, bold = false) => add({ k: "text", l, p, h, s, a, rot, bold });
  const empty: DetailModel = { prims, grids: [], walls: [], columns: [], cuts: { A: 0, B: 0 }, view: { x0: 0, y0: 0, x1: 1, y1: 1 }, bounds: { x0: 0, y0: 0, x1: 1, y1: 1 }, unit, title: opt.title ?? "GROUND FLOOR PLAN", subtitle: "" };
  if (!g.rooms.length) return empty;

  /* ---- walls, openings ---- */
  const rects = wallRects(g);
  const sched = buildSchedule(g);
  const markFor = (rows: OpeningRow[], room: string, side: Side, off: number) => rows.find((x) => x.room === room && x.wall === side && Math.abs(x.offset - off) < 1e-6)?.mark ?? "";
  interface Op { d: PlanOpening; door: boolean; info: NonNullable<ReturnType<typeof describeOpening>>; mark: string; lo: number; hi: number; f: ReturnType<typeof sideFrame>; P0: P; P1: P }
  const ops: Op[] = [];
  const cuts: Rect[] = [];
  for (const [list, door] of [[g.doors, true], [g.wins, false]] as [PlanOpening[], boolean][]) {
    for (const d of list) {
      const info = describeOpening(g, d);
      if (!info || info.openPlan) continue;
      const f = sideFrame(info.room, d.s), [lo, hi] = wallSpan(info, d.s);
      const P0: P = [f.x + f.tx * info.o, f.y + f.ty * info.o], P1: P = [P0[0] + f.tx * info.w, P0[1] + f.ty * info.w];
      const c = [[P0, lo], [P0, hi], [P1, lo], [P1, hi]].map(([p, v]) => [(p as P)[0] - f.nx * (v as number), (p as P)[1] - f.ny * (v as number)]);
      cuts.push({ x0: Math.min(...c.map((q) => q[0])), x1: Math.max(...c.map((q) => q[0])), y0: Math.min(...c.map((q) => q[1])), y1: Math.max(...c.map((q) => q[1])), ext: false });
      ops.push({ d, door, info, mark: markFor(door ? sched.doorRows : sched.windowRows, info.room.name, d.s, info.o), lo, hi, f, P0, P1 });
    }
  }
  const occ = new Occ(rects, g.rooms, cuts), occFull = new Occ(rects, g.rooms, []);

  // Wall fill (one rect per run of cells) and outline (unit edges merged into straight runs, split by wall kind).
  for (let j = 0; j < occ.ny; j++) {
    let i = 0;
    while (i < occ.nx) {
      const k = occ.at(i, j);
      if (!k) { i++; continue; }
      let e = i; while (e + 1 < occ.nx && occ.at(e + 1, j) === k) e++;
      const x0 = occ.xs[i], x1 = occ.xs[e + 1], y0 = occ.ys[j], y1 = occ.ys[j + 1];
      prims.push({ k: "poly", l: "wallFill", pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true, fill: true, alpha: k === 1 ? 0.38 : 0.14 });
      i = e + 1;
    }
  }
  const runs = (get: (a: number, b: number) => number, nA: number, nB: number, emit: (a: number, b0: number, b1: number, k: number) => void) => {
    for (let a = 0; a <= nA; a++) {
      let b = 0;
      while (b < nB) {
        const k = get(a, b);
        if (!k) { b++; continue; }
        let e = b; while (e + 1 < nB && get(a, e + 1) === k) e++;
        emit(a, b, e + 1, k); b = e + 1;
      }
    }
  };
  const layerOf = (k: number): DetailLayer => (k === 1 ? "extWall" : "intWall");
  // horizontal edges: between cell (i, j-1) and (i, j); runs along i.
  runs((j, i) => { const a = occ.at(i, j - 1), b = occ.at(i, j); return (a && !b) ? a : (!a && b) ? b : 0; }, occ.ny, occ.nx, (j, i0, i1, k) => line(layerOf(k), [occ.xs[i0], occ.ys[j]], [occ.xs[i1], occ.ys[j]]));
  runs((i, j) => { const a = occ.at(i - 1, j), b = occ.at(i, j); return (a && !b) ? a : (!a && b) ? b : 0; }, occ.nx, occ.ny, (i, j0, j1, k) => line(layerOf(k), [occ.xs[i], occ.ys[j0]], [occ.xs[i], occ.ys[j1]]));

  /* ---- grid lines from wall centre lines, columns at their junctions ---- */
  const vx: number[] = [], hy: number[] = [];
  for (const r of rects) {
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    if (Math.max(w, h) < 0.6) continue;
    if (h >= w) vx.push((r.x0 + r.x1) / 2); else hy.push((r.y0 + r.y1) / 2);
  }
  const gx = cluster(vx), gy = cluster(hy);
  const grids: GridLine[] = [...gx.map((v, i) => ({ label: String(i + 1), axis: "x" as const, at: v })), ...gy.map((v, i) => ({ label: letters(i), axis: "y" as const, at: v }))];
  const columns: P[] = [];
  const reach = 0.19;
  for (const x of gx) for (const y of gy) {
    if (!occFull.probe(x, y)) continue;
    const arm = [occFull.probe(x - reach, y), occFull.probe(x + reach, y), occFull.probe(x, y - reach), occFull.probe(x, y + reach)].map(Boolean);
    const n = arm.filter(Boolean).length;
    if (n === 0 || (n === 2 && ((arm[0] && arm[1]) || (arm[2] && arm[3])))) continue;
    columns.push([x, y]);
  }
  for (const [x, y] of columns) prims.push({ k: "poly", l: "cols", pts: [[x - COL_SIZE / 2, y - COL_SIZE / 2], [x + COL_SIZE / 2, y - COL_SIZE / 2], [x + COL_SIZE / 2, y + COL_SIZE / 2], [x - COL_SIZE / 2, y + COL_SIZE / 2]], closed: true, fill: true });

  /* ---- bounds ---- */
  const wx = rects.flatMap((r) => [r.x0, r.x1]), wy = rects.flatMap((r) => [r.y0, r.y1]);
  if (g.porch) for (const [x, y] of g.porch.pts) { wx.push(x); wy.push(y); }
  const bx0 = Math.min(...wx), bx1 = Math.max(...wx), by0 = Math.min(...wy), by1 = Math.max(...wy);
  const wallBox = rects.length ? { x0: Math.min(...rects.map((r) => r.x0)), x1: Math.max(...rects.map((r) => r.x1)), y0: Math.min(...rects.map((r) => r.y0)), y1: Math.max(...rects.map((r) => r.y1)) } : { x0: bx0, x1: bx1, y0: by0, y1: by1 };

  /* ---- openings ---- */
  for (const o of ops) {
    const { f, info, d, P0, P1 } = o, w = info.w;
    const out = (p: P, v: number): P => [p[0] - f.nx * v, p[1] - f.ny * v];
    const layer: DetailLayer = o.door ? "doors" : "wins";
    line(layer, out(P0, o.lo), out(P0, o.hi)); line(layer, out(P1, o.lo), out(P1, o.hi));
    const at: P = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
    if (o.door) {
      const H = d.h ? P1 : P0, O = d.h ? P0 : P1, sg = d.f ? -1 : 1;
      const L: P = [H[0] + f.nx * w * sg, H[1] + f.ny * w * sg];
      line("doors", H, L);
      const sweep = ((O[0] - H[0]) * f.ny * sg - (O[1] - H[1]) * f.nx * sg > 0 ? 1 : 0) as 0 | 1;
      add({ k: "arc", l: "doors", c: H, r: w, from: O, to: L, sweep });
    } else {
      line("wins", out(P0, o.lo), out(P1, o.lo)); line("wins", out(P0, o.hi), out(P1, o.hi));
      line("wins", out(P0, (o.lo + o.hi) / 2), out(P1, (o.lo + o.hi) / 2));
    }
    if (o.mark) {
      const sgn = o.door ? (d.f ? -1 : 1) : (info.external ? -1 : 1);
      const dist = o.door ? Math.min(0.55, w * 0.6) : o.hi + 0.42;
      const c: P = o.door ? [at[0] + f.nx * sgn * dist, at[1] + f.ny * sgn * dist] : [at[0] + f.nx * sgn * (info.external ? o.hi + 0.42 : 0.45), at[1] + f.ny * sgn * (info.external ? o.hi + 0.42 : 0.45)];
      if (o.door) add({ k: "circle", l: "tags", c, r: 0.23 });
      else add({ k: "poly", l: "tags", closed: true, pts: Array.from({ length: 6 }, (_, i) => [c[0] + 0.27 * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), c[1] + 0.27 * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)] as P) });
      text("tags", [c[0], c[1] + 0.07], 0.19, o.mark);
    }
  }

  /* ---- porch ---- */
  if (g.porch) {
    const p = g.porch;
    add({ k: "poly", l: "porch", pts: p.pts, closed: true });
    for (const [x, y] of p.cols) add({ k: "poly", l: "cols", closed: true, fill: true, pts: [[x - 0.115, y - 0.115], [x + 0.115, y - 0.115], [x + 0.115, y + 0.115], [x - 0.115, y + 0.115]] });
    const cx = p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length, cy = p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length;
    text("labels", [cx, cy - 0.05], 0.2, "ENTRANCE PORCH", "c", 0, true);
    text("labels", [cx, cy + 0.2], 0.15, `${dimText(p.widthM, unit)} x ${dimText(p.depthM, unit)}  ${p.areaM2.toFixed(1)} m2`);
  }

  /* ---- fixtures, room labels and clear dimensions ---- */
  if (opt.fixtures !== false) fixtures(g, prims);
  for (const r of g.rooms) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    text("labels", [cx, cy - 0.05], 0.22, r.name.toUpperCase(), "c", 0, true);
    text("labels", [cx, cy + 0.2], 0.15, `${(r.w * r.h).toFixed(1)} m2`);
    if (opt.roomDims !== false && r.w >= 1.2 && r.h >= 1.2) {
      const dh = r.y + r.h - 0.3, dv = r.x + 0.3; // clear-span lines sit just inside the south and west walls
      line("dims", [r.x, dh], [r.x + r.w, dh]); line("dims", [r.x, dh - 0.07], [r.x, dh + 0.07]); line("dims", [r.x + r.w, dh - 0.07], [r.x + r.w, dh + 0.07]);
      text("dims", [cx, dh - 0.05], 0.14, dimText(r.w, unit));
      line("dims", [dv, r.y], [dv, r.y + r.h]); line("dims", [dv - 0.07, r.y], [dv + 0.07, r.y]); line("dims", [dv - 0.07, r.y + r.h], [dv + 0.07, r.y + r.h]);
      text("dims", [dv - 0.05, cy], 0.14, dimText(r.h, unit), "c", 90);
    }
  }

  /* ---- dimension chains: wall faces + openings, grid to grid, overall ---- */
  const tick = (a: P) => line("dims", [a[0] - 0.08, a[1] + 0.08], [a[0] + 0.08, a[1] - 0.08]);
  const chain = (axis: "x" | "y", pts: number[], at: number, dir: 1 | -1, from: number) => {
    const u = [...new Set(pts.map(r4))].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 0.01);
    if (u.length < 2) return;
    const P2 = (s: number, t: number): P => (axis === "x" ? [s, t] : [t, s]);
    line("dims", P2(u[0], at), P2(u[u.length - 1], at));
    u.forEach((v, i) => {
      line("dims", P2(v, from + dir * 0.12), P2(v, at + dir * 0.15));
      tick(P2(v, at));
      if (i === 0) return;
      const len = v - u[i - 1], mid = (v + u[i - 1]) / 2, alt = len < 0.55 && i % 2 === 0 ? 0.22 : 0;
      const base = dir === -1 ? at - 0.07 - alt : at + 0.2 + alt;
      if (axis === "x") text("dims", [mid, base], 0.17, dimText(len, unit));
      else text("dims", [base, mid], 0.17, dimText(len, unit), "c", 90);
    });
  };
  const T1 = 0.7, T2 = 1.55, T3 = 2.4, BUB = 3.35;
  const minX = Math.min(...g.rooms.map((r) => r.x)), minY = Math.min(...g.rooms.map((r) => r.y));
  const faceX = new Set<number>(), faceY = new Set<number>();
  for (const r of rects) { faceX.add(r.x0); faceX.add(r.x1); faceY.add(r.y0); faceY.add(r.y1); }
  for (const r of g.rooms) { faceX.add(r.x); faceX.add(r.x + r.w); faceY.add(r.y); faceY.add(r.y + r.h); }
  for (const o of ops) {
    if (!o.info.external) continue;
    if (o.d.s === "N" && Math.abs(o.info.room.y - minY) < 0.01) { faceX.add(o.P0[0]); faceX.add(o.P1[0]); }
    if (o.d.s === "W" && Math.abs(o.info.room.x - minX) < 0.01) { faceY.add(o.P0[1]); faceY.add(o.P1[1]); }
  }
  const inBand = (v: number, a: number, b: number) => v >= a - 1e-6 && v <= b + 1e-6;
  // Faces (clear spans and wall thicknesses), top and left.
  chain("x", [...faceX].filter((v) => inBand(v, wallBox.x0, wallBox.x1)), by0 - T1, -1, by0);
  chain("y", [...faceY].filter((v) => inBand(v, wallBox.y0, wallBox.y1)), bx0 - T1, -1, bx0);
  // Grid to grid (centre to centre), top and left, then bottom and right.
  chain("x", gx, by0 - T2, -1, by0); chain("y", gy, bx0 - T2, -1, bx0);
  chain("x", gx, by1 + T1, 1, by1); chain("y", gy, bx1 + T1, 1, bx1);
  // Overall, outside face to outside face (porch included).
  chain("x", [bx0, bx1], by0 - T3, -1, by0); chain("y", [by0, by1], bx0 - T3, -1, bx0);
  chain("x", [bx0, bx1], by1 + T2, 1, by1); chain("y", [by0, by1], bx1 + T2, 1, bx1);

  /* ---- grid lines and bubbles ---- */
  for (const gl of grids) {
    if (gl.axis === "x") {
      line("grid", [gl.at, by0 - BUB + 0.32], [gl.at, by1 + BUB - 0.32]);
      for (const y of [by0 - BUB, by1 + BUB]) { add({ k: "circle", l: "gridTag", c: [gl.at, y], r: 0.32 }); text("gridTag", [gl.at, y + 0.1], 0.3, gl.label); }
    } else {
      line("grid", [bx0 - BUB + 0.32, gl.at], [bx1 + BUB - 0.32, gl.at]);
      for (const x of [bx0 - BUB, bx1 + BUB]) { add({ k: "circle", l: "gridTag", c: [x, gl.at], r: 0.32 }); text("gridTag", [x, gl.at + 0.1], 0.3, gl.label); }
    }
  }

  /* ---- section markers A-A (horizontal) and B-B (vertical) ---- */
  const cuts2 = sectionCuts(g, rects), my = cuts2.A, mx = cuts2.B, SX = BUB + 1.2;
  const sect = (a: P, b: P, tri: P[][], lab: string, lp: [P, P]) => {
    line("sect", a, b);
    for (const t of tri) add({ k: "poly", l: "sect", pts: t, closed: true, fill: true });
    text("sect", lp[0], 0.32, lab, "c", 0, true); text("sect", lp[1], 0.32, lab, "c", 0, true);
  };
  sect([bx0 - SX, my], [bx1 + SX, my],
    [[[bx0 - SX, my - 0.25], [bx0 - SX, my + 0.25], [bx0 - SX + 0.45, my]], [[bx1 + SX, my - 0.25], [bx1 + SX, my + 0.25], [bx1 + SX - 0.45, my]]], "A", [[bx0 - SX - 0.35, my + 0.12], [bx1 + SX + 0.35, my + 0.12]]);
  sect([mx, by0 - SX], [mx, by1 + SX],
    [[[mx - 0.25, by0 - SX], [mx + 0.25, by0 - SX], [mx, by0 - SX + 0.45]], [[mx - 0.25, by1 + SX], [mx + 0.25, by1 + SX], [mx, by1 + SX - 0.45]]], "B", [[mx, by0 - SX - 0.2], [mx, by1 + SX + 0.45]]);

  /* ---- title block, legend ---- */
  const extT = 1000 * EXT_WALL, intTs = [...new Set(rects.filter((r) => !r.ext).map((r) => Math.round(Math.min(r.x1 - r.x0, r.y1 - r.y0) * 1000)))].sort((a, b) => a - b);
  const nBed = g.rooms.filter((r) => /bed/.test(r.type)).length;
  const subtitle = `${nBed ? `${nBed}-bedroom plan` : "Plan"} | GIA ${g.rooms.reduce((a, r) => a + r.w * r.h, 0).toFixed(1)} m2 | NOT TO SCALE`;
  const ty = by1 + SX + 1.6;
  text("labels", [bx0, ty], 0.7, empty.title, "l", 0, true);
  line("labels", [bx0, ty + 0.15], [bx0 + 0.43 * empty.title.length * 1.05, ty + 0.15]);
  text("labels", [bx0, ty + 0.75], 0.32, subtitle, "l");
  const lx = bx0 + 11, lyy = ty - 0.5;
  text("labels", [lx, lyy], 0.26, "LEGEND", "l", 0, true);
  const sw = (i: number, l: DetailLayer, alpha: number, label: string) => {
    const y = lyy + 0.4 + i * 0.5;
    add({ k: "poly", l: "wallFill", pts: [[lx, y - 0.2], [lx + 0.8, y - 0.2], [lx + 0.8, y + 0.1], [lx, y + 0.1]], closed: true, fill: true, alpha });
    line(l, [lx, y - 0.2], [lx + 0.8, y - 0.2]); line(l, [lx, y + 0.1], [lx + 0.8, y + 0.1]);
    text("labels", [lx + 1.1, y + 0.05], 0.2, label, "l");
  };
  sw(0, "extWall", 0.38, `External wall ${Math.round(extT)} mm`);
  sw(1, "intWall", 0.14, `Internal wall ${intTs.length ? intTs.join(" / ") : Math.round(INT_WALL * 1000)} mm`);
  add({ k: "poly", l: "cols", pts: [[lx + 0.28, lyy + 1.4], [lx + 0.53, lyy + 1.4], [lx + 0.53, lyy + 1.65], [lx + 0.28, lyy + 1.65]], closed: true, fill: true });
  text("labels", [lx + 1.1, lyy + 1.6], 0.2, `Column ${Math.round(COL_SIZE * 1000)} x ${Math.round(COL_SIZE * 1000)} mm at grid junctions`, "l");
  text("labels", [lx, lyy + 2.2], 0.2, unit === "ft" ? "Dimensions in feet and inches" : "All dimensions in millimetres", "l");

  const view = { x0: bx0 - SX - 1.2, y0: by0 - SX - 1.2, x1: Math.max(bx1 + SX + 1.2, lx + 10.5), y1: ty + 2.4 };
  return { prims, grids, walls: summarise(rects), columns, cuts: cuts2, view, bounds: { x0: bx0, y0: by0, x1: bx1, y1: by1 }, unit, title: empty.title, subtitle };
}

function summarise(rects: Rect[]): WallSummary[] {
  const m = new Map<string, WallSummary>();
  for (const r of rects) {
    const t = Math.min(r.x1 - r.x0, r.y1 - r.y0), L = Math.max(r.x1 - r.x0, r.y1 - r.y0) - (r.ext ? 2 * EXT_WALL : 0);
    if (L <= 0) continue;
    const key = `${r.ext}|${t.toFixed(3)}`;
    const e = m.get(key) ?? { kind: r.ext ? "external" as const : "internal" as const, thicknessM: t, lengthM: 0 };
    e.lengthM += L; m.set(key, e);
  }
  return [...m.values()].sort((a, b) => Number(b.kind === "external") - Number(a.kind === "external") || b.thicknessM - a.thicknessM);
}

/* ------------------------------- SVG ------------------------------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Detail drawing as a standalone SVG string (viewBox in metres). `cad` = black CAD-style background, `print` = white sheet. */
export function detailToSvg(m: { prims: Prim[]; view: DetailModel["view"] }, theme: "cad" | "print" = "cad"): string {
  const col = (l: DetailLayer) => DETAIL_LAYERS[l][theme];
  const bg = theme === "cad" ? "#0b0b0d" : "#ffffff";
  const W = m.view.x1 - m.view.x0, H = m.view.y1 - m.view.y0;
  const body = m.prims.map((p) => {
    const c = col(p.l), sw = DETAIL_LAYERS[p.l].w;
    switch (p.k) {
      case "line": return `<line x1="${n(p.a[0])}" y1="${n(p.a[1])}" x2="${n(p.b[0])}" y2="${n(p.b[1])}" stroke="${c}" stroke-width="${sw || 0.02}"${p.l === "grid" ? ' stroke-dasharray="0.5 0.12 0.06 0.12"' : ""} stroke-linecap="square"/>`;
      case "circle": return `<circle cx="${n(p.c[0])}" cy="${n(p.c[1])}" r="${n(p.r)}" fill="none" stroke="${c}" stroke-width="${sw || 0.02}"/>`;
      case "arc": return `<path d="M${n(p.from[0])} ${n(p.from[1])}A${n(p.r)} ${n(p.r)} 0 0 ${p.sweep} ${n(p.to[0])} ${n(p.to[1])}" fill="none" stroke="${c}" stroke-width="0.012" stroke-dasharray="0.07 0.05"/>`;
      case "poly": {
        const d = p.pts.map((q, i) => `${i ? "L" : "M"}${n(q[0])} ${n(q[1])}`).join("") + (p.closed ? "Z" : "");
        return p.fill ? `<path d="${d}" fill="${c}" fill-opacity="${p.alpha ?? 1}" stroke="${p.l === "wallFill" ? "none" : c}" stroke-width="${sw || 0.01}"/>` : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw || 0.02}"${p.l === "porch" ? ' stroke-dasharray="0.25 0.12"' : ""}/>`;
      }
      case "text": {
        const anchor = p.a === "l" ? "start" : p.a === "r" ? "end" : "middle";
        const t = p.rot === 90 ? ` transform="rotate(-90 ${n(p.p[0])} ${n(p.p[1])})"` : "";
        return `<text x="${n(p.p[0])}" y="${n(p.p[1])}" font-size="${p.h}" text-anchor="${anchor}" fill="${c}" font-family="Arial, Helvetica, sans-serif"${p.bold ? ' font-weight="700"' : ""}${t}>${esc(p.s)}</text>`;
      }
    }
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(m.view.x0)} ${n(m.view.y0)} ${n(W)} ${n(H)}" width="${n(W * 50)}" height="${n(H * 50)}"><rect x="${n(m.view.x0)}" y="${n(m.view.y0)}" width="${n(W)}" height="${n(H)}" fill="${bg}"/>\n${body}\n</svg>`;
}