
export type EngineKind =
  | "viability"
  | "risk"
  | "compliance"
  | "funding"
  | "operator"
  | "pps"
  | "pvs"
  | "financial"
  | "combined"
  | "data"
  | "homes";

/** Collapses RankedTierId's rank (see rankedTiers.ts) into the 3 bands
 *  the feedback-frequency spec actually cares about. */
export type SubscriptionBand = "free" | "paid" | "waves";

export function bandFromRank(rank: number): SubscriptionBand {
  if (rank >= 3) return "waves";
  if (rank >= 1) return "paid";
  return "free";
}

/** Engines that should never trigger the rating prompt, regardless of
 *  count/cooldown state.
 *
 *  - "funding": funding-gap-only PDF is frequently pulled mid-flow as a
 *    quick check (e.g. re-exporting after tweaking one input), not a
 *    considered "I'm done, here's my deliverable" moment the way a
 *    combined/viability export is. Nagging on every tweak-and-re-export
 *    cycle would be the single most annoying way to trip this feature.
 *  Add future exemptions here (with a reason) rather than special-casing
 *  them at each call site. */
const EXEMPT_ENGINES: ReadonlySet<EngineKind> = new Set(["funding"]);

/** Per-engine export count required before the prompt becomes eligible
 *  again, keyed by band. Ghost gets a lower bar (2 instead of 3) since
 *  we want more shots at conversion before a session-only visitor
 *  disappears for good. */
const THRESHOLD_BY_BAND: Record<SubscriptionBand | "ghost", number> = {
  ghost: 2,
  free: 3,
  paid: 3,
  waves: 3,
};

/** Daily ceiling: the prompt can show at most once per this many days,
 *  even if every other rule says "eligible." This is the frequency
 *  spec's "free sees it every day, paid every 2 days, waves every 4"
 *  rule -- expressed as a minimum gap since the *last time shown*
 *  (submitted OR skipped), not a calendar-day reset, so "every day"
 *  means "at least 24h since last shown," not "once per calendar date." */
const MIN_DAYS_BETWEEN_SHOWS: Record<SubscriptionBand | "ghost", number> = {
  ghost: 0, // no day-based floor for ghosts, see SESSION CAP below instead
  free: 1,
  paid: 2,
  waves: 4,
};

/** Cooldown applied specifically after a SKIP (not a submit) -- shorter
 *  than a submit's cooldown since skipping just means "not right now,"
 *  not "leave me alone." Submits get a longer suppression (see
 *  SUBMIT_COOLDOWN_DAYS) since we already got what we needed. */
const SKIP_COOLDOWN_DAYS: Record<SubscriptionBand | "ghost", number> = {
  ghost: 0, // ghosts have no persistent cooldown, see module note below
  free: 3,
  paid: 7, // 1 week
  waves: 14, // 2 weeks
};

/** Cooldown after a genuine SUBMIT -- we got the data, no need to ask
 *  again soon regardless of band. Longer than any skip cooldown. */
const SUBMIT_COOLDOWN_DAYS = 21;

/** Ghost users have no persistent identity, so "cooldown" can't mean
 *  "suppressed until N days from now" the way it does for an account --
 *  localStorage can be wiped at any time, and the whole point of asking
 *  a ghost is to catch them before they disappear. Per spec: no
 *  permanent dismiss for ghosts, they keep getting asked (bounded only
 *  by the per-engine threshold above) until they either sign up or
 *  leave. The one throttle that DOES apply is a hard per-session cap,
 *  so a ghost firing off five exports in two minutes doesn't get the
 *  modal five times before any day-based logic would even matter. */
const GHOST_MAX_PER_SESSION = 1;

export interface GateState {
  /** Signed-in status. Ghosts (signedIn: false) use session-only state,
   *  see GhostState below. */
  signedIn: boolean;
  /** Only meaningful when signedIn. */
  band?: SubscriptionBand;
  /** Per-engine export counts since the prompt was last shown (any
   *  outcome), reset to 0 on every show. Only the engine just exported
   *  to needs to be checked/incremented by the caller; this module just
   *  reads the one relevant count. */
  exportCountForEngine: number;
  /** Epoch ms of the last time the prompt was shown (submitted or
   *  skipped), across ALL engines -- the daily ceiling and skip cooldown
   *  are both global, not per-engine, so a heavy multi-format user in
   *  one sitting isn't hit by PDF's counter today and CSV's tomorrow. */
  lastShownAt: number | null;
  /** Whether that last showing ended in a skip (vs. a submit) -- decides
   *  which cooldown table applies. Null/undefined if never shown. */
  lastShownOutcome?: "submitted" | "skipped";
  /** Ghost-only: how many times the modal has already shown this
   *  browser session (reset on tab close, not persisted). */
  sessionShowCount?: number;
}

export interface GateResult {
  shouldShow: boolean;
  /** Which variant of the modal to render, drives copy + CTA logic in
   *  ExportRatingModal.tsx. */
  variant: "signed_in" | "ghost";
  /** Why not, when shouldShow is false -- purely diagnostic/for tests,
   *  never shown to the user. */
  reason?: string;
}

function daysSince(epochMs: number, now: number): number {
  return (now - epochMs) / (1000 * 60 * 60 * 24);
}

export function evaluateExportFeedbackGate(
  engine: EngineKind,
  state: GateState,
  now: number = Date.now(),
): GateResult {
  const variant: GateResult["variant"] = state.signedIn ? "signed_in" : "ghost";

  if (EXEMPT_ENGINES.has(engine)) {
    return { shouldShow: false, variant, reason: `engine "${engine}" is exempt` };
  }

  if (!state.signedIn) {
    // Ghost path: no day-based cooldown table, just threshold + hard
    // per-session cap (see module note on GHOST_MAX_PER_SESSION).
    if ((state.sessionShowCount ?? 0) >= GHOST_MAX_PER_SESSION) {
      return { shouldShow: false, variant, reason: "ghost session cap reached" };
    }
    if (state.exportCountForEngine < THRESHOLD_BY_BAND.ghost) {
      return { shouldShow: false, variant, reason: "below ghost per-engine threshold" };
    }
    return { shouldShow: true, variant };
  }

  const band = state.band ?? "free";

  if (state.exportCountForEngine < THRESHOLD_BY_BAND[band]) {
    return { shouldShow: false, variant, reason: `below ${band} per-engine threshold` };
  }

  if (state.lastShownAt !== null) {
    const elapsedDays = daysSince(state.lastShownAt, now);

    // Skip-specific cooldown takes priority when the last showing was a
    // skip -- it's typically longer than the daily ceiling for paid/waves
    // bands, so checking the ceiling alone would under-suppress.
    if (state.lastShownOutcome === "skipped" && elapsedDays < SKIP_COOLDOWN_DAYS[band]) {
      return { shouldShow: false, variant, reason: `within ${band} skip cooldown` };
    }
    if (state.lastShownOutcome === "submitted" && elapsedDays < SUBMIT_COOLDOWN_DAYS) {
      return { shouldShow: false, variant, reason: "within submit cooldown" };
    }
    // Daily ceiling applies regardless of outcome, as the final floor.
    if (elapsedDays < MIN_DAYS_BETWEEN_SHOWS[band]) {
      return { shouldShow: false, variant, reason: `within ${band} daily ceiling` };
    }
  }

  return { shouldShow: true, variant };
}