import type { BoqTakeoff, MaterialRow } from "@/lib/engine/boqTypes";

// The facts strip for the commercial unit and the warehouse: size, doors, windows and two quantities that describe the
// building, read off the takeoff the API already sent. Rows are matched by name, so hand edits show up here too.

interface Pick { label: string; match: RegExp; skip?: RegExp }

const BLOCKS: Pick = { label: "Blocks", match: /\bblocks?\b/i, skip: /mortar|board/i };
const TILES: Pick = { label: "Floor tiles", match: /floor.*tile|tile.*floor|porcelain|vitrified/i, skip: /adhesive|grout|cement|skirting/i };
const ROOF: Pick = { label: "Roof sheets", match: /roof.*sheet|sheet.*roof|long.?span|alumini?um.*(roof|sheet)/i, skip: /nail|screw|ridge|flash/i };
const STEEL: Pick = { label: "Frame steel", match: /steel.*(section|column|beam|frame|truss)|purlin|stanchion|i-?beam|hollow section/i, skip: /bolt|weld|paint/i };
const REBAR: Pick = { label: "Rebar", match: /rebar|reinforc|iron rod|\by\d{2}\b/i, skip: /wire|spacer|mesh/i };
const CEMENT: Pick = { label: "Cement", match: /\bcement\b/i, skip: /board|paint|screed|tile|block|fib/i };

// In order of preference; the first two the takeoff actually has are shown.
const PICKS: Record<string, Pick[]> = {
  T09: [ROOF, STEEL, REBAR, CEMENT, BLOCKS], // warehouse
};

// The commercial unit shows room counts instead of material quantities. These are not worked out here: the engine API
// sends them in `facts` under these names, and they are picked out by name like the doors and windows are.
const ROOM_FACTS: Record<string, { label: string; match: RegExp }[]> = {
  T08: [
    { label: "Rooms", match: /^rooms?$/i },
    { label: "Commercial rooms", match: /^commercial\s+(rooms?|units?|spaces?)$/i },
  ],
};

/** Total of the matching rows, in the first match's unit (other units are never added in). */
function quantity(rows: MaterialRow[], { match, skip }: Pick): string | null {
  const hits = rows.filter((r) => r.qty > 0 && match.test(r.name) && !skip?.test(r.name));
  if (hits.length === 0) return null;
  const unit = hits[0].unit.replace(/\s*\(.*$/, "").replace(/\s+covered$/i, "").trim();
  const total = hits.filter((r) => r.unit === hits[0].unit).reduce((sum, r) => sum + r.qty, 0);
  const plain = /^(pcs?|pieces?|nos?\.?|units?|blocks?|sheets?)$/i.test(unit);
  return `${total.toLocaleString("en-US", { maximumFractionDigits: 1 })}${plain ? "" : ` ${unit}`}`;
}

export function buildingFacts(templateId: string, takeoff: BoqTakeoff, footprint: number | null): BoqTakeoff["facts"] {
  const size: BoqTakeoff["facts"] = footprint ? [["Footprint", `${footprint.toLocaleString("en-US")} sqm`]] : [];
  const doorsAndWindows = takeoff.facts.filter(([name]) => name === "Doors" || name === "Windows");

  const roomFacts = ROOM_FACTS[templateId];
  if (roomFacts) {
    const rooms = roomFacts.flatMap(({ label, match }) => {
      const hit = takeoff.facts.find(([name]) => match.test(name.trim()));
      return hit ? [[label, hit[1]] as BoqTakeoff["facts"][number]] : [];
    });
    return [...size, ...rooms, ...doorsAndWindows];
  }

  const picks = PICKS[templateId];
  if (!picks) return takeoff.facts;
  const materials = picks.flatMap((p) => {
    const value = quantity(takeoff.materialRows, p);
    return value ? [[p.label, value] as BoqTakeoff["facts"][number]] : [];
  });
  return [...size, ...materials.slice(0, 2), ...doorsAndWindows];
}
