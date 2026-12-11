// posthog-js is loaded with a dynamic import from an idle callback so it
// never blocks first paint. Calls made before it loads are queued.

type PostHogLike = {
  init: (key: string, options: Record<string, unknown>) => void;
  capture: (...args: unknown[]) => void;
};

let real: PostHogLike | null = null;
let started = false;
const queue: unknown[][] = [];

export function initPostHog() {
  if (started || typeof window === "undefined") return;
  started = true;
  const start = async () => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;
    const { default: ph } = await import("posthog-js");
    const region = process.env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";
    ph.init(key, {
      api_host: "/ingest",
      ui_host: `https://${region}.posthog.com`,
      capture_pageview: false, // sent by trackPageview()
      capture_pageleave: true,
      person_profiles: "identified_only",
      capture_exceptions: true,
      capture_performance: { web_vitals: true },
      session_recording: { maskAllInputs: true },
    });
    real = ph as unknown as PostHogLike;
    for (const args of queue.splice(0)) real.capture(...args);
  };
  const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number };
  if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(() => void start());
  else setTimeout(() => void start(), 1);
}

export const posthog = {
  capture: (...args: unknown[]) => {
    if (real) real.capture(...args);
    else queue.push(args);
  },
};
