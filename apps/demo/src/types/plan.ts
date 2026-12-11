export type PlanState = Record<string, unknown>;

export type ToEditor =
  | { type: "plan:theme"; mode: "light" | "dark" }
  | { type: "plan:load"; state: PlanState }
  | { type: "plan:get-state"; reqId: string }
  | { type: "plan:click"; selector: string }
  | { type: "plan:render-views"; reqId: string; front: Side; small?: boolean }
  | { type: "plan:ping" };

export type FromEditor =
  | { type: "plan:ready" }
  | { type: "plan:height"; height: number }
  | { type: "plan:state"; reqId?: string; state: PlanState; layoutJson: string; cam?: string }
  | { type: "plan:views"; reqId?: string; views?: RenderedViews; error?: string };

export type Side = "N" | "E" | "S" | "W";

export interface RenderedImage {
  img: string;
  w: number;
  h: number;
  yaw?: number;
}

export interface RenderedElevation extends RenderedImage {
  widthM: number;
  heightM: number;
  x0: number;
  x1: number;
  ground: number;
  floorAt: number;
  eaveAt: number;
  topAt: number;
  wallM: number;
}

export interface RenderedViews {
  iso: RenderedImage;
  elev: Record<Side, RenderedElevation>;
  front: Side;
}

export interface PlanRoom {
  id: string;
  name: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlanOpening {
  r: string;
  s: Side;
  o: number;
  w: number;
  h?: 0 | 1;
  f?: 0 | 1;
  fl?: 0 | 1;
}

export type PorchShape = "R" | "C" | "U" | "S";

export interface PlanPorchState {
  on?: boolean;
  d?: number;
  w?: number | null;
  al?: "L" | "C" | "R";
  shape?: PorchShape;
  u?: number;
}

export interface PlanPorch {
  shape: PorchShape;
  widthM: number;
  depthM: number;
  areaM2: number;
  pts: [number, number][];
  cols: [number, number][];
  loc: [number, number][];
  origin: [number, number];
  t: [number, number];
  n: [number, number];
  u0: number;
  doorIndex: number;
  room: string;
  side: Side;
}

export interface PlanGeometry {
  rooms: PlanRoom[];
  doors: PlanOpening[];
  wins: PlanOpening[];
  wallH?: number;
  slab?: number;
  pitch?: number;
  facing?: Side;
  opens?: string[];
  porch?: PlanPorch | null;
  plot?: { w: number; d: number } | null;
  unit?: "m" | "ft";
}
