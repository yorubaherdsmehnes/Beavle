// @ts-nocheck
// Plain-English funding notes. Text only: every number in it comes from the API result.
import { fmtMoney } from "./exportOrchestration";

export function deriveFundingStrategy(sim, funding, district, currency = "NGN") {
  const notes = [];
  if (funding.shortfallMonths > 0) {
    notes.push(
      `You'll need a loan or bridge financing of at least ${fmtMoney(funding.peakGap, currency)}, ready by month ${funding.peakMonth} of the 24-month plan.`,
    );
    notes.push(
      `Expect to need that extra money for ${funding.shortfallMonths} of the 24 months, plan for a longer-term loan, not a short overdraft.`,
    );
  } else {
    notes.push(
      "Your own capital covers every month of spending in the base case, you shouldn't need outside financing.",
    );
  }
  if (district.absorption === "Fast") {
    notes.push(
      "Homes here tend to sell quickly, so you can start collecting buyer deposits early in construction to reduce how much you need to borrow.",
    );
  } else if (district.absorption === "Slow") {
    notes.push(
      "Homes here tend to sell slowly, so don't count on buyer deposits to cover costs, plan to fund this mostly with your own money or a loan through to completion.",
    );
  } else {
    notes.push(
      "Homes here sell at a moderate pace, expect a mix of buyer deposits during construction and the rest collected once units are ready.",
    );
  }
  if (sim.overrunProbability > 0.3) {
    notes.push(
      `There's a ${(sim.overrunProbability * 100).toFixed(0)}% chance costs run higher than planned, keep extra money set aside on top of the financing above.`,
    );
  }
  return notes;
}
