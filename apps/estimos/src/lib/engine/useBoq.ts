"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BoqApiError, fetchCatalogue, fetchTakeoff } from "./boqApi";
import type { BoqCatalogue, BoqTakeoff, BoqTakeoffRequest } from "./boqTypes";

const messageOf = (e: unknown) => (e instanceof BoqApiError ? e.message : "The estimate service is unavailable. Please try again.");

export function useCatalogue() {
  const [data, setData] = useState<BoqCatalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    fetchCatalogue(ctrl.signal).then(setData).catch((e) => { if (!ctrl.signal.aborted) setError(messageOf(e)); });
    return () => ctrl.abort();
  }, [attempt]);
  return { data, error, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

/**
 * The takeoff for the current inputs. Debounced while the user drags or types, the previous request is cancelled, and only
 * the latest response is applied. The last good result stays on screen while a new one loads.
 */
export function useTakeoff(req: BoqTakeoffRequest | null, debounceMs = 200) {
  const [data, setData] = useState<BoqTakeoff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, BoqTakeoff>());
  const key = req ? JSON.stringify(req) : "";

  useEffect(() => {
    if (!req) return;
    const hit = cache.current.get(key);
    if (hit) { setData(hit); setError(null); setLoading(false); return; }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      fetchTakeoff(req, ctrl.signal)
        .then((d) => {
          if (ctrl.signal.aborted) return;
          if (cache.current.size >= 40) cache.current.delete(cache.current.keys().next().value as string);
          cache.current.set(key, d);
          setData(d); setError(null); setLoading(false);
        })
        .catch((e) => { if (!ctrl.signal.aborted) { setError(messageOf(e)); setLoading(false); } });
    }, debounceMs);
    return () => { clearTimeout(timer); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, debounceMs]);

  return { data, error, loading, retry: useCallback(() => { cache.current.delete(key); setAttempt((n) => n + 1); }, [key]) };
}
