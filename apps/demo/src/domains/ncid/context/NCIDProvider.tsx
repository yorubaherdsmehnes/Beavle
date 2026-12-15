"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { NCID_INDICATORS, ncidVersion } from "@/data/ncidIndicators";
import {
  ncidIndicatorsSchema,
  type NCIDContextValue,
  type NCIDIndicator,
  type NCIDPVIInputs,
} from "../ncid.types";

const NCID_STORAGE_KEY = "ncid-indicators";

/**
 * Safe window-local storage checks: this provider only ever runs in the
 * browser ("use client"), but SSR/prerender passes still execute the
 * module body, so every localStorage access is guarded per
 * CODING_STANDARDS §4 (typeof window !== "undefined").
 */
const isBrowser = () => typeof window !== "undefined";

function readPersistedIndicators(): NCIDIndicator[] | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(NCID_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const result = ncidIndicatorsSchema.safeParse(parsed);
    return result.success && result.data.length ? result.data : null;
  } catch {
    // Corrupt or inaccessible storage, fall back to the baseline dataset.
    return null;
  }
}

function persistIndicators(indicators: NCIDIndicator[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(NCID_STORAGE_KEY, JSON.stringify(indicators));
  } catch {
    // Storage unavailable (private browsing, quota exceeded, etc.), the
    // in-memory session still works, we just won't persist across visits.
  }
}

function clearPersistedIndicators(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(NCID_STORAGE_KEY);
  } catch {
    // Nothing persisted yet, fine to ignore.
  }
}

const NCIDCtx = createContext<NCIDContextValue | null>(null);

// Was `ncidIndicatorsSchema.parse(NCID_INDICATORS)` run eagerly at module
// scope, so importing NCIDProvider at all (e.g. on the public /homes page)
// paid the full Zod-validation cost for the whole dataset before anything
// rendered, every time. Memoized + deferred to first actual use instead —
// same one-time validation, just not on the module's critical path.
let _baselineIndicators: NCIDIndicator[] | null = null;
let _baselineVersion = -1;
function getBaselineIndicators(): NCIDIndicator[] {
  if (!_baselineIndicators || _baselineVersion !== ncidVersion.n) {
    _baselineIndicators = ncidIndicatorsSchema.parse(NCID_INDICATORS);
    _baselineVersion = ncidVersion.n;
  }
  return _baselineIndicators;
}

interface NCIDProviderProps {
  children: React.ReactNode;
  initialIndicators?: NCIDIndicator[];
}

export function NCIDProvider({ children, initialIndicators = getBaselineIndicators() }: NCIDProviderProps) {
  const [indicators, setIndicators] = useState<NCIDIndicator[]>(initialIndicators);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load persisted values once on mount.
  useEffect(() => {
    let cancelled = false;
    const persisted = readPersistedIndicators();
    if (!cancelled && persisted) setIndicators(persisted);
    if (!cancelled) setLoaded(true);
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced autosave, ~500ms after the last change (e.g. slider drag).
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      persistIndicators(indicators);
    }, 500);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [indicators, loaded]);

  const byId = useMemo(() => {
    const m = new Map<string, NCIDIndicator>();
    indicators.forEach((i) => m.set(i.id, i));
    return m;
  }, [indicators]);

  const categories = useMemo(
    () => [...new Set(indicators.map((i) => i.category))],
    [indicators]
  );

  const getIndicator = useCallback((id: string) => byId.get(id) ?? null, [byId]);

  const getByCategory = useCallback(
    (category: string) => indicators.filter((i) => i.category === category),
    [indicators]
  );

  const normalizeVal = (value: number | string, min = 0, max = 100): number | null => {
    if (typeof value !== "number") return null;
    const clamped = Math.max(min, Math.min(max, value));
    return ((clamped - min) / (max - min)) * 100;
  };

  const getCategoryScore = useCallback(
    (
      category: string,
      options?: { normalizeFn?: (row: NCIDIndicator) => number | null }
    ) => {
      const rows = getByCategory(category);
      if (!rows.length) return null;
      const fn = options?.normalizeFn ?? ((r: NCIDIndicator) => normalizeVal(r.nigeria));
      let weightedSum = 0;
      let weightTotal = 0;
      rows.forEach((r) => {
        const n = fn(r);
        if (n === null || Number.isNaN(n)) return;
        const w = r.weight * (r.confidence / 5);
        weightedSum += n * w;
        weightTotal += w;
      });
      return weightTotal > 0 ? weightedSum / weightTotal : null;
    },
    [getByCategory]
  );

  const getPVIInputs = useCallback((): NCIDPVIInputs => {
    const out: NCIDPVIInputs = {};
    categories.forEach((c) => {
      const rows = getByCategory(c);
      out[c] = {
        score: getCategoryScore(c),
        confidence: rows.reduce((s, r) => s + r.confidence, 0) / (rows.length || 1),
        indicatorCount: rows.length,
      };
    });
    return out;
  }, [categories, getByCategory, getCategoryScore]);

  const updateIndicator = useCallback((id: string, patch: Partial<NCIDIndicator>) => {
    setIndicators((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }, []);

  const resetIndicators = useCallback(async () => {
    setIndicators(getBaselineIndicators());
    clearPersistedIndicators();
  }, []);

  const dataFreshness = useMemo(
    () => ({
      total: indicators.length,
      sources: [...new Set(indicators.map((i) => i.source))],
      avgConfidence: indicators.reduce((s, i) => s + i.confidence, 0) / indicators.length,
    }),
    [indicators]
  );

  const value: NCIDContextValue = {
    indicators,
    categories,
    loaded,
    getIndicator,
    getByCategory,
    getCategoryScore,
    getPVIInputs,
    updateIndicator,
    resetIndicators,
    dataFreshness,
  };

  return <NCIDCtx.Provider value={value}>{children}</NCIDCtx.Provider>;
}

export function useNCID(): NCIDContextValue {
  const ctx = useContext(NCIDCtx);
  if (!ctx) throw new Error("useNCID must be used within an NCIDProvider");
  return ctx;
}