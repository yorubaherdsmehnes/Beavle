"use client";

// src/hooks/useExportRatingPrompt.ts
//
// Owns all persistence + modal-open state for the post-export rating
// prompt. exportFeedbackGate.ts stays pure (state in, decision out); this
// hook is where that state actually comes from and where the decision's
// consequences (open the modal, POST the rating, bump counters) happen.
//
// Persistence is localStorage-only for the GATING state (counts,
// lastShownAt/outcome) for BOTH signed-in and ghost users -- a signed-in
// user's *ratings* still go to Supabase (via logExportRating), but there
// is deliberately no server-side round trip just to decide "should I show
// this modal," that would turn every single export into a blocking
// network call before the user even gets their file. Keyed by user id
// for signed-in users (so switching accounts on the same browser doesn't
// share state) and a fixed ghost key for anonymous ones. Per the gate
// module's own notes, ghost gating additionally applies a hard
// once-per-tab-session cap, tracked in a plain module-level variable
// (not localStorage) since "session" here means "this tab is still
// open," not "this browser profile."
//
// Call notifyExport(engine) right after a successful export (see
// EngineActionsMenu.tsx's three export handlers). It's always safe to
// call -- the gate decides whether anything actually happens.

import { useCallback, useEffect, useState } from "react";
import { useUser } from "./useUser";
import { useEntitlement } from "./useEntitlement";
import {
  evaluateExportFeedbackGate,
  bandFromRank,
  type EngineKind,
  type GateState,
} from "@/lib/exportFeedback/exportFeedbackGate";
import { getRankedTier } from "@/lib/entitlements/rankedTiers";
import { logExportRating } from "@/lib/engine-session/client";
import { trackEvent } from "@/lib/analytics";

const GHOST_STORAGE_KEY = "wave_export_feedback_ghost_v1";

// A guest's rating from ExportRatingModal.tsx (ghost variant), stashed
// here when they hit "Sign up" so it survives the redirect through
// /login and can be written to export_feedback_ratings once we have a
// user_id to attach it to. Without this, a guest's stars + message were
// silently thrown away every time -- there was no other path for a
// signed-out rating to reach the database (see the ghost note in the
// export_feedback_ratings migration).
const PENDING_GUEST_RATING_KEY = "wave_pending_export_rating_v1";

interface PendingGuestRating {
  engine: EngineKind;
  rating: number;
  message: string;
  category: string | null;
}

function readPendingGuestRating(): PendingGuestRating | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_GUEST_RATING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGuestRating;
    // A guest who clicked "Sign up" without picking any stars has
    // nothing worth persisting.
    if (!parsed || typeof parsed.rating !== "number" || parsed.rating <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePendingGuestRating(pending: PendingGuestRating | null) {
  if (typeof window === "undefined") return;
  try {
    if (pending) {
      window.localStorage.setItem(PENDING_GUEST_RATING_KEY, JSON.stringify(pending));
    } else {
      window.localStorage.removeItem(PENDING_GUEST_RATING_KEY);
    }
  } catch {
    // Storage full/disabled -- worst case the guest's rating just
    // doesn't survive the redirect, same as before this fix.
  }
}

interface StoredGateState {
  counts: Partial<Record<EngineKind, number>>;
  lastShownAt: number | null;
  lastShownOutcome?: "submitted" | "skipped";
}

const EMPTY_STATE: StoredGateState = { counts: {}, lastShownAt: null };

// Not persisted across tabs/reloads on purpose, see module comment.
let ghostSessionShowCount = 0;

function storageKey(userId: string | null): string {
  return userId ? `wave_export_feedback_${userId}_v1` : GHOST_STORAGE_KEY;
}

function readState(userId: string | null): StoredGateState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as StoredGateState;
    return { counts: parsed.counts ?? {}, lastShownAt: parsed.lastShownAt ?? null, lastShownOutcome: parsed.lastShownOutcome };
  } catch {
    return EMPTY_STATE;
  }
}

function writeState(userId: string | null, state: StoredGateState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    // Storage full/disabled -- gating just falls back to "always
    // eligible on threshold," not worth surfacing to the user.
  }
}

interface PromptState {
  open: boolean;
  engine: EngineKind;
  variant: "signed_in" | "ghost";
}

export function useExportRatingPrompt() {
  const { user } = useUser();
  const { tier } = useEntitlement();
  const [prompt, setPrompt] = useState<PromptState | null>(null);

  const userId = user?.id ?? null;

  // Flush a pending guest rating the moment we have an authenticated
  // user -- covers both "just finished signing up from the modal" and,
  // as a safety net, any earlier browser session where the redirect
  // through /login happened but this effect hadn't run yet.
  useEffect(() => {
    if (!user) return;
    const pending = readPendingGuestRating();
    if (!pending) return;
    writePendingGuestRating(null); // clear first so a failed write can't retry-loop forever
    void logExportRating(user.id, pending.engine, pending.rating, pending.message, pending.category);
  }, [user]);

  const notifyExport = useCallback(
    (engine: EngineKind) => {
      const stored = readState(userId);
      const nextCounts: Partial<Record<EngineKind, number>> = {
        ...stored.counts,
        [engine]: (stored.counts[engine] ?? 0) + 1,
      };

      let band: GateState["band"];
      if (user) {
        // tier is a RankedTierId (or "free" -- no live row), bandFromRank
        // needs an actual rank; "free" itself is already rank 0's
        // behaviour, so map it straight to band "free" rather than
        // looking up a tier row that doesn't exist for it.
        band = tier === "free" ? "free" : bandFromRank(getRankedTier(tier).rank);
      }

      const gateState: GateState = {
        signedIn: !!user,
        band,
        exportCountForEngine: nextCounts[engine] ?? 0,
        lastShownAt: stored.lastShownAt,
        lastShownOutcome: stored.lastShownOutcome,
        sessionShowCount: ghostSessionShowCount,
      };

      const result = evaluateExportFeedbackGate(engine, gateState);

      if (!result.shouldShow) {
        // Still persist the incremented count even when not showing, so
        // counts accumulate correctly toward the next eligibility check.
        writeState(userId, { ...stored, counts: nextCounts });
        return;
      }

      // Reset the counter for this engine (and stash the pending
      // "shown" write -- lastShownAt/outcome get finalized once the user
      // actually submits or skips, see handleSubmit/handleSkip below) so
      // repeated notifyExport calls before the user acts don't re-open
      // the modal.
      writeState(userId, { ...stored, counts: { ...nextCounts, [engine]: 0 } });
      if (!user) ghostSessionShowCount += 1;

      trackEvent("export_feedback_prompt_shown", { engine, variant: result.variant });
      setPrompt({ open: true, engine, variant: "signed_in" });
    },
    [user, userId, tier],
  );

  const dismiss = useCallback(
    (outcome: "submitted" | "skipped") => {
      const stored = readState(userId);
      writeState(userId, { ...stored, lastShownAt: Date.now(), lastShownOutcome: outcome });
      setPrompt(null);
    },
    [userId],
  );

  const handleSkip = useCallback(() => {
    dismiss("skipped");
  }, [dismiss]);

  // Called from the "ghost" variant's "Sign up" CTA. Stashes whatever
  // the guest had entered (if anything) so it can be written once they
  // have an account, then dismisses the prompt like a skip -- signing
  // up isn't a completed rating yet, so the normal skip cooldown/gate
  // bookkeeping still applies.
  const handleSignUp = useCallback(
    (rating: number, message: string, category: string | null) => {
      if (prompt && rating > 0) {
        writePendingGuestRating({ engine: prompt.engine, rating, message, category });
      }
      dismiss("skipped");
    },
    [prompt, dismiss],
  );

  const handleSubmit = useCallback(
    async (rating: number, message: string, category: string | null) => {
      if (user && prompt) {
        await logExportRating(user.id, prompt.engine, rating, message, category);
      }
      dismiss("submitted");
    },
    [user, prompt, dismiss],
  );

  return {
    prompt,
    notifyExport,
    handleSkip,
    handleSubmit,
    handleSignUp,
  };
}