import type { BeginEstimate } from './beginMapping';

/** Shown in the app as "Use an example" and used in tests. Replace with your real estimate. */
export const BEGIN_EXAMPLE: BeginEstimate = {
  title: '3-bedroom bungalow',
  location: 'Gwarinpa, Abuja',
  crewSize: 6,
  supervisionPct: 5,
  items: [
    { stage: 'SUB', description: 'Excavation and strip foundation', amountNaira: 3_200_000, personDays: 90 },
    { stage: 'SUP', description: 'Columns, beams, slab and blockwork', amountNaira: 7_800_000, personDays: 260 },
    { stage: 'ROF', description: 'Roof trusses and aluminium sheets', amountNaira: 2_400_000, personDays: 60 },
    { stage: 'MEP', description: 'Conduit, wiring and plumbing', amountNaira: 1_900_000, personDays: 70 },
    { stage: 'FIN', description: 'Plaster, tiles, paint, doors', amountNaira: 4_300_000, personDays: 180 },
    { stage: 'EXT', description: 'Fence, gate and paving', amountNaira: 1_500_000, personDays: 50 },
  ],
};
