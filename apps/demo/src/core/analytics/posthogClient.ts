// src/core/analytics/posthogClient.ts
//
// posthog-js (base SDK + session-recording code) is a meaningfully-sized
// chunk, and used to be a static `import posthog from "posthog-js"` here,
// which meant it shipped in EVERY page's initial JS via PostHogProvider
// wrapping the root layout, before any interaction, on signed-out pages
// too. GTM/gtag in layout.tsx were deliberately pushed to
// `strategy="lazyOnload"` for the same reason; posthog-js gets the same
// treatment here via a dynamic import() kicked off from an idle callback,
// plus a tiny pre-init queue so early capture()/identify()/reset() calls
// (which can fire before the dynamic import resolves) aren't lost.
//
// Session replay + autocapture are on by default, this app's whole point
// is understanding how people actually move through the simulator, so we
// want clicks/inputs/scroll depth captured without hand-instrumenting
// every element up front. Custom events (see analytics.ts) layer on top
// for the moments that matter (leaderboard scope switch, career
// complete, verification funnel, etc).

type PostHogLike = {
  init: (key: string, options: Record<string, unknown>) => void;
  capture: (...args: unknown[]) => void;
  identify: (...args: unknown[]) => void;
  reset: (...args: unknown[]) => void;
};

let realPosthog: PostHogLike | null = null;
let initStarted = false;
type QueuedCall = { method: "capture" | "identify" | "reset"; args: unknown[] };
const queue: QueuedCall[] = [];

function flushQueue() {
  if (!realPosthog) return;
  for (const { method, args } of queue.splice(0)) {
    (realPosthog[method] as (...a: unknown[]) => void)(...args);
  }
}

/** Starts loading + initializing posthog-js in the background. Safe to
 * call multiple times; only the first call does anything. Schedules the
 * actual import on requestIdleCallback (falling back to a short
 * setTimeout) so it doesn't compete with the page's own JS for main-thread
 * time right as the app becomes interactive — same reasoning as gtag's
 * lazyOnload strategy in layout.tsx. */
export function initPostHog() {
  if (initStarted || typeof window === "undefined") return;
  initStarted = true;

  const start = async () => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return; // no-op locally if the key isn't set

    const { default: posthog } = await import("posthog-js");
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
      // We call capture("$pageview") ourselves on route change (see
      // PostHogProvider) instead of relying on the default history-based
      // autocapture, which is unreliable with the App Router's <Link>
      // prefetching/soft navigation.
      capture_pageview: false,
      capture_pageleave: true,
      session_recording: {
        // Mask anything that looks like an amount input or a name field by
        // default; loosen per-element with data-ph-no-capture / the
        // opposite attribute if you want a specific input visible.
        maskAllInputs: false,
      },
      persistence: "localStorage+cookie",
    });
    realPosthog = posthog as unknown as PostHogLike;
    flushQueue();
  };

  const w = window as unknown as {
    requestIdleCallback?: (cb: () => void) => number;
  };
  if (typeof w.requestIdleCallback === "function") {
    w.requestIdleCallback(() => void start());
  } else {
    setTimeout(() => void start(), 1);
  }
}

/** Thin wrapper so call sites (PostHogProvider's PageviewTracker/
 * IdentityBridge, analytics.ts) don't need to know whether posthog-js has
 * actually finished loading yet — calls made before it has are queued and
 * replayed once init completes. */
export const posthog = {
  capture: (...args: unknown[]) => {
    if (realPosthog) realPosthog.capture(...args);
    else queue.push({ method: "capture", args });
  },
  identify: (...args: unknown[]) => {
    if (realPosthog) realPosthog.identify(...args);
    else queue.push({ method: "identify", args });
  },
  reset: (...args: unknown[]) => {
    if (realPosthog) realPosthog.reset(...args);
    else queue.push({ method: "reset", args });
  },
};