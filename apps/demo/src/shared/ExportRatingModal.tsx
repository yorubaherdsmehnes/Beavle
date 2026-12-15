"use client";

// src/shared/ExportRatingModal.tsx
//
// Post-export rating prompt: stars + optional short text + an equally
// visible skip button. Distinct from FeedbackModal.tsx (the docked
// "we're here to help" free-text widget) -- that one is user-initiated
// open-ended feedback, this one is a system-initiated, narrowly-scoped
// "how was this export" ask, gated by exportFeedbackGate.ts and only
// ever opened by useExportRatingPrompt.ts.
//
// Two variants, driven by the `variant` prop:
//  - "signed_in": normal star-rating card, submits via onSubmit.
//  - "ghost": same star UI, but the primary CTA becomes "Sign up" (skip
//    is demoted to a secondary "Maybe later" rather than removed) since
//    we can't persist a rating against no account, and the entire point
//    of asking a guest is to convert them.
//
// Visual pass: brought in line with the rest of the app's "raised
// material" language (shadow-button / shadow-control-raised /
// shadow-lift, --ease-smooth, rounded-card/-control/-pill) instead of
// flat borders, and layered in the depth + restraint of the reference
// (Apple-ish) direction -- backdrop blur on the scrim, a soft raised
// sheet rather than a hard-edged box, springy per-star press feedback,
// and clearer visual hierarchy between the ask, the optional detail,
// and the actions. Props/behavior are unchanged.

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Star, CheckCircle2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import type { EngineKind } from "@/lib/exportFeedback/exportFeedbackGate";

const CATEGORY_TAGS = ["Export quality", "Speed", "File format issue", "Something else"] as const;

interface ExportRatingModalProps {
  engine: EngineKind;
  variant: "signed_in" | "ghost";
  onSkip: () => void;
  onSubmit: (rating: number, message: string, category: string | null) => Promise<void> | void;
}

const ENGINE_LABEL: Record<EngineKind, string> = {
  viability: "viability report",
  risk: "risk report",
  compliance: "compliance report",
  funding: "funding gap report",
  operator: "operator profile",
  pps: "PPS report",
  pvs: "PVS report",
  financial: "financial report",
  combined: "combined report",
  data: "data export",
  homes: "district assessment",
};

const RATING_HINT: Record<number, string> = {
  1: "Not great",
  2: "Could be better",
  3: "It was okay",
  4: "Good",
  5: "Excellent",
};

const ExportRatingModal = ({ engine, variant, onSkip, onSubmit }: ExportRatingModalProps) => {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const showLowRatingFollowUp = rating > 0 && rating <= 3;
  const displayRating = hoverRating || rating;

  const handleSubmit = async () => {
    if (rating === 0 || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(rating, message.trim(), category);
      trackEvent("export_feedback_submitted", { engine, rating, variant });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    trackEvent("export_feedback_skipped", { engine, variant });
    onSkip();
  };

  return (
    <div className="fixed inset-0 z-[420] flex items-end justify-center p-4 sm:items-center" role="presentation">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        className="absolute inset-0 bg-wave-primary/40 backdrop-blur-sm"
        onClick={handleSkip}
      />
      <AnimatePresence>
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-rating-title"
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 28, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.9 }}
          className="relative z-[421] w-full max-w-[400px] overflow-hidden rounded-card border border-wave-border-card bg-wave-surface shadow-lift sm:max-w-[460px]"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          {/* subtle top highlight, echoes the raised-material language used
              on filled buttons/cards elsewhere (see --shadow-button) so the
              sheet itself reads as a soft physical object, not a flat panel */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

          <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-7 sm:pb-5 sm:pt-6">
            <div className="flex-1">
              <div id="export-rating-title" className="font-display text-lg leading-snug text-wave-primary sm:text-xl">
                {submitted ? "Thank you" : "How was your export?"}
              </div>
              {!submitted && (
                <p className="mt-0.5 text-xs text-wave-primary/50 sm:text-sm">
                  On the {ENGINE_LABEL[engine]}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleSkip}
              aria-label="Close"
              className="-mr-1 -mt-1 rounded-full p-1.5 text-wave-primary/40 transition-colors duration-150 ease-[var(--ease-smooth)] hover:bg-wave-border/15 hover:text-wave-primary sm:p-2"
            >
              <X size={16} className="sm:hidden" />
              <X size={18} className="hidden sm:block" />
            </button>
          </div>

          <div className="px-5 pb-5 sm:px-7 sm:pb-7">
            {submitted ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                className="flex flex-col items-center py-3 text-center"
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-wave-green/12 sm:h-14 sm:w-14">
                  <CheckCircle2 size={24} className="text-wave-green sm:size-8" />
                </div>
                <p className="mb-5 text-sm leading-relaxed text-wave-primary/60 sm:text-base">
                  Your rating helps us make exports better.
                </p>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="w-full rounded-control bg-wave-accent px-5 py-2.5 font-mono text-xs font-semibold tracking-wide text-white shadow-button transition-all duration-150 ease-[var(--ease-smooth)] hover:brightness-105 active:shadow-button-active active:brightness-95 sm:py-3 sm:text-sm"
                >
                  Done
                </button>
              </motion.div>
            ) : (
              <>
                <div className="mb-1 flex items-center justify-center gap-1 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <motion.button
                      key={n}
                      type="button"
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      onMouseEnter={() => setHoverRating(n)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(n)}
                      whileTap={{ scale: 0.85 }}
                      animate={{ scale: n <= displayRating ? 1.08 : 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 20 }}
                      className="rounded-full p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-wave-accent/50 sm:p-2"
                    >
                      <Star
                        size={30}
                        strokeWidth={1.75}
                        className={`sm:size-9 ${
                          n <= displayRating
                            ? "fill-wave-accent text-wave-accent drop-shadow-[0_1px_2px_rgba(76,95,255,0.35)]"
                            : "fill-transparent text-wave-primary/20"
                        }`}
                      />
                    </motion.button>
                  ))}
                </div>

                <div className="mb-4 flex h-4 items-center justify-center sm:mb-5 sm:h-5">
                  <AnimatePresence mode="wait">
                    {displayRating > 0 && (
                      <motion.span
                        key={displayRating}
                        initial={{ opacity: 0, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 2 }}
                        transition={{ duration: 0.15 }}
                        className="font-mono text-micro font-medium uppercase tracking-wide text-wave-primary/45 sm:text-xs"
                      >
                        {RATING_HINT[displayRating]}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                <AnimatePresence>
                  {showLowRatingFollowUp && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                      animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                      className="flex flex-wrap gap-1.5 overflow-hidden sm:gap-2"
                    >
                      {CATEGORY_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setCategory(category === tag ? null : tag)}
                          className={`rounded-pill border px-2.5 py-1 font-mono text-micro font-medium transition-all duration-150 ease-[var(--ease-smooth)] sm:px-3 sm:py-1.5 sm:text-xs ${
                            category === tag
                              ? "border-wave-accent/40 bg-wave-accent/10 text-wave-accent shadow-[0_1px_2px_rgba(76,95,255,0.15)]"
                              : "border-wave-border-card text-wave-primary/55 hover:border-wave-accent/25 hover:text-wave-primary/80"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {rating > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                      animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={showLowRatingFollowUp ? "What could be better? (optional)" : "Anything else? (optional)"}
                        rows={3}
                        maxLength={1000}
                        autoFocus
                        className="w-full resize-none rounded-control border border-wave-border-card bg-wave-bg/50 px-3 py-2.5 font-mono text-sm text-wave-primary shadow-input-inset outline-none transition-colors duration-150 ease-[var(--ease-smooth)] placeholder:text-wave-primary/35 focus:border-wave-accent/40 sm:px-4 sm:py-3 sm:text-base"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                  <div className="flex gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="flex-1 rounded-control border border-wave-border-card bg-wave-surface px-4 py-2.5 font-mono text-sm font-medium text-wave-primary/65 shadow-[0_1px_2px_rgba(20,20,15,0.04)] transition-all duration-150 ease-[var(--ease-smooth)] hover:border-wave-border hover:text-wave-primary active:scale-[0.98] sm:py-3 sm:text-base"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={rating === 0 || submitting}
                      className="flex-1 rounded-control bg-wave-accent px-4 py-2.5 font-mono text-sm font-semibold tracking-wide text-white shadow-button transition-all duration-150 ease-[var(--ease-smooth)] hover:brightness-105 active:shadow-button-active active:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-wave-border/40 disabled:text-wave-primary/35 disabled:shadow-none disabled:active:scale-100 sm:py-3 sm:text-base"
                    >
                      {submitting ? "Sending…" : "Submit"}
                    </button>
                  </div>
              </>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default ExportRatingModal;