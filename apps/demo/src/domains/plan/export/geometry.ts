import type { PlanGeometry, PlanOpening, PlanPorch, PlanPorchState, PlanRoom, PorchShape, Side } from "@/types/plan";

export type Seg = [number, number, number, number];

export const EXT_WALL = 0.225;
export const DOOR_H = 2.1, SILL_H = 0.9, WIN_H = 1.2;

export function openingSeg(r: PlanRoom, d: PlanOpening): Seg | null {
  const len = d.s === "N" || d.s === "S" ? r.w : r.h;
  if (len < d.w) return null;
  const o = Math.max(0, Math.min(d.o, len - d.w));
  switch (d.s) {
    case "N": return [r.x + o, r.y, r.x + o + d.w, r.y];
    case "S": return [r.x + o, r.y + r.h, r.x + o + d.w, r.y + r.h];
    case "W": return [r.x, r.y + o, r.x, r.y + o + d.w];
    case "E": return [r.x + r.w, r.y + o, r.x + r.w, r.y + o + d.w];
  }
}

export function resolveOpenings(g: PlanGeometry, list: PlanOpening[]): Seg[] {
  return list.flatMap((d) => {
    const r = g.rooms.find((q) => q.id === d.r);
    const s = r && openingSeg(r, d);
    return s ? [s] : [];
  });
}

export const totalArea = (g: PlanGeometry) => g.rooms.reduce((a, r) => a + r.w * r.h, 0);

export function sideFrame(r: PlanRoom, s: Side) {
  switch (s) {
    case "N": return { x: r.x, y: r.y, tx: 1, ty: 0, nx: 0, ny: 1, len: r.w };
    case "S": return { x: r.x, y: r.y + r.h, tx: 1, ty: 0, nx: 0, ny: -1, len: r.w };
    case "W": return { x: r.x, y: r.y, tx: 0, ty: 1, nx: 1, ny: 0, len: r.h };
    case "E": return { x: r.x + r.w, y: r.y, tx: 0, ty: 1, nx: -1, ny: 0, len: r.h };
  }
}

export function roomsAdjacent(a: PlanRoom, b: PlanRoom): boolean {
  const gx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);
  const gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
  if (gx < -0.3 && gy >= -1e-6 && gy <= 0.3) return true;
  if (gy < -0.3 && gx >= -1e-6 && gx <= 0.3) return true;
  return false;
}

const pairKey = (a: PlanRoom, b: PlanRoom) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);

export function isOpenPlan(g: PlanGeometry, a: PlanRoom, b: PlanRoom): boolean {
  if (!roomsAdjacent(a, b)) return false;
  return (a.type === "living" && b.type === "dining") || (a.type === "dining" && b.type === "living") || (g.opens ?? []).includes(pairKey(a, b));
}

export function compass(side: Side, facing: Side = "S"): Side {
  const bear: Record<Side, number> = { N: 0, E: 90, S: 180, W: 270 };
  const cl: Record<number, Side> = { 0: "N", 90: "E", 180: "S", 270: "W" };
  return cl[(bear[side] + bear[facing] + 180) % 360];
}

export interface OpeningInfo {
  room: PlanRoom;
  seg: Seg;
  w: number;
  o: number;
  other?: PlanRoom;
  external: boolean;
  openPlan: boolean;
  facing: Side;
}

export function describeOpening(g: PlanGeometry, d: PlanOpening): OpeningInfo | null {
  const room = g.rooms.find((q) => q.id === d.r);
  if (!room) return null;
  const seg = openingSeg(room, d);
  if (!seg) return null;
  const f = sideFrame(room, d.s);
  const o = Math.max(0, Math.min(d.o, f.len - d.w));
  const px = f.x + f.tx * o + (f.tx * d.w) / 2 - f.nx * 0.4;
  const py = f.y + f.ty * o + (f.ty * d.w) / 2 - f.ny * 0.4;
  const other = g.rooms.find((q) => q !== room && px > q.x && px < q.x + q.w && py > q.y && py < q.y + q.h);
  return { room, seg, w: d.w, o, other, external: !other, openPlan: !!other && isOpenPlan(g, room, other), facing: compass(d.s, g.facing ?? "S") };
}

export function entranceIndex(g: PlanGeometry): number {
  return g.doors.findIndex((d) => {
    const i = describeOpening(g, d);
    return !!i && i.external && i.room.type === "living";
  });
}

function porchLocal(shape: PorchShape, wp: number, dp: number): { loc: [number, number][]; cols: [number, number][] } {
  if (shape === "C") {
    const c = Math.min(0.6, wp / 4, dp / 2);
    return {
      loc: [[0, 0], [wp, 0], [wp, dp - c], [wp - c, dp], [c, dp], [0, dp - c]],
      cols: [[0.14, dp - c], [c + 0.1, dp - 0.14], [wp - c - 0.1, dp - 0.14], [wp - 0.14, dp - c]],
    };
  }
  if (shape === "U") {
    const r = Math.min(wp / 2, dp * 0.8);
    const loc: [number, number][] = [[0, 0], [wp, 0]];
    for (let i = 0; i <= 8; i++) {
      const th = (Math.PI * i) / 8;
      loc.push([wp / 2 + (wp / 2) * Math.cos(th), dp - r + r * Math.sin(th)]);
    }
    return { loc, cols: [[0.14, dp - r], [wp / 2, dp - 0.14], [wp - 0.14, dp - r]] };
  }
  if (shape === "S") {
    return {
      loc: [[0, 0], [wp, 0], [wp, dp * 0.5], [wp * 0.75, dp * 0.5], [wp * 0.75, dp], [wp * 0.25, dp], [wp * 0.25, dp * 0.5], [0, dp * 0.5]],
      cols: [[0.14, dp * 0.5 - 0.14], [wp * 0.25 + 0.12, dp - 0.14], [wp * 0.75 - 0.12, dp - 0.14], [wp - 0.14, dp * 0.5 - 0.14]],
    };
  }
  const n = Math.max(2, Math.ceil((wp - 0.28) / 3) + 1);
  const cols: [number, number][] = [];
  for (let i = 0; i < n; i++) cols.push([0.14 + ((wp - 0.28) * i) / (n - 1), dp - 0.14]);
  return { loc: [[0, 0], [wp, 0], [wp, dp], [0, dp]], cols };
}

export function polygonArea(p: [number, number][]): number {
  let s = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  });
  return Math.abs(s) / 2;
}

export function porchToPlan(p: PlanPorch, [u, v]: [number, number]): [number, number] {
  return [p.origin[0] + p.t[0] * (p.u0 + u) + p.n[0] * v, p.origin[1] + p.t[1] * (p.u0 + u) + p.n[1] * v];
}

export function resolvePorch(g: PlanGeometry, st: PlanPorchState | null | undefined): PlanPorch | null {
  if (!st || !st.on) return null;
  const di = entranceIndex(g);
  if (di < 0) return null;
  const door = g.doors[di];
  const room = g.rooms.find((q) => q.id === door.r);
  if (!room) return null;
  const f = sideFrame(room, door.s);
  const L = f.len;
  const wp = Math.min(L, st.w || L);
  const dp = typeof st.d === "number" && st.d > 0 ? st.d : 1.8;
  const u0 = typeof st.u === "number" ? Math.max(0, Math.min(L - wp, st.u)) : st.al === "L" ? 0 : st.al === "R" ? L - wp : (L - wp) / 2;
  const shape: PorchShape = st.shape === "C" || st.shape === "U" || st.shape === "S" ? st.shape : "R";
  const { loc, cols } = porchLocal(shape, wp, dp);
  const p: PlanPorch = {
    shape,
    widthM: wp,
    depthM: dp,
    areaM2: 0,
    pts: [],
    cols: [],
    loc,
    origin: [f.x - f.nx * EXT_WALL, f.y - f.ny * EXT_WALL],
    t: [f.tx, f.ty],
    n: [-f.nx, -f.ny],
    u0,
    doorIndex: di,
    room: room.name,
    side: door.s,
  };
  p.pts = loc.map((q) => porchToPlan(p, q));
  p.cols = cols.map((q) => porchToPlan(p, q));
  p.areaM2 = polygonArea(p.pts);
  return p;
}

export interface BuildingMetrics {
  /** Sum of room areas (gross internal area, m²). */
  giaM2: number;
  /** Overall outside size of the rooms' bounding box, external walls included (m). */
  outerW: number; outerD: number;
  /** Footprint of the walled building: outside bounding box minus empty notches, as the editor's status line shows it (m²). */
  footprintM2: number;
  /** Porch measurements (zero when there is no porch). */
  porchAreaM2: number; porchWidthM: number; porchDepthM: number; porchShape: PorchShape | null;
  /** Walled footprint plus porch (m²) and the overall plan extents including the porch (m). */
  coveredM2: number; overallW: number; overallD: number;
}

/**
 * Walled footprint, worked out exactly the way the editor's status line does it: the outside bounding box
 * (rooms plus 225 mm walls) minus the empty notches of L / U / T shaped plans (editor: W * D - shape()[1]).
 */
function footprintArea(rooms: PlanRoom[]): number {
  if (!rooms.length) return 0;
  const st = 0.1;
  const x0 = Math.min(...rooms.map((r) => r.x)), y0 = Math.min(...rooms.map((r) => r.y));
  const x1 = Math.max(...rooms.map((r) => r.x + r.w)), y1 = Math.max(...rooms.map((r) => r.y + r.h));
  const nx = Math.round((x1 - x0) / st), ny = Math.round((y1 - y0) / st);
  const empty = new Uint8Array(nx * ny);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const x = x0 + (i + 0.5) * st, y = y0 + (j + 0.5) * st;
      if (!rooms.some((r) => x > r.x - 0.1 && x < r.x + r.w + 0.1 && y > r.y - 0.1 && y < r.y + r.h + 0.1)) empty[i * ny + j] = 1;
    }
  // Connected empty regions of at least 10 cells are notches; smaller ones are gaps between rooms.
  const seen = new Uint8Array(nx * ny);
  let voidCells = 0;
  for (let s0 = 0; s0 < nx * ny; s0++) {
    if (!empty[s0] || seen[s0]) continue;
    const stack = [s0]; seen[s0] = 1;
    let n = 0;
    while (stack.length) {
      const k = stack.pop() as number, i = Math.floor(k / ny), j = k % ny;
      n++;
      for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (u >= 0 && v >= 0 && u < nx && v < ny && empty[u * ny + v] && !seen[u * ny + v]) { seen[u * ny + v] = 1; stack.push(u * ny + v); }
      }
    }
    if (n >= 10) voidCells += n;
  }
  const W = x1 - x0 + 2 * EXT_WALL, D = y1 - y0 + 2 * EXT_WALL;
  return W * D - voidCells * st * st;
}

export function buildingMetrics(g: PlanGeometry): BuildingMetrics {
  const gia = totalArea(g);
  if (!g.rooms.length) return { giaM2: 0, outerW: 0, outerD: 0, footprintM2: 0, porchAreaM2: 0, porchWidthM: 0, porchDepthM: 0, porchShape: null, coveredM2: 0, overallW: 0, overallD: 0 };
  const xs = g.rooms.flatMap((r) => [r.x - EXT_WALL, r.x + r.w + EXT_WALL]), ys = g.rooms.flatMap((r) => [r.y - EXT_WALL, r.y + r.h + EXT_WALL]);
  const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const foot = footprintArea(g.rooms);
  const p = g.porch ?? null;
  const px = p ? p.pts.map((a) => a[0]) : [], py = p ? p.pts.map((a) => a[1]) : [];
  return {
    giaM2: gia, outerW: bx1 - bx0, outerD: by1 - by0, footprintM2: foot,
    porchAreaM2: p?.areaM2 ?? 0, porchWidthM: p?.widthM ?? 0, porchDepthM: p?.depthM ?? 0, porchShape: p?.shape ?? null,
    coveredM2: foot + (p?.areaM2 ?? 0),
    overallW: Math.max(bx1, ...px) - Math.min(bx0, ...px), overallD: Math.max(by1, ...py) - Math.min(by0, ...py),
  };
}

export function planBounds(g: PlanGeometry) {
  const xs = g.rooms.flatMap((r) => [r.x, r.x + r.w]), ys = g.rooms.flatMap((r) => [r.y, r.y + r.h]);
  if (g.porch) for (const [x, y] of g.porch.pts) { xs.push(x); ys.push(y); }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const SIDES: Side[] = ["N", "E", "S", "W"];

export function asGeometry(state: unknown): PlanGeometry {
  const s = (state ?? {}) as Partial<Omit<PlanGeometry, "porch">> & { wh?: number; porch?: PlanPorchState | null };
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const g: PlanGeometry = {
    rooms: s.rooms ?? [],
    doors: s.doors ?? [],
    wins: s.wins ?? [],
    wallH: num(s.wh),
    slab: num(s.slab),
    pitch: num(s.pitch),
    facing: SIDES.includes(s.facing as Side) ? (s.facing as Side) : "S",
    opens: Array.isArray(s.opens) ? s.opens : [],
  };
  g.porch = resolvePorch(g, s.porch);
  const pl = (state as { plot?: { on?: boolean; w?: unknown; d?: unknown } | null } | null | undefined)?.plot;
  const pw = num(pl?.w), pd = num(pl?.d);
  g.plot = pl && pl.on && pw && pd ? { w: pw, d: pd } : null;
  g.unit = s.unit === "ft" ? "ft" : "m";
  return g;
}
