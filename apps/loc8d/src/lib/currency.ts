// src/lib/currency.ts
//
// Currency conversion for the simulator's display layer only. Every number
// in the game engine/state (career.capitalCurrent, plot prices, event costs,
// etc.) stays in Naira, nothing about the economy model changes. This file
// only controls what the PLAYER SEES: fmt()/fmtK() (defined further down in
// this file) read the "active" currency and convert-then-format at render time.
//
// Why a plain module-level store instead of just React context: a lot of the
// ₦-formatted strings in this domain (careerReducer.ts toast labels,
// shareCareer.ts) are built OUTSIDE React components, in reducers and plain
// functions. Threading currency/rate through every one of those call sites
// would mean changing dozens of signatures. Instead, fmt()/fmtK() just read
// getActiveCurrency() internally, any code that already calls fmt() picks up
// the player's chosen currency for free. Components that need to re-render
// when the currency changes subscribe via useCurrency() (useSyncExternalStore).
//
// Rates now come from a live FX API (open.er-api.com), fetched on a daily
// cron into the `fx_rates` Supabase table (see
// supabase/migrations/*_fx_rates.sql and
// src/app/api/fx-rates/{refresh,cron}/route.ts) and pulled into the
// browser from there. RATES_FROM_NGN below is seeded with the last
// hand-maintained snapshot as a fallback and then updated *in place*
// (never reassigned) once the live values load, so every existing
// import of this constant -- including the two other domains
// (homes/lib/sharedUi.tsx, homes/lib/districtNarrator.ts) that import
// RATES_FROM_NGN directly rather than through fmt()/convertFromNGN --
// keeps working unchanged and picks up the live numbers for free.
//
// This mutate-in-place approach is also why fmt()/convertFromNGN() stay
// fully synchronous: nothing here needed to become async just because the
// source of truth moved to the network. useFxRatesStatus() below exposes
// when the numbers were last refreshed, so the UI (CurrencySelector) can
// flag when they've gone stale (cron hasn't run recently / fetch failed).

import { useSyncExternalStore } from "react";

export type CurrencyCode = "NGN" | "USD" | "EUR" | "GBP";

export const CURRENCIES: Record<
  CurrencyCode,
  { symbol: string; label: string }
> = {
  NGN: { symbol: "₦", label: "Naira" },
  USD: { symbol: "$", label: "US Dollar" },
  EUR: { symbol: "€", label: "Euro" },
  GBP: { symbol: "£", label: "Pound" },
};

// Fallback table, units of currency per ₦1, used until the live fetch
// below completes (or if it fails / Supabase is unreachable). This is the
// same snapshot that used to be the permanent source of truth: refreshed
// 2026-08-20 against mid-market quotes (Xe, Investing.com, Yahoo
// Finance), NGN ≈ 1,350/USD, ≈ 1,575/EUR, ≈ 1,838/GBP.
export const RATES_FROM_NGN: Record<CurrencyCode, number> = {
  NGN: 1,
  USD: 1 / 1350,
  EUR: 1 / 1575,
  GBP: 1 / 1838,
};

// How old fetched_at can get before the UI should flag the rates as
// possibly stale (cron missed a run, upstream API down, etc).
const STALE_AFTER_MS = 48 * 60 * 60 * 1000; // 48 hours

// Stable object reference for the server-render snapshot -- see the
// comment in getFxStatusSnapshot() below for why this can't be an inline
// literal.
const SSR_FX_SNAPSHOT = { lastFetchedAt: null, isStale: true } as const;

let lastFetchedAt: string | null = null;
let fxRatesInitialized = false;
const fxStatusListeners = new Set<() => void>();

function notifyFxStatusListeners() {
  fxStatusListeners.forEach((l) => l());
}

/** Fetches the live rates from the fx_rates Supabase table and mutates
 * RATES_FROM_NGN in place. Safe to call multiple times, only runs once. */
async function initFxRates() {
  // Live rates from the free open.er-api.com feed (no key). On any failure the hand-maintained seed rates in
  // RATES_FROM_NGN stay in force. Set NEXT_PUBLIC_FX_LIVE=false to stay on the seed rates (e.g. offline installs).
  if (fxRatesInitialized || typeof window === "undefined") return;
  fxRatesInitialized = true;
  if (process.env.NEXT_PUBLIC_FX_LIVE === "false") return;
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/NGN", { cache: "no-store" });
    if (!res.ok) return;
    const body = await res.json();
    if (body?.result !== "success" || !body.rates) return;
    let updated = false;
    for (const c of ["USD", "EUR", "GBP"] as const) {
      const r = body.rates[c];
      if (typeof r === "number" && Number.isFinite(r) && r > 0) { RATES_FROM_NGN[c] = r; updated = true; }
    }
    if (updated) { lastFetchedAt = new Date().toISOString(); notifyFxStatusListeners(); }
  } catch {
    // Offline or blocked: keep the seed rates.
  }
}

function subscribeFxStatus(listener: () => void) {
  fxStatusListeners.add(listener);
  // Kick off the fetch the first time anything actually subscribes
  // (i.e. useFxRatesStatus() is mounted), rather than eagerly at import
  // time -- keeps this side-effect-free for non-browser/SSR imports.
  initFxRates();
  return () => fxStatusListeners.delete(listener);
}

let cachedSnapshot: { lastFetchedAt: string | null; isStale: boolean } = {
  lastFetchedAt: null,
  isStale: true,
};

function getFxStatusSnapshot(): { lastFetchedAt: string | null; isStale: boolean } {
  // useSyncExternalStore requires getSnapshot() to return the SAME object
  // reference when nothing has actually changed -- returning a freshly
  // built {..} literal every call (even with identical values) makes
  // React think the store changed on every render, which re-renders,
  // which calls this again, forever (the "Maximum update depth exceeded"
  // / "getServerSnapshot should be cached" errors). So: only allocate a
  // new object when lastFetchedAt or the computed isStale actually
  // differ from what we last returned; otherwise hand back the cached one.
  const isStale =
    lastFetchedAt === null ||
    Date.now() - new Date(lastFetchedAt).getTime() > STALE_AFTER_MS;

  if (
    cachedSnapshot.lastFetchedAt !== lastFetchedAt ||
    cachedSnapshot.isStale !== isStale
  ) {
    cachedSnapshot = { lastFetchedAt, isStale };
  }
  return cachedSnapshot;
}

/** React hook: exposes when the live FX rates were last refreshed, and
 * whether they've gone stale (>48h old, or the fetch never succeeded). */
export function useFxRatesStatus() {
  return useSyncExternalStore(
    subscribeFxStatus,
    getFxStatusSnapshot,
    // SSR snapshot must ALSO be a stable reference across calls, not a
    // fresh literal each time -- same rule as above applies server-side.
    () => SSR_FX_SNAPSHOT,
  );
}

const STORAGE_KEY = "wave-sim-currency";

function readInitialCurrency(): CurrencyCode {
  if (typeof window === "undefined") return "NGN";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && saved in CURRENCIES) return saved as CurrencyCode;
  } catch {
    // localStorage unavailable (e.g. SSR, privacy mode), fall back silently.
  }
  return "NGN";
}

let activeCurrency: CurrencyCode = readInitialCurrency();
const listeners = new Set<() => void>();

export function getActiveCurrency(): CurrencyCode {
  return activeCurrency;
}

export function setActiveCurrency(code: CurrencyCode) {
  if (code === activeCurrency) return;
  activeCurrency = code;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // ignore write failures
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Converts a Naira amount into the given currency. */
export function convertFromNGN(nairaAmount: number, code: CurrencyCode): number {
  return nairaAmount * RATES_FROM_NGN[code];
}

/** React hook: re-renders the component whenever the active currency changes. */
export function useCurrency() {
  const currency = useSyncExternalStore(
    subscribe,
    getActiveCurrency,
    () => "NGN" as CurrencyCode,
  );
  return { currency, setCurrency: setActiveCurrency };
}

// ─── Simulator-local money formatters ──────────────────────────────────────
// Deliberately NOT the same fmt()/fmtK() used by the Financial and Viability
// domains (src/core/utils/formatters.ts), those are real feasibility tools
// that should stay in Naira regardless of what a player picks in the game.
// Everything simulator-side should import fmt/fmtK from HERE instead.

/** Formats a Naira amount in the player's selected currency, e.g. ₦1.2M, $780.5K, or -€384.30M. */
export function fmt(n: number): string {
  const code = getActiveCurrency();
  const symbol = CURRENCIES[code].symbol;
  const converted = convertFromNGN(n, code);

  const sign = converted < 0 ? "-" : "";
  const abs = Math.abs(converted);
  if (abs >= 1e9) return `${sign}${symbol}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${symbol}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${symbol}${(abs / 1e3).toFixed(0)}K`;
  return `${sign}${symbol}${abs.toFixed(code === "NGN" ? 0 : 2)}`;
}

/** Formats a Naira amount in thousands in the player's selected currency, e.g. ₦450K or $290K. */
export function fmtK(v: number): string {
  const code = getActiveCurrency();
  const symbol = CURRENCIES[code].symbol;
  const converted = convertFromNGN(v, code);
  return `${symbol}${(converted / 1000).toFixed(0)}K`;
}