import type { PlanGeometry, PlanOpening, PorchShape, Side } from "@/types/plan";
import { buildingMetrics, describeOpening, DOOR_H, SILL_H, sideFrame, WIN_H, type BuildingMetrics } from "./geometry";

export interface ScheduleRow { name: string; type: string; w: number; d: number; area: number; perimeter: number }

/** One door or window in the schedule. */
export interface OpeningRow {
  /** Drawing mark: D1, D2 ... / W1, W2 ... */
  mark: string;
  kind: "door" | "window";
  /** Entrance door, External door, Internal door, Casement window ... */
  type: string;
  /** Clear width, height and sill height (m) and the area of the opening (m²). */
  w: number; h: number; sill: number; area: number;
  /** Room the opening is stored on, the wall of that room (plan side), and the direction that wall faces on site. */
  room: string; wall: Side; facing: Side;
  /** Offset from the start of the wall (west end for N/S walls, north end for E/W walls), m. */
  offset: number;
  /** Room on the other side ("Outside" for an external wall). */
  to: string;
  external: boolean;
  /** Doors: where the leaf swings. Windows: the sash type. */
  operation: string;
  /** Entrance door that the porch shelters. */
  underPorch: boolean;
  /** Middle of the opening on its wall line (plan metres) and the inward normal of that wall. Used to place tags on drawings. */
  at: [number, number]; inward: [number, number];
  /** Human-readable place: "Living room, N wall (faces S), 0.60 m from start". */
  location: string;
}

/** Openings of one type and size, counted. */
export interface OpeningTypeRow { type: string; w: number; h: number; count: number; marks: string[]; places: string[] }

export interface PorchRow {
  shape: PorchShape; shapeName: string;
  widthM: number; depthM: number; areaM2: number; columns: number;
  /** Plan side of the entrance wall, and the room it belongs to. */
  room: string; wall: Side; facing: Side;
  /** Mark of the entrance door it shelters. */
  doorMark: string;
}

export interface Schedule {
  rows: ScheduleRow[];
  gia: number; rooms: number; doors: number; windows: number;
  wallH: number; internalWallArea: number; glazingArea: number; doorCount: number;
  doorRows: OpeningRow[]; windowRows: OpeningRow[];
  doorTypes: OpeningTypeRow[]; windowTypes: OpeningTypeRow[];
  /** Doors or windows that sit in an opened-up wall between two rooms (not counted as doors or windows). */
  openPlan: number;
  /** Overall measurements of the building, porch included. */
  building: BuildingMetrics;
  porch: PorchRow | null;
}

const SHAPE_NAME: Record<PorchShape, string> = { R: "Rectangular", C: "Chamfered", U: "Rounded", S: "Stepped" };
const WALL_START: Record<Side, string> = { N: "west end", S: "west end", E: "north end", W: "north end" };

const dot = (n: number) => n.toFixed(2);

function openingRows(g: PlanGeometry, list: PlanOpening[], kind: "door" | "window", entranceIdx: number): { rows: OpeningRow[]; openPlan: number } {
  const rows: OpeningRow[] = [];
  let openPlan = 0;
  const porchOn = !!g.porch;
  list.forEach((d, i) => {
    const info = describeOpening(g, d);
    if (!info) return;
    if (info.openPlan) { openPlan++; return; }
    const mark = `${kind === "door" ? "D" : "W"}${rows.length + 1}`;
    const isEntrance = kind === "door" && i === entranceIdx;
    const to = info.other ? info.other.name : "Outside";
    let type: string, operation: string;
    if (kind === "door") {
      type = isEntrance ? "Entrance door" : info.external ? "External door" : "Internal door";
      // Default: the leaf swings into the room it is stored on; `f` flips it to the other side of the wall.
      const into = d.f ? to : info.room.name;
      operation = `Single swing, opens into ${into}${d.fl ? ", flush to side wall" : ""}`;
    } else {
      // A window in a wall between two rooms is a service window (kitchen <-> dining), not external glazing.
      type = info.external ? "Casement window" : "Service window";
      operation = info.external ? "Single sash, clear glazing" : `Single sash, clear glazing, serves ${to}`;
    }
    const h = kind === "door" ? DOOR_H : WIN_H;
    const sill = kind === "door" ? 0 : SILL_H;
    const f = sideFrame(info.room, d.s);
    rows.push({
      at: [(info.seg[0] + info.seg[2]) / 2, (info.seg[1] + info.seg[3]) / 2], inward: [f.nx, f.ny],
      mark, kind, type, w: info.w, h, sill, area: info.w * h,
      room: info.room.name, wall: d.s, facing: info.facing, offset: info.o, to, external: info.external, operation,
      underPorch: isEntrance && porchOn,
      location: `${info.room.name}, ${d.s} wall (faces ${info.facing}), ${dot(info.o)} m from ${WALL_START[d.s]}${info.external ? "" : `, to ${to}`}`,
    });
  });
  // The entrance door is always D1; everything else keeps plan order.
  rows.sort((a, b) => Number(b.type === "Entrance door") - Number(a.type === "Entrance door"));
  rows.forEach((r, n) => { r.mark = `${kind === "door" ? "D" : "W"}${n + 1}`; });
  return { rows, openPlan };
}

function groupTypes(rows: OpeningRow[]): OpeningTypeRow[] {
  const m = new Map<string, OpeningTypeRow>();
  for (const r of rows) {
    const k = `${r.type}|${r.w.toFixed(3)}|${r.h.toFixed(3)}`;
    const t = m.get(k) ?? { type: r.type, w: r.w, h: r.h, count: 0, marks: [], places: [] };
    t.count++; t.marks.push(r.mark);
    const place = `${r.room} ${r.wall}`;
    if (!t.places.includes(place)) t.places.push(place);
    m.set(k, t);
  }
  return [...m.values()].sort((a, b) => a.type.localeCompare(b.type) || a.w - b.w);
}

/** Room schedule, door and window schedule, porch and rough quantities (areas in m², lengths in m). Indicative, not a BoQ. */
export function buildSchedule(g: PlanGeometry): Schedule {
  const wallH = g.wallH ?? 3;
  const rows = g.rooms.map((r) => ({ name: r.name, type: r.type, w: r.w, d: r.h, area: r.w * r.h, perimeter: 2 * (r.w + r.h) }));
  const entrance = g.porch?.doorIndex ?? g.doors.findIndex((d) => { const i = describeOpening(g, d); return !!i && i.external && i.room.type === "living"; });
  const D = openingRows(g, g.doors, "door", entrance);
  const W = openingRows(g, g.wins, "window", -1);
  const perim = rows.reduce((a, r) => a + r.perimeter, 0);
  const glazing = W.rows.reduce((a, r) => a + r.area, 0);
  const p = g.porch ?? null;
  const door = p ? D.rows.find((r) => r.underPorch) : undefined;
  return {
    rows, gia: rows.reduce((a, r) => a + r.area, 0), rooms: rows.length, doors: D.rows.length, windows: W.rows.length,
    wallH, internalWallArea: perim * wallH, glazingArea: glazing, doorCount: D.rows.length,
    doorRows: D.rows, windowRows: W.rows, doorTypes: groupTypes(D.rows), windowTypes: groupTypes(W.rows),
    openPlan: D.openPlan + W.openPlan,
    building: buildingMetrics(g),
    porch: p ? {
      shape: p.shape, shapeName: SHAPE_NAME[p.shape], widthM: p.widthM, depthM: p.depthM, areaM2: p.areaM2, columns: p.cols.length,
      room: p.room, wall: p.side, facing: door?.facing ?? p.side, doorMark: door?.mark ?? "",
    } : null,
  };
}

/* ------------------------------------------------------------------ */
/* CSV (opens in Excel / Sheets)                                       */
/* ------------------------------------------------------------------ */

const csvCell = (v: string | number) => {
  const t = typeof v === "number" ? String(v) : v;
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const csvLine = (cells: (string | number)[]) => cells.map(csvCell).join(",");

/** Doors and windows schedule as one CSV: one row per opening, then the type summary. */
export function openingScheduleCsv(s: Schedule): string {
  const head = ["Mark", "Element", "Type", "Width m", "Height m", "Sill m", "Area m2", "Room", "Wall (plan side)", "Faces", "Offset m", "Leads to", "External", "Operation", "Under porch"];
  const line = (r: OpeningRow) => csvLine([r.mark, r.kind === "door" ? "Door" : "Window", r.type, dot(r.w), dot(r.h), dot(r.sill), dot(r.area), r.room, r.wall, r.facing, dot(r.offset), r.to, r.external ? "Yes" : "No", r.operation, r.underPorch ? "Yes" : ""]);
  const out = [csvLine(head), ...s.doorRows.map(line), ...s.windowRows.map(line), "", csvLine(["Summary", "Type", "Width m", "Height m", "Count", "Marks", "Places"])];
  for (const [label, list] of [["Door", s.doorTypes], ["Window", s.windowTypes]] as const)
    for (const t of list) out.push(csvLine([label, t.type, dot(t.w), dot(t.h), t.count, t.marks.join(" "), t.places.join("; ")]));
  return out.join("\r\n") + "\r\n";
}

/** Room schedule with the porch and overall building measurements as CSV. */
export function roomScheduleCsv(s: Schedule): string {
  const out = [csvLine(["Room", "Type", "Width m", "Depth m", "Area m2", "Perimeter m"])];
  for (const r of s.rows) out.push(csvLine([r.name, r.type, dot(r.w), dot(r.d), dot(r.area), dot(r.perimeter)]));
  out.push(csvLine(["Gross internal area", "", "", "", dot(s.gia), ""]));
  if (s.porch) out.push(csvLine(["Front porch (external, not in GIA)", `porch, ${s.porch.shapeName.toLowerCase()}`, dot(s.porch.widthM), dot(s.porch.depthM), dot(s.porch.areaM2), ""]));
  const b = s.building;
  out.push("", csvLine(["Building measurement", "Value", "Unit"]));
  const m: [string, number, string][] = [
    ["Overall width, walls included (excl. porch)", b.outerW, "m"], ["Overall depth, walls included (excl. porch)", b.outerD, "m"],
    ["Walled footprint", b.footprintM2, "m2"],
    ...(s.porch ? ([["Porch area", b.porchAreaM2, "m2"], ["Footprint including porch", b.coveredM2, "m2"], ["Overall width including porch", b.overallW, "m"], ["Overall depth including porch", b.overallD, "m"]] as [string, number, string][]) : []),
  ];
  for (const [a, v, u] of m) out.push(csvLine([a, dot(v), u]));
  return out.join("\r\n") + "\r\n";
}