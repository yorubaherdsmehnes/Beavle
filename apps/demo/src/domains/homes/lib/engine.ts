import { LITE, type LiteCity } from "@/config/lite";
import { NCID_DATA, NCID_INDICATORS } from "./data";

// Land fraction anchors and percentile interpolation, as in Homes' deriveLandCost.
const ANCHORS = { Abuja: { low: 0.158, high: 0.35 }, Lagos: { low: 0.069, high: 0.35 } };
const SKIP = ["banana_island", "lugbe_airport_road"];
const STAGES = [["Foundation", 0.16], ["Walls and frame", 0.24], ["Roof", 0.18], ["Plumbing and wiring", 0.17], ["Finishes", 0.25]] as const;
const ind = (id: string): number | undefined => NCID_INDICATORS.find((i) => i.id === id)?.nigeria;

function landFor(city: LiteCity) {
  const d = NCID_DATA[LITE.DISTRICTS[city]];
  if (!d) return null;
  const prices = Object.entries<any>(NCID_DATA).filter(([k, x]) => x.city === d.city && !SKIP.includes(k)).map(([, x]) => x.saleSqmMid).sort((a, b) => b - a);
  const pct = prices.length > 1 ? prices.indexOf(d.saleSqmMid) / (prices.length - 1) : 0.5;
  const a = ANCHORS[city];
  return { d, landSqm: d.saleSqmMid * (a.high - pct * (a.high - a.low)) };
}

// The largest plot (in 25 m² steps) that keeps land within 55% of the budget.
const autoPlot = (capital: number, landSqm: number) => Math.floor((capital * 0.55) / landSqm / 25) * 25;

/** Best-fit plot for a budget. `ok` is false when even Lite's smallest plot is out of reach. */
export function suggestPlot(city: LiteCity, capital: number): { plot: number; ok: boolean } | null {
  const l = landFor(city);
  if (!l || !(capital > 0)) return null;
  const raw = autoPlot(capital, l.landSqm);
  return { plot: Math.min(LITE.AUTO_MAX_PLOT, Math.max(LITE.MIN_PLOT, raw)), ok: raw >= LITE.MIN_PLOT };
}

/** Least budget (NGN) that buys Lite's smallest plot, so the result isn't a 0% dead end. */
export function minBudget(city: LiteCity): number | null {
  const l = landFor(city);
  return l ? Math.ceil(LITE.MIN_PLOT * l.landSqm) : null;
}

export function evaluate(city: LiteCity, capital: number, plotInput: number | null) {
  const l = landFor(city);
  const rate = ind("CON024");
  if (!l || !rate) return null;
  const { d, landSqm } = l;
  const buildSqm = d.buildMult * rate;
  const contingency = (ind("PRJ003") ?? 15) / 100;

  const auto = autoPlot(capital, landSqm);
  const plot = Math.min(LITE.MAX_PLOT, Math.max(LITE.MIN_PLOT, plotInput ?? Math.min(auto, LITE.AUTO_MAX_PLOT)));
  const footprint = Math.min(220, Math.max(110, Math.round(plot * 0.37)));
  const land = plot * landSqm;
  const build = footprint * buildSqm * (1 + contingency);
  const left = capital - land;
  const coverage = Math.max(0, Math.min(1, left / build));
  const buffer = Math.max(0, left - build);
  const shortfall = Math.max(0, land + build - capital);
  const months = Math.round((ind("PRJ002") ?? 18) * Math.sqrt(footprint / 220));

  let spent = 0;
  const stages = STAGES.map(([label, share]) => {
    const progress = Math.max(0, Math.min(1, (coverage - spent) / share));
    spent += share;
    return { label, progress, cost: build * share };
  });
  const verdict =
    left < 0 ? (plotInput === null ? "Budget is below the smallest plot" : "Budget doesn’t cover this plot yet")
    : coverage >= 1 ? (buffer >= build * 0.1 ? "Comfortable fit" : "Tight fit")
    : coverage >= 0.7 ? "Nearly there"
    : coverage >= 0.4 ? "Part of the build is covered"
    : "Mostly a land purchase";

  return {
    name: d.name as string, city, capital, plot, footprint, land, build, buffer, shortfall, months, stages, verdict,
    score: Math.round(coverage * 100),
    clamped: plotInput !== null && plotInput !== plot,
    auto: plotInput === null,
    maxPlot: Math.floor(capital / landSqm),
  };
}
export type Result = NonNullable<ReturnType<typeof evaluate>>;
