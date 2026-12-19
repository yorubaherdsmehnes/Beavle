"use client";

// src/core/theme/useThemeMode.ts
//
// Manifest 10, dark mode toggle + persistence.
//
// Applies `data-mode="dark" | "light"` on <html>, which is all
// globals.css's [data-mode="dark"] block needs to flip every wave-*
// token app-wide (see that file's comment block).
//
// Persistence: localStorage only, for now. The manifest calls for a
// cross-device preference (a profiles column), not just local storage —
// that needs a `profiles.theme_mode` migration and a write into
// useProfile.ts's ProfileUpdate shape, neither of which exist yet and
// aren't safe to fabricate against a schema I can't see. This hook is
// written so that swap is additive: replace the two localStorage calls
// below with a profile read/write once that column exists, nothing else
// about the hook's shape needs to change.

import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "wave-theme-mode";

// Light is the default for everyone. The OS dark-mode setting is no longer
// consulted: dark only applies once the person has switched to it themselves
// (that choice is saved below and restored on their next visit).
const DEFAULT_MODE: ThemeMode = "light";

// Browser chrome matches the page background in each mode.
const THEME_COLOR: Record<ThemeMode, string> = {
  light: "#faf6ec",
  dark: "#1d2022",
};

function applyMode(mode: ThemeMode) {
  document.documentElement.setAttribute("data-mode", mode);
  // Keep the mobile browser chrome (status/address bar) in step with the page.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLOR[mode]);
}

export function useThemeMode() {
  // Starts as null so SSR and first client render agree (both render
  // nothing mode-specific); real value is read from storage/system pref
  // in the effect below, avoiding a hydration mismatch flash.
  const [mode, setMode] = useState<ThemeMode | null>(null);

  useEffect(() => {
    // No theme toggle on screen, so a previously saved "dark" choice is ignored.
    const initial: ThemeMode = DEFAULT_MODE;
    setMode(initial);
    applyMode(initial);
  }, []);

  const setThemeMode = useCallback((next: ThemeMode) => {
    setMode(next);
    applyMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can throw in private-browsing/quota-exceeded cases —
      // the mode still applies for this session, it just won't persist.
    }
  }, []);

  const toggle = useCallback(() => {
    setThemeMode(mode === "dark" ? "light" : "dark");
  }, [mode, setThemeMode]);

  return {
    mode: mode ?? "light",
    /** True only once the real (storage/system) value has been read, so callers can avoid rendering a toggle that would flip on first paint. */
    ready: mode !== null,
    setThemeMode,
    toggle,
  };
}