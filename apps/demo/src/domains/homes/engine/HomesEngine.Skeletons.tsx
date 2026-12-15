// @ts-nocheck
"use client";
// Part of the HomesEngine module split. Small shared presentational
// pieces used from the main engine and from DistrictCard: the toolkit
// upsell prompt, the toast stack, and skeleton loaders.
import { useState, useEffect, useContext, useMemo } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ChevronDown, Info, X } from "lucide-react";
import { ThemeContext, T } from "../lib/sharedUi";

// Shown in place of the capital drawdown chart + BOQ donut panel for a
// brief, deliberate moment while that data finishes assembling. Not a
// generic spinner: the bars themselves foreshadow the bar/area chart
// about to appear, so the wait reads as "this is being built precisely
// for you" rather than "something is stuck." Apple-Watch-activity-ring
// styling cues: single accent color, soft motion, no harsh easing.
export function ChartBuildingLoader({ label = "Building your capital plan" }) {
  const T = useContext(ThemeContext);
  const bars = [0, 1, 2, 3, 4];
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        minHeight: 260,
        animation: "chartLoaderFade 0.4s ease-out both",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 6,
          height: 34,
        }}
      >
        {bars.map((i) => (
          <span
            key={i}
            style={{
              width: 6,
              height: "100%",
              borderRadius: 3,
              background: T.accent,
              transformOrigin: "bottom",
              animation: "chartBarGrow 1s ease-in-out infinite",
              animationDelay: `${i * 110}ms`,
            }}
          />
        ))}
      </div>
      <div
        style={{
          fontSize: 14,
          fontWeight: 600,
          fontFamily: T.display,
          color: T.sec,
          letterSpacing: 0.2,
        }}
      >
        {label}…
      </div>
    </div>
  );
}

export function ToolkitPrompt({ onClose, onContinue }) {
  const T = useContext(ThemeContext);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="toolkit-prompt-title"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        background: "rgba(10, 12, 14, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        animation: "fadeIn 0.15s ease-out",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(92vw, 380px)",
          background: T.raised,
          border: `1px solid ${T.borderCard}`,
          borderRadius: 16,
          padding: 22,
          boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
          animation: "fadeUp 0.2s ease-out both",
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            background: `${T.accent}18`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
          }}
        >
          <Info size={16} color={T.accent} />
        </div>
        <div
          id="toolkit-prompt-title"
          style={{
            fontFamily: T.display,
            fontSize: 17,
            fontWeight: 800,
            color: T.pri,
            marginBottom: 6,
          }}
        >
          This estimate already has you covered
        </div>
        <div
          style={{
            fontSize: 14,
            color: T.sec,
            lineHeight: 1.55,
            marginBottom: 20,
          }}
        >
          We recommend a land size for you automatically, no input needed. For a
          more detailed plan built around your own land size, our full toolkit
          can take it from here.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button
            onClick={onContinue}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 999,
              border: "none",
              background: T.accent,
              color: T.accentOn,
              fontSize: 14.5,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: T.shadowButton,
            }}
          >
            Continue to toolkit
          </button>
          <button
            onClick={onClose}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 999,
              border: "none",
              background: "none",
              color: T.sec,
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            No thanks, keep the estimate
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  const T = useContext(ThemeContext);
  if (!toasts.length) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: 14,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 100,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        width: "min(92vw, 460px)",
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="button"
          tabIndex={0}
          aria-label="Dismiss notification"
          onClick={() => onDismiss(t.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onDismiss(t.id);
            }
          }}
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: "14px 18px",
            borderRadius: 10,
            cursor: "pointer",
            // Toasts used to be a faint ~11%-opacity tint of the tone
            // color, which read as barely-there against either theme's
            // background. They're now fully opaque, using the *inverse*
            // of the current theme (solid white on dark mode, solid
            // black on light mode) so a toast always has the maximum
            // contrast available against whatever's behind it, in
            // either mode. The tone color moves to a left accent bar
            // instead, so warn/info/default are still distinguishable.
            background: T.isLight ? "#0E1116" : "#FFFFFF",
            borderTop: "none",
            borderRight: "none",
            borderBottom: "none",
            borderLeft: `4px solid ${t.tone === "warn" ? T.red : t.tone === "info" ? T.blue : T.accent}`,
            boxShadow: "0 8px 28px rgba(0,0,0,0.45)",
            animation: "toastIn 0.18s ease-out",
          }}
        >
          {t.tone === "warn" && (
            <AlertTriangle
              size={15}
              color={T.red}
              style={{ flexShrink: 0, marginTop: 2 }}
            />
          )}
          {t.tone === "info" && (
            <Info
              size={15}
              color={T.blue}
              style={{ flexShrink: 0, marginTop: 2 }}
            />
          )}
          <div
            style={{
              fontSize: 14,
              fontWeight: t.tone === "warn" ? 700 : 600,
              // Text color is the inverse of the toast background above
              // (dark text on the opaque white toast, light text on the
              // opaque black one), so it stays legible in both modes.
              color: T.isLight ? "#FFFFFF" : "#0E1116",
              lineHeight: 1.5,
            }}
          >
            {t.message}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Phase 1: cycling status text ----------
// Deliberately paced to feel like real staged work (reading -> screening ->
// simulating -> scoring -> ranking) rather than a decorative flicker. Each
// phrase names the stage plainly so the user always knows what's happening.
// Phrases carry a relative `weight`, heavier stages (Monte Carlo, scoring
// hundreds of outcomes) hold on screen longer than light ones (reading
// inputs), plus a bit of per-run jitter so the exact same run never ticks
// at an identical, obviously-fake cadence twice.
export const PROCESSING_STAGES = [
  { text: "Reading your inputs…", weight: 0.55 },
  { text: (city) => `Loading district data for ${city}…`, weight: 0.75 },
  {
    text: (city, n) =>
      `Screening ${n || "every"} district${n === 1 ? "" : "s"} against your budget…`,
    weight: 1.15,
  },
  { text: "Checking land-size minimums…", weight: 0.7 },
  { text: "Searching each district for its best-fit plot size…", weight: 1.3 },
  { text: "Running Monte Carlo scenarios…", weight: 1.9 },
  { text: "Simulating hundreds of what-could-happen outcomes…", weight: 1.7 },
  { text: "Scoring against 8 weighted indicators…", weight: 1.25 },
  { text: "Comparing every ranking strategy…", weight: 1.0 },
  { text: "Ranking your top districts…", weight: 0.85 },
];
export function buildProcessingPhrases(city, districtCount) {
  return PROCESSING_STAGES.map((s) => ({
    text: typeof s.text === "function" ? s.text(city, districtCount) : s.text,
    weight: s.weight,
  }));
}
// Turns weighted stages into concrete per-phrase durations for one run:
// base * weight, plus +/-15% jitter so heavier stages read as taking real
// work rather than everything ticking at one identical interval.
export function rollPhraseDurations(phrases, baseMs) {
  return phrases.map((p) => {
    const jitter = 0.85 + Math.random() * 0.3; // 0.85x – 1.15x
    return Math.round(baseMs * p.weight * jitter);
  });
}
export const STATUS_PHRASE_MS_FULL = 1300;
export const STATUS_PHRASE_MS_LIGHT = 650;
export function ProcessingStatusText({ city, districtCount, light, durations, closing = false }) {
  const T = useContext(ThemeContext);
  // Stay mounted briefly after `closing` flips so the overlay can fade out.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => setGone(true), 380);
    return () => clearTimeout(t);
  }, [closing]);
  const phrases = useMemo(() => {
    const full = buildProcessingPhrases(city, districtCount);
    return light ? full.slice(0, 4) : full;
  }, [city, districtCount, light]);
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    let idx = 0;
    let t;
    const step = () => {
      t = setTimeout(
        () => {
          idx = Math.min(idx + 1, phrases.length - 1);
          setI(idx);
          if (idx < phrases.length - 1) step();
        },
        durations?.[idx] ??
          (light ? STATUS_PHRASE_MS_LIGHT : STATUS_PHRASE_MS_FULL),
      );
    };
    step();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phrases, light, durations]);
  // Lock page scroll while the overlay is up so the page behind can't drift.
  useEffect(() => {
    if (closing) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [closing]);
  if (typeof document === "undefined" || gone) return null;
  // Working screen from the Beavle LOC8d demo: five terracotta bars rising and
  // falling in a wave, the current step beneath them, and one pip per step.
  // Fixed overlay (portal to <body>) so it never takes space in the page flow.
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: 24,
        textAlign: "center",
        background: "color-mix(in srgb, var(--ivory, #faf6ec) 88%, transparent)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        fontSize: "var(--fs-body, 1rem)",
        color: "var(--charcoal, #303438)",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        opacity: closing ? 0 : 1,
        transition: "opacity 0.35s ease",
        pointerEvents: closing ? "none" : "auto",
      }}
    >
      <style>{`
        @keyframes lcBar { 0%, 100% { transform: scaleY(.32); opacity: .55; } 50% { transform: scaleY(1); opacity: 1; } }
        @keyframes lcUp { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
        .lc-bars { display: flex; gap: 6px; height: 36px; }
        .lc-bars i { width: 6px; border-radius: 3px; background: var(--terracotta, #b0533a); transform-origin: bottom; animation: lcBar 1s ease-in-out infinite; }
        .lc-pips { display: flex; gap: 6px; }
        .lc-pips i { width: 6px; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--charcoal, #303438) 12%, transparent); }
        .lc-pips i.on { background: var(--terracotta, #b0533a); }
        @media (prefers-reduced-motion: reduce) { .lc-bars i { animation: none; } }
      `}</style>
      <div className="lc-bars" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} style={{ animationDelay: `${n * 110}ms` }} />
        ))}
      </div>
      <p key={i} style={{ margin: 0, animation: "lcUp .3s ease-out" }}>
        {phrases[i].text}
      </p>
      <div className="lc-pips" aria-hidden="true">
        {phrases.map((_, idx) => (
          <i key={idx} className={idx <= i ? "on" : ""} />
        ))}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Phase 2: structural "building up" skeleton ----------
// Grey blocks land in sequence (staggered) rather than a shimmer sweep, and
// each one is shaped like the real content it stands in for, a stat pill,
// a ranking row with its rank badge and score line, a chart's axis grid, a
// district card's header + detail rows, so the page's actual shape reads
// before any data does, not just generic rectangles.
export function SkeletonBlock({ h, w = "100%", delay = 0, radius = 8 }) {
  const T = useContext(ThemeContext);
  return (
    <div
      style={{
        height: h,
        width: w,
        borderRadius: radius,
        background: T.raised,
        border: `1px solid ${T.border}`,
        animation: `blockIn 0.35s ease-out both`,
        animationDelay: `${delay}ms`,
      }}
    />
  );
}
export function SkeletonLine({ w = "100%", h = 9, delay = 0 }) {
  const T = useContext(ThemeContext);
  return (
    <div
      style={{
        height: h,
        width: w,
        background: T.raised,
        borderRadius: 4,
        animation: "blockIn 0.3s ease-out both",
        animationDelay: `${delay}ms`,
      }}
    />
  );
}
export function ProcessingSkeleton({ light }) {
  const T = useContext(ThemeContext);
  // `light` = shortened re-run version (input tweak on an already-seen
  // result) vs. the fuller first-run version. Even the light version keeps
  // shape-accurate blocks, it's just fewer rows / a shorter stagger.
  const rowCount = light ? 3 : 5;
  const cardCount = 3;
  const statBarEnd = 4 * 150;
  const tableStart = statBarEnd + 200;
  const tableEnd = tableStart + rowCount * 150;
  const toggleStart = tableEnd + 150;
  const chartStart = toggleStart + 150;
  const chartEnd = chartStart + 300;
  const cardsStart = chartEnd + 200;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Results header: mirrors the real "Best Location/Capital Ranked"
          section title that leads into the ranking table below. */}
      <SkeletonLine w="46%" h={13} delay={0} />

      {/* Master ranking table: rows build downward, one at a time, each shaped
          like rank badge + district name + scenario badges. */}
      <div
        style={{
          background: T.surf,
          border: `1px solid ${T.border}`,
          borderRadius: 12,
          padding: 14,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          marginTop: 6,
        }}
      >
        <SkeletonLine w="45%" h={9} delay={tableStart - 100} />
        {Array.from({ length: rowCount }).map((_, i) => {
          const d = tableStart + i * 150;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                animation: "blockIn 0.32s ease-out both",
                animationDelay: `${d}ms`,
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: T.raised,
                  flexShrink: 0,
                }}
              />
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <SkeletonLine w={`${55 - i * 4}%`} h={10} />
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <SkeletonBlock h={16} w={28} radius={4} />
                <SkeletonBlock h={16} w={28} radius={4} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Scenario toggle: static UI, renders as real content immediately —
          only a thin divider placeholder while everything above builds. */}
      <div
        style={{
          height: 1,
          background: T.border,
          margin: "2px 0",
          animation: "blockIn 0.3s ease-out both",
          animationDelay: `${toggleStart}ms`,
        }}
      />

      {/* Comparison chart area: a soft shimmer sweep over placeholder bars,
          shaped like the real chart's axis rather than a circular motif --
          circles distort into flattened ellipses on a wide/short
          container, which read as broken rather than "loading". */}
      <div
        style={{
          height: light ? 140 : 240,
          borderRadius: 12,
          border: `1px solid ${T.border}`,
          background: T.surf,
          position: "relative",
          overflow: "hidden",
          animation: "blockIn 0.4s ease-out both",
          animationDelay: `${chartStart}ms`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-around",
            gap: "6%",
            padding: "18% 8% 14%",
          }}
        >
          {[0.4, 0.7, 0.5, 0.85, 0.35, 0.6].map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h * 100}%`,
                borderRadius: 6,
                background: T.raised,
              }}
            />
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(100deg, transparent 40%, ${T.accent}22 50%, transparent 60%)`,
            backgroundSize: "250% 100%",
            animation: "shimmerSweep 1.6s ease-in-out infinite",
          }}
        />
      </div>

      {/* District cards: outlines drop in one at a time, each already shaped
          like rank+name+badges header, a summary line, and a caveat line —
          so the card's real layout reads even while empty. */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 14,
          marginTop: 6,
        }}
      >
        {Array.from({ length: cardCount }).map((_, i) => {
          const d = cardsStart + i * 220;
          return (
            <div
              key={i}
              style={{
                border: `1px solid ${T.border}`,
                borderRadius: 12,
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 10,
                animation: "blockIn 0.35s ease-out both",
                animationDelay: `${d}ms`,
              }}
            >
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 8,
                    background: T.raised,
                    flexShrink: 0,
                  }}
                />
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <div
                      style={{
                        height: 14,
                        width: "34%",
                        background: T.raised,
                        borderRadius: 4,
                      }}
                    />
                    <div
                      style={{
                        height: 10,
                        width: 60,
                        background: T.raised,
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      height: 9,
                      width: "78%",
                      background: T.raised,
                      borderRadius: 4,
                    }}
                  />
                  <div
                    style={{
                      height: 8,
                      width: "48%",
                      background: T.raised,
                      borderRadius: 4,
                      opacity: 0.6,
                    }}
                  />
                </div>
                <div
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 4,
                    background: T.raised,
                    flexShrink: 0,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DistrictDetailSkeleton() {
  const T = useContext(ThemeContext);
  // Shaped to mirror the real expanded panel row-for-row: the sales-pace
  // pill toggle, the recommended-land stats panel, the money-needed
  // panel, then the drawdown chart with its text legend, then the BOQ
  // donut + breakdown rows -- same order, same panel boundaries, same
  // proportions as DistrictCardDetailTop/Bottom actually render, so the
  // shape never has to "resolve" into something different once real
  // content lands.
  const legendCopy = [
    { c: T.red, w: 96 },
    { c: T.green, w: 88 },
    { c: T.amber, w: 76 },
  ];
  const moneyRows = [T.blue, T.accent, T.purple, T.green, T.amber];

  return (
    <div style={{ paddingTop: 14 }}>
      {/* Sales pace scenario label + 3-segment pill toggle */}
      <SkeletonLine w="34%" h={12} delay={0} />
      <div
        style={{
          display: "flex",
          gap: 4,
          marginTop: 12,
          padding: 4,
          borderRadius: T.radius.pill,
          background: T.surf,
          animation: "blockIn 0.3s ease-out both",
          animationDelay: "60ms",
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 30,
              borderRadius: T.radius.pill,
              background: i === 0 ? `${T.accent}33` : "transparent",
            }}
          />
        ))}
      </div>

      {/* Recommended-land stats panel: 4 label/value rows */}
      <div
        style={{
          marginTop: 20,
          padding: 20,
          borderRadius: T.radius.md,
          background: T.raised,
          boxShadow: T.shadowFloat,
          animation: "blockIn 0.32s ease-out both",
          animationDelay: "120ms",
        }}
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              marginBottom: i === 3 ? 0 : 18,
              paddingBottom: i === 3 ? 0 : 18,
              borderBottom: i === 3 ? "none" : `1px solid ${T.borderLight}`,
            }}
          >
            <SkeletonLine w="38%" h={9} delay={160 + i * 60} />
            <div style={{ marginTop: 6 }}>
              <SkeletonLine w={`${52 - i * 5}%`} h={18} delay={160 + i * 60} />
            </div>
          </div>
        ))}
      </div>

      {/* Money-needed panel: primary stat + two secondary stats */}
      <div
        style={{
          marginTop: 16,
          padding: 20,
          borderRadius: T.radius.md,
          background: T.raised,
          boxShadow: T.shadowFloat,
          display: "flex",
          flexDirection: "column",
          gap: 18,
          animation: "blockIn 0.32s ease-out both",
          animationDelay: "420ms",
        }}
      >
        <div>
          <SkeletonLine w="42%" h={9} delay={460} />
          <div style={{ marginTop: 6 }}>
            <SkeletonLine w="58%" h={26} delay={460} />
          </div>
        </div>
        <div>
          <SkeletonLine w="48%" h={9} delay={520} />
          <div style={{ marginTop: 6 }}>
            <SkeletonLine w="30%" h={18} delay={520} />
          </div>
        </div>
        <div>
          <SkeletonLine w="52%" h={9} delay={580} />
          <div style={{ marginTop: 6 }}>
            <SkeletonLine w="26%" h={18} delay={580} />
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          paddingTop: 12,
          borderTop: `1px solid ${T.border}`,
        }}
      >
        <SkeletonLine w="46%" h={9} delay={700} />
        <div
          style={{
            height: 200,
            marginTop: 10,
            borderRadius: 10,
            border: `1px solid ${T.border}`,
            background: T.surf,
            position: "relative",
            overflow: "hidden",
            animation: "blockIn 0.4s ease-out both",
            animationDelay: "740ms",
          }}
        >
          {/* Horizontal gridlines, echoing the real chart's CartesianGrid */}
          {[0.22, 0.44, 0.66, 0.88].map((t, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: `${t * 100}%`,
                borderTop: `1px dashed ${T.border}`,
              }}
            />
          ))}
          {/* Two rising curves standing in for BOQ disbursement vs.
              capital inflow, with the same gradient-fill-under-a-line
              treatment as the real AreaChart. */}
          <svg
            viewBox="0 0 300 160"
            preserveAspectRatio="none"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              animation: "fadeIn 0.5s ease-out both",
              animationDelay: "820ms",
            }}
          >
            <defs>
              <linearGradient id="skelFillA" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={T.red} stopOpacity={0.22} />
                <stop offset="100%" stopColor={T.red} stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="skelFillB" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={T.green} stopOpacity={0.2} />
                <stop offset="100%" stopColor={T.green} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path
              d="M0,150 C60,140 90,90 150,70 C210,52 250,30 300,18 L300,160 L0,160 Z"
              fill="url(#skelFillA)"
            />
            <path
              d="M0,150 C60,140 90,90 150,70 C210,52 250,30 300,18"
              fill="none"
              stroke={T.red}
              strokeOpacity={0.5}
              strokeWidth={2}
            />
            <path
              d="M0,155 C60,150 90,115 150,95 C210,74 250,42 300,26 L300,160 L0,160 Z"
              fill="url(#skelFillB)"
            />
            <path
              d="M0,155 C60,150 90,115 150,95 C210,74 250,42 300,26"
              fill="none"
              stroke={T.green}
              strokeOpacity={0.5}
              strokeWidth={2}
            />
          </svg>
        </div>
        {/* Legend row, mirroring the real centered "BOQ disbursement /
            Capital inflow / Funding gap" colored-text caption -- plain
            words in the series color, not swatch dots. */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "4px 14px",
            marginTop: 10,
            animation: "blockIn 0.3s ease-out both",
            animationDelay: "900ms",
          }}
        >
          {legendCopy.map(({ c, w }, i) => (
            <div
              key={i}
              style={{
                height: 10,
                width: w,
                borderRadius: 4,
                background: c,
                opacity: 0.4,
              }}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 20,
          alignItems: "center",
          marginTop: 18,
          flexWrap: "wrap",
        }}
      >
        {/* Segmented donut ring, echoing the real "where the money goes" pie. */}
        <div
          style={{
            width: 108,
            height: 108,
            borderRadius: "50%",
            flexShrink: 0,
            background: `conic-gradient(${T.blue}55 0% 23%, ${T.accent}55 23% 85%, ${T.purple}55 85% 89%, ${T.green}55 89% 97%, ${T.amber}55 97% 100%)`,
            WebkitMask:
              "radial-gradient(farthest-side, transparent calc(100% - 16px), #000 calc(100% - 15px))",
            mask: "radial-gradient(farthest-side, transparent calc(100% - 16px), #000 calc(100% - 15px))",
            animation: "blockIn 0.4s ease-out both",
            animationDelay: "1050ms",
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            flex: 1,
            minWidth: 160,
          }}
        >
          <SkeletonLine w="50%" h={9} delay={1100} />
          {moneyRows.map((c, i) => (
            <div
              key={i}
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: c,
                  opacity: 0.6,
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1 }}>
                <SkeletonLine w={`${62 - i * 5}%`} h={9} delay={1150 + i * 90} />
              </div>
              <SkeletonLine w={26} h={9} delay={1150 + i * 90} />
              <SkeletonLine w={48} h={9} delay={1150 + i * 90} />
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
        <SkeletonBlock h={40} delay={1650} />
        <SkeletonBlock h={40} delay={1700} />
      </div>
    </div>
  );
}