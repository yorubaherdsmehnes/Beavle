'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';

/**
 * Formats a raw numeric string with spaces as the thousands separator,
 * e.g. "800000000000" -> "800 000 000 000". Preserves an in-progress
 * decimal point/fraction while the user is typing.
 */
export const formatThousands = (raw: string): string => {
  if (!raw) return '';
  const [intPart, decPart] = raw.split('.');
  const withSpaces = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart !== undefined ? `${withSpaces}.${decPart}` : withSpaces;
};

/**
 * Strips everything but digits and a single decimal point from user input.
 */
const sanitize = (value: string): string => {
  const digitsAndDots = value.replace(/[^\d.]/g, '');
  const firstDot = digitsAndDots.indexOf('.');
  if (firstDot === -1) return digitsAndDots;
  return digitsAndDots.slice(0, firstDot + 1) + digitsAndDots.slice(firstDot + 1).replace(/\./g, '');
};

/**
 * Drives a text input so it displays space-separated thousands (e.g. 800 000 000 000)
 * while typing, but reports a plain number back via onChange, or `null`
 * when the field is cleared entirely. Callers that need a plain number for
 * arithmetic should coalesce with `?? 0` at the point of use; this hook
 * intentionally does NOT do that coalescing itself, so "cleared" and "0"
 * stay distinguishable in state.
 */
export const useFormattedNumberInput = (
  value: number | null | undefined,
  onChange: (value: number | null) => void,
) => {
  const [display, setDisplay] = useState(() =>
    value === null || value === undefined ? '' : formatThousands(String(value)),
  );

  // Keep the display in sync if the value changes from outside (e.g. reset, linked field)
  useEffect(() => {
    if (value === null || value === undefined) {
      // Only clear the display if it isn't already showing an in-progress
      // empty edit, avoids fighting the user while they're mid-clear.
      if (display !== '') setDisplay('');
      return;
    }
    const currentNumeric = display === '' ? null : Number(display.replace(/\s/g, ''));
    if (currentNumeric !== value) {
      setDisplay(formatThousands(String(value)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const cleaned = sanitize(e.target.value);
    setDisplay(formatThousands(cleaned));
    if (cleaned === '' || cleaned === '.') {
      onChange(null);
    } else {
      onChange(Number(cleaned));
    }
  };

  // ── Swipe-adjust ─────────────────────────────────────────────────────
  // Converts a vertical drag delta (from useSwipeGesture's onDelta, fed
  // in already past its own deadzone) into a unit-scaled increment/
  // decrement of the current value. Kept as a plain function (not a new
  // hook) so it shares this hook's `value`/`onChange` closure directly —
  // callers wire it into useSwipeGesture's onDelta themselves:
  //
  //   const plotInput = useFormattedNumberInput(plotValue, setPlotValue);
  //   const swipe = useSwipeGesture({
  //     axis: "y",
  //     onDelta: (dy) => plotInput.adjustBySwipeDelta(dy, stepForUnit),
  //   });
  //
  // `stepPerTick` is unit-aware (e.g. 50 for m², 0.5 for hectares) and
  // supplied by the caller, since this hook has no notion of units.
  // Negative dy (finger moving up) increases the value, matches a
  // vertical stepper's natural direction (drag up = more).
  const lastTickRef = useRef(0);
  const TICK_PX = 24; // px of additional travel per increment step
  const adjustBySwipeDelta = (deltaPx: number, stepPerTick: number) => {
    const ticks = Math.trunc(-deltaPx / TICK_PX);
    if (ticks === lastTickRef.current) return;
    const diff = ticks - lastTickRef.current;
    lastTickRef.current = ticks;
    const base = value ?? 0;
    const next = Math.max(0, base + diff * stepPerTick);
    onChange(next);
  };
  const resetSwipeTicks = () => {
    lastTickRef.current = 0;
  };

  return { display, handleChange, adjustBySwipeDelta, resetSwipeTicks };
};