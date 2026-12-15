import type { StageCode } from "@/domains/siteos/beginMapping";
import { nairaToKobo } from "@/domains/siteos/money";

export type DemoFinishLevel = "basic" | "standard" | "premium";
export type DemoLocationKey = "abuja" | "lagos" | "port_harcourt";

export interface DemoLocationConfig {
  key: DemoLocationKey;
  locationLabel: string;
  rainyMonths: number[];
  weatherBufferPct: number;
  holidayNote: string;
}

export interface DemoStageSpec {
  code: StageCode;
  title: string;
  trade: string;
  amountNaira: number;
  personDays: number;
  curingDays: number;
  weatherSensitive: boolean;
  durationDays: number;
}

export interface DemoEstimateBundle {
  level: DemoFinishLevel;
  location: DemoLocationConfig;
  title: string;
  crewSize: number;
  supervisionPct: number;
  itemsTotalKobo: number;
  supervisionTotalKobo: number;
  grandTotalKobo: number;
  stages: DemoStageSpec[];
  beginInput: Record<string, unknown>;
}

const CREW_SIZE = 5;
const SUPERVISION_PCT = 5;

const BASE_STAGE_SPECS: ReadonlyArray<{
  code: StageCode;
  title: string;
  trade: string;
  standardNaira: number;
  standardPersonDays: number;
  curingDays: number;
  weatherSensitive: boolean;
}> = [
  {
    code: "SUB",
    title: "Excavation and strip foundation",
    trade: "Substructure",
    standardNaira: 2_300_000,
    standardPersonDays: 60,
    curingDays: 7,
    weatherSensitive: true,
  },
  {
    code: "SUP",
    title: "Columns, beams, slab and blockwork",
    trade: "Superstructure",
    standardNaira: 5_400_000,
    standardPersonDays: 180,
    curingDays: 7,
    weatherSensitive: true,
  },
  {
    code: "ROF",
    title: "Roof trusses and aluminium sheets",
    trade: "Roofing",
    standardNaira: 1_700_000,
    standardPersonDays: 45,
    curingDays: 0,
    weatherSensitive: true,
  },
  {
    code: "MEP",
    title: "Conduit, wiring and plumbing",
    trade: "MEP",
    standardNaira: 1_300_000,
    standardPersonDays: 50,
    curingDays: 0,
    weatherSensitive: false,
  },
  {
    code: "FIN",
    title: "Plaster, tiles, paint, doors",
    trade: "Finishes",
    standardNaira: 3_000_000,
    standardPersonDays: 120,
    curingDays: 0,
    weatherSensitive: false,
  },
  {
    code: "EXT",
    title: "Fence, gate and paving",
    trade: "External works",
    standardNaira: 1_000_000,
    standardPersonDays: 35,
    curingDays: 0,
    weatherSensitive: true,
  },
];

export const DEMO_LOCATIONS: Record<DemoLocationKey, DemoLocationConfig> = {
  abuja: {
    key: "abuja",
    locationLabel: "Abuja",
    rainyMonths: [4, 5, 6, 7, 8, 9, 10],
    weatherBufferPct: 15,
    holidayNote: "Nigerian public holidays (rainy season Apr–Oct, +15% buffer).",
  },
  lagos: {
    key: "lagos",
    locationLabel: "Lagos",
    rainyMonths: [4, 5, 6, 7, 8, 9, 10, 11],
    weatherBufferPct: 15,
    holidayNote: "Nigerian public holidays (rainy season Apr–Nov, +15% buffer).",
  },
  port_harcourt: {
    key: "port_harcourt",
    locationLabel: "Port Harcourt",
    rainyMonths: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    weatherBufferPct: 20,
    holidayNote: "Nigerian public holidays (rainy season Mar–Nov, +20% buffer).",
  },
};

export function normalizeDemoLevel(input: unknown): DemoFinishLevel {
  if (input === "basic" || input === "standard" || input === "premium") {
    return input;
  }
  return "standard";
}

export function normalizeDemoLocation(input: unknown): DemoLocationKey {
  if (input === "abuja" || input === "lagos" || input === "port_harcourt") {
    return input;
  }
  return "abuja";
}

function scaleAmountNaira(standardNaira: number, level: DemoFinishLevel): number {
  if (level === "standard") {
    return standardNaira;
  }
  const factor = level === "basic" ? 0.8 : 1.3;
  const scaled = standardNaira * factor;
  const roundedTenK = Math.round(scaled / 10_000) * 10_000;
  return roundedTenK;
}

function scalePersonDays(standardDays: number, code: StageCode, level: DemoFinishLevel): number {
  if (code !== "FIN") {
    return standardDays;
  }
  if (level === "basic") return 100;
  if (level === "premium") return 150;
  return 120;
}

export function buildDemoEstimate(
  levelInput: unknown,
  locationInput: unknown,
): DemoEstimateBundle {
  const level = normalizeDemoLevel(levelInput);
  const location = DEMO_LOCATIONS[normalizeDemoLocation(locationInput)];

  const stages: DemoStageSpec[] = BASE_STAGE_SPECS.map((base) => {
    const amountNaira = scaleAmountNaira(base.standardNaira, level);
    const personDays = scalePersonDays(base.standardPersonDays, base.code, level);
    const durationDays = Math.max(1, Math.ceil(personDays / CREW_SIZE));
    return {
      code: base.code,
      title: base.title,
      trade: base.trade,
      amountNaira,
      personDays,
      curingDays: base.curingDays,
      weatherSensitive: base.weatherSensitive,
      durationDays,
    };
  });

  let itemsTotalKobo = 0;
  let supervisionTotalKobo = 0;

  const mappedStagesInput = stages.map((st) => {
    const stageKobo = nairaToKobo(st.amountNaira);
    if (!Number.isSafeInteger(stageKobo) || stageKobo < 0) {
      throw new Error(`Unsafe stage kobo amount for ${st.code}`);
    }
    const supKobo = Math.floor((stageKobo * SUPERVISION_PCT) / 100);
    itemsTotalKobo += stageKobo;
    supervisionTotalKobo += supKobo;
    return {
      code: st.code,
      title: st.title,
      trade: st.trade,
      amount_kobo: stageKobo,
      supervision_kobo: supKobo,
      duration_days: st.durationDays,
      curing_days: st.curingDays,
      weather_sensitive: st.weatherSensitive,
      person_days: st.personDays,
      crew_size: CREW_SIZE,
    };
  });

  const grandTotalKobo = itemsTotalKobo + supervisionTotalKobo;
  if (!Number.isSafeInteger(grandTotalKobo)) {
    throw new Error("Grand total kobo exceeded safe integer");
  }

  const title = `2-bedroom bungalow, ${location.locationLabel}`;
  const beginInput: Record<string, unknown> = {
    title,
    location_label: location.locationLabel,
    currency: "NGN",
    supervision_pct: SUPERVISION_PCT,
    supervision_total_kobo: supervisionTotalKobo,
    crew_size: CREW_SIZE,
    stages: mappedStagesInput,
  };

  return {
    level,
    location,
    title,
    crewSize: CREW_SIZE,
    supervisionPct: SUPERVISION_PCT,
    itemsTotalKobo,
    supervisionTotalKobo,
    grandTotalKobo,
    stages,
    beginInput,
  };
}
