import type { PlanGeometry, PlanOpening, PlanRoom } from "@/types/plan";
import { EXT_WALL, openingSeg, porchToPlan } from "./geometry";

export type BoxKind = "floor" | "wall" | "lintel" | "sill" | "glass" | "door" | "porch" | "column" | "canopy";
export interface Box { kind: BoxKind; cx: number; cy: number; cz: number; sx: number; sy: number; sz: number }
export interface MassingOptions { wallH: number; wallT: number; slab: number; doorH: number; sillH: number; winH: number }

export const defaultMassing = (g?: PlanGeometry): MassingOptions => ({
  wallH: g?.wallH ?? 3.0, wallT: 0.2, slab: g?.slab ?? 0.2, doorH: 2.1, sillH: 0.9, winH: 1.2,
});

interface Hole { a: number; b: number; door: boolean }
const EPS = 1e-3;

function holes(g: PlanGeometry) {
  const out: { x0: number; y0: number; x1: number; y1: number; door: boolean }[] = [];
  const add = (list: PlanOpening[], door: boolean) => {
    for (const d of list) {
      const r = g.rooms.find((q) => q.id === d.r);
      const s = r && openingSeg(r, d);
      if (s) out.push({ x0: Math.min(s[0], s[2]), y0: Math.min(s[1], s[3]), x1: Math.max(s[0], s[2]), y1: Math.max(s[1], s[3]), door });
    }
  };
  add(g.doors, true); add(g.wins, false);
  return out;
}

const EAVE_W = 0.9, EAVE_H = 0.3, COL = 0.26, STRIP = 0.1;

function spanAt(loc: [number, number][], v: number): [number, number] | null {
  const xs: number[] = [];
  loc.forEach((a, i) => {
    const b = loc[(i + 1) % loc.length];
    if ((a[1] <= v && b[1] > v) || (b[1] <= v && a[1] > v)) xs.push(a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
  });
  return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
}

function porchBoxes(g: PlanGeometry, o: MassingOptions, push: (b: Box) => void) {
  const p = g.porch;
  if (!p) return;
  const dp = p.depthM;
  const local = (kind: BoxKind, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => {
    const [cx, cz] = porchToPlan(p, [(u0 + u1) / 2, (v0 + v1) / 2]);
    const w = u1 - u0, d = v1 - v0;
    push({ kind, cx, cy: (y0 + y1) / 2, cz, sx: Math.abs(p.t[0]) * w + Math.abs(p.n[0]) * d, sy: y1 - y0, sz: Math.abs(p.t[1]) * w + Math.abs(p.n[1]) * d });
  };
  const strips = (spans: (v: number) => [number, number] | null, vFrom: number, vTo: number, kind: BoxKind, y0: number, y1: number) => {
    let run: { lo: number; hi: number; v0: number; v1: number } | null = null;
    const flush = () => { if (run) local(kind, run.lo, run.hi, run.v0, run.v1, y0, y1); run = null; };
    const n = Math.max(1, Math.round((vTo - vFrom) / STRIP));
    for (let i = 0; i < n; i++) {
      const v0 = vFrom + ((vTo - vFrom) * i) / n, v1 = vFrom + ((vTo - vFrom) * (i + 1)) / n;
      const sp = spans((v0 + v1) / 2);
      if (!sp) { flush(); continue; }
      if (run && Math.abs(run.lo - sp[0]) < 1e-6 && Math.abs(run.hi - sp[1]) < 1e-6) run.v1 = v1;
      else { flush(); run = { lo: sp[0], hi: sp[1], v0, v1 }; }
    }
    flush();
  };
  const gap = EXT_WALL - o.wallT / 2;
  const slabSpan = (v: number) => spanAt(p.loc, Math.min(Math.max(v, 1e-6), dp - 1e-6));
  strips(slabSpan, -gap, dp, "porch", -o.slab, 0);

  const top = o.wallH - EAVE_H;
  for (const [x, y] of p.cols) push({ kind: "column", cx: x, cy: top / 2, cz: y, sx: COL, sy: top, sz: COL });

  const canopySpan = (v: number): [number, number] | null => {
    let lo = Infinity, hi = -Infinity;
    for (let w = Math.max(0, v - EAVE_W); w <= Math.min(dp, v + EAVE_W) + 1e-9; w += 0.05) {
      const sp = spanAt(p.loc, Math.min(Math.max(w, 1e-6), dp - 1e-6));
      if (!sp) continue;
      const e = Math.sqrt(Math.max(0, EAVE_W * EAVE_W - (v - w) * (v - w)));
      lo = Math.min(lo, sp[0] - e); hi = Math.max(hi, sp[1] + e);
    }
    return hi > lo ? [lo, hi] : null;
  };
  strips(canopySpan, -gap, dp + EAVE_W, "canopy", top, o.wallH);
}

export function buildMassing(g: PlanGeometry, o: MassingOptions = defaultMassing(g)): Box[] {
  const boxes: Box[] = [];
  const seen = new Set<string>();
  const push = (b: Box) => {
    if (b.sx < EPS || b.sy < EPS || b.sz < EPS) return;
    const k = [b.kind, b.cx, b.cy, b.cz, b.sx, b.sy, b.sz].map((v) => (typeof v === "number" ? v.toFixed(3) : v)).join("|");
    if (!seen.has(k)) { seen.add(k); boxes.push(b); }
  };
  const H = holes(g);

  const wall = (horizontal: boolean, fixed: number, from: number, to: number) => {
    const t = o.wallT;
    const hs: Hole[] = H.filter((h) =>
      horizontal ? Math.abs(h.y0 - fixed) < EPS && Math.abs(h.y1 - fixed) < EPS && h.x1 > from - EPS && h.x0 < to + EPS
                 : Math.abs(h.x0 - fixed) < EPS && Math.abs(h.x1 - fixed) < EPS && h.y1 > from - EPS && h.y0 < to + EPS)
      .map((h) => (horizontal ? { a: h.x0, b: h.x1, door: h.door } : { a: h.y0, b: h.y1, door: h.door }))
      .sort((p, q) => p.a - q.a);
    const place = (a: number, b: number, y0: number, y1: number, kind: BoxKind, thick = t) => {
      const len = b - a, h = y1 - y0;
      if (len < EPS || h < EPS) return;
      const mid = (a + b) / 2, cy = (y0 + y1) / 2;
      push(horizontal ? { kind, cx: mid, cy, cz: fixed, sx: len, sy: h, sz: thick } : { kind, cx: fixed, cy, cz: mid, sx: thick, sy: h, sz: len });
    };
    let cursor = from - t / 2;
    for (const h of hs) {
      place(cursor, h.a, 0, o.wallH, "wall");
      const top = h.door ? o.doorH : o.sillH + o.winH;
      place(h.a, h.b, top, o.wallH, "lintel");
      if (!h.door) {
        place(h.a, h.b, 0, o.sillH, "sill");
        place(h.a, h.b, o.sillH, o.sillH + o.winH, "glass", 0.04);
      } else {
        place(h.a, h.b, 0, o.doorH, "door", 0.05);
      }
      cursor = Math.max(cursor, h.b);
    }
    place(cursor, to + t / 2, 0, o.wallH, "wall");
  };

  for (const r of g.rooms as PlanRoom[]) {
    push({ kind: "floor", cx: r.x + r.w / 2, cy: -o.slab / 2, cz: r.y + r.h / 2, sx: r.w, sy: o.slab, sz: r.h });
    wall(true, r.y, r.x, r.x + r.w);
    wall(true, r.y + r.h, r.x, r.x + r.w);
    wall(false, r.x, r.y, r.y + r.h);
    wall(false, r.x + r.w, r.y, r.y + r.h);
  }
  porchBoxes(g, o, push);
  return boxes;
}

export const MASS_COLOURS: Record<BoxKind, { hex: string; opacity: number; metal: number; rough: number }> = {
  floor: { hex: "#c9c3b6", opacity: 1, metal: 0, rough: 0.9 },
  wall: { hex: "#efeae0", opacity: 1, metal: 0, rough: 0.95 },
  lintel: { hex: "#efeae0", opacity: 1, metal: 0, rough: 0.95 },
  sill: { hex: "#d8d2c6", opacity: 1, metal: 0, rough: 0.9 },
  glass: { hex: "#8fc3e8", opacity: 0.35, metal: 0, rough: 0.05 },
  door: { hex: "#b5763a", opacity: 1, metal: 0, rough: 0.6 },
  porch: { hex: "#d9d2c3", opacity: 1, metal: 0, rough: 0.9 },
  column: { hex: "#f1ede3", opacity: 1, metal: 0, rough: 0.7 },
  canopy: { hex: "#e9e4d8", opacity: 1, metal: 0, rough: 0.9 },
};
