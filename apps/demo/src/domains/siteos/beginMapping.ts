import { allocateLargestRemainder } from './allocation';
import { nairaToKobo } from './money';

/**
 * Turns an architect's plan reference plus an estimate (the shape below) into the six SiteOS stages.
 *
 * The input is SiteOS's own import format. EazyBuild's iDRAW and BEGiN code was not part of this package, so an
 * adapter in EazyBuild should produce this shape from its estimate. Nothing here talks to those engines.
 */
export const STAGE_CODES = ['SUB', 'SUP', 'ROF', 'MEP', 'FIN', 'EXT'] as const;
export type StageCode = (typeof STAGE_CODES)[number];

export const SIX_STAGES: Record<StageCode, { title: string; trade: string; curingDays: number; weatherSensitive: boolean }> = {
  SUB: { title: 'Site preparation and substructure', trade: 'Civil', curingDays: 7, weatherSensitive: true },
  SUP: { title: 'Superstructure (columns, beams, slabs, walls)', trade: 'Structural', curingDays: 7, weatherSensitive: true },
  ROF: { title: 'Roofing', trade: 'Roofing', curingDays: 0, weatherSensitive: true },
  MEP: { title: 'Electrical and plumbing first fix', trade: 'MEP', curingDays: 0, weatherSensitive: false },
  FIN: { title: 'Plastering and finishes', trade: 'Finishing', curingDays: 0, weatherSensitive: false },
  EXT: { title: 'External works and handover', trade: 'External', curingDays: 0, weatherSensitive: true },
};

export interface BeginItem {
  /** One of SUB, SUP, ROF, MEP, FIN, EXT. If missing, the trade or description decides. */
  stage?: string;
  trade?: string;
  description?: string;
  amountNaira: number;
  personDays?: number;
}

export interface BeginEstimate {
  planId?: string | null;
  title?: string;
  location?: string;
  /** People working at once. Stage working days = person-days / crew size, rounded up. Default 5. */
  crewSize?: number;
  supervisionNaira?: number;
  /** Alternative to supervisionNaira: a percentage of the items total (for example 5 for 5%). */
  supervisionPct?: number;
  /** If given, the mapped total (items + supervision) must equal this. */
  expectedTotalNaira?: number;
  items: BeginItem[];
}

export interface MappedStage {
  code: StageCode;
  title: string;
  trade: string;
  amountKobo: number;
  supervisionKobo: number;
  durationDays: number | null;
  personDays: number | null;
  crewSize: number;
  curingDays: number;
  weatherSensitive: boolean;
}

export interface MappedEstimate {
  stages: MappedStage[];
  itemsTotalKobo: number;
  supervisionKobo: number;
  totalKobo: number;
  supervisionBasis: 'duration' | 'amount';
  warnings: string[];
}

const KEYWORDS: [StageCode, RegExp][] = [
  ['SUB', /(site\s*prep|clear|excavat|foundation|substructure|blinding|civil|earthwork|footing|dpc|hardcore)/i],
  ['ROF', /(roof|truss|ceiling|rafter|gutter|fascia)/i],
  ['MEP', /(electric|plumb|mep|wiring|conduit|drainage|sanit|hvac|pipe)/i],
  ['FIN', /(finish|paint|tile|plaster|screed|joiner|door|window|floor|render|fitting)/i],
  ['EXT', /(external|landscap|fence|gate|paving|driveway|handover|soakaway|boundary)/i],
  ['SUP', /(structur|superstructure|column|beam|slab|block|wall|concrete|reinforc|lintel|steel)/i],
];

function stageOf(item: BeginItem): StageCode | null {
  const direct = String(item.stage ?? '').trim().toUpperCase();
  if ((STAGE_CODES as readonly string[]).includes(direct)) return direct as StageCode;
  const text = `${item.trade ?? ''} ${item.description ?? ''}`;
  for (const [code, re] of KEYWORDS) if (re.test(text)) return code;
  return null;
}

export function mapBeginEstimate(est: BeginEstimate): MappedEstimate {
  if (!est || !Array.isArray(est.items) || est.items.length === 0) throw new Error('The estimate has no line items.');
  if (est.items.length > 2000) throw new Error('The estimate has too many line items (2000 at most).');
  const crew = est.crewSize ?? 5;
  if (!Number.isInteger(crew) || crew < 1 || crew > 500) throw new Error('Crew size must be a whole number from 1 to 500.');

  const kobo = new Map<StageCode, number>();
  const pd = new Map<StageCode, number>();
  const hasPd = new Map<StageCode, boolean>();
  const unassigned: string[] = [];

  est.items.forEach((it, i) => {
    if (!it || typeof it !== 'object') throw new Error(`Line ${i + 1} is not a valid line item.`);
    const code = stageOf(it);
    if (!code) { unassigned.push(`line ${i + 1}${it.description ? ` (${String(it.description).slice(0, 40)})` : ''}`); return; }
    kobo.set(code, (kobo.get(code) ?? 0) + nairaToKobo(it.amountNaira));
    if (it.personDays != null) {
      if (!Number.isFinite(it.personDays) || it.personDays < 0) throw new Error(`Line ${i + 1} has person-days that are not valid.`);
      pd.set(code, (pd.get(code) ?? 0) + it.personDays);
      hasPd.set(code, true);
    }
  });
  if (unassigned.length) {
    throw new Error(`These lines could not be placed in a stage: ${unassigned.slice(0, 5).join(', ')}${unassigned.length > 5 ? ` and ${unassigned.length - 5} more` : ''}. Give each a stage (SUB, SUP, ROF, MEP, FIN or EXT).`);
  }

  const codes = STAGE_CODES.filter((c) => (kobo.get(c) ?? 0) > 0);
  if (codes.length === 0) throw new Error('The estimate adds up to zero.');
  const itemsTotalKobo = codes.reduce((a, c) => a + (kobo.get(c) ?? 0), 0);

  let supervisionKobo = 0;
  if (est.supervisionNaira != null) supervisionKobo = nairaToKobo(est.supervisionNaira);
  else if (est.supervisionPct != null) {
    if (!Number.isFinite(est.supervisionPct) || est.supervisionPct < 0 || est.supervisionPct > 100) throw new Error('Supervision percent must be from 0 to 100.');
    supervisionKobo = Math.round((itemsTotalKobo * est.supervisionPct) / 100);
  }

  const warnings: string[] = [];
  const durations = codes.map((c) => (hasPd.get(c) ? Math.max(1, Math.ceil((pd.get(c) ?? 0) / crew)) : null));
  const allDurations = durations.every((d) => d != null);
  if (!allDurations) warnings.push('Some stages have no person-days, so their working days are blank. Fill them in on the Schedule tab.');
  const basis: 'duration' | 'amount' = allDurations ? 'duration' : 'amount';
  const weights = allDurations ? (durations as number[]) : codes.map((c) => kobo.get(c) ?? 0);
  const sup = allocateLargestRemainder(supervisionKobo, weights);

  const stages: MappedStage[] = codes.map((c, i) => ({
    code: c, ...pick(SIX_STAGES[c]),
    amountKobo: kobo.get(c) ?? 0,
    supervisionKobo: sup[i],
    durationDays: durations[i],
    personDays: hasPd.get(c) ? Math.round((pd.get(c) ?? 0) * 100) / 100 : null,
    crewSize: crew,
  }));
  const skipped = STAGE_CODES.filter((c) => !codes.includes(c));
  if (skipped.length) warnings.push(`No cost was given for: ${skipped.map((c) => SIX_STAGES[c].title).join(', ')}. Those stages were left out.`);

  const totalKobo = itemsTotalKobo + supervisionKobo;
  if (est.expectedTotalNaira != null && nairaToKobo(est.expectedTotalNaira) !== totalKobo) {
    throw new Error('The stage amounts do not add up to the estimate total, so nothing was created. Check the figures and try again.');
  }
  return { stages, itemsTotalKobo, supervisionKobo, totalKobo, supervisionBasis: basis, warnings };
}

function pick(s: (typeof SIX_STAGES)[StageCode]) {
  return { title: s.title, trade: s.trade, curingDays: s.curingDays, weatherSensitive: s.weatherSensitive };
}
