/** A contractor can report up to 99%. Only the owner certifies 100%, and only with evidence on the stage. */
export function capReportedProgress(requested: number): number {
  if (!Number.isInteger(requested) || requested < 0 || requested > 100) {
    throw new Error('Progress must be a whole number from 0 to 100.');
  }
  return Math.min(requested, 99);
}

export interface WeightedStage { progressPct: number; durationDays: number | null; plannedKobo: number }

/**
 * Overall progress, weighted so a big stage counts for more than a small one.
 * Weight is working days when every stage has them, otherwise planned cost, otherwise every stage counts the same.
 */
export function overallProgress(stages: WeightedStage[]): number {
  if (stages.length === 0) return 0;
  const useDays = stages.every((s) => s.durationDays != null && s.durationDays > 0);
  const useCost = !useDays && stages.some((s) => s.plannedKobo > 0);
  const weight = (s: WeightedStage) => (useDays ? (s.durationDays as number) : useCost ? s.plannedKobo : 1);
  const total = stages.reduce((a, s) => a + weight(s), 0);
  if (total <= 0) return 0;
  const done = stages.reduce((a, s) => a + weight(s) * Math.min(100, Math.max(0, s.progressPct)), 0);
  return Math.round(done / total);
}
