// Single entry point for analytics. Fans every call out to GA4, PostHog,
// Microsoft Clarity and Bing UET. Vendor globals are stubbed as queues so
// calls made before a lazily loaded script arrives are replayed, not lost.
// A vendor with no ID set never loads; its queue is a harmless no-op.

import { posthog } from "@/core/analytics/posthogClient";

type EventValue = string | number | boolean | undefined;
export type EventParams = { [key: string]: EventValue };
type Gtag = (...args: unknown[]) => void;
type Clarity = ((...args: unknown[]) => void) & { q?: unknown[] };

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    clarity?: Clarity;
    uetq?: unknown[];
  }
}

export function ensureAnalyticsStubs() {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag() {
      // gtag.js needs the real `arguments` object.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
  if (!window.clarity) {
    const c: Clarity = function clarity(...args: unknown[]) {
      (c.q = c.q || []).push(args);
    };
    window.clarity = c;
  }
  window.uetq = window.uetq || [];
}

export function trackEvent(name: string, params?: EventParams) {
  if (typeof window === "undefined") return;
  ensureAnalyticsStubs();
  window.gtag!("event", name, params);
  window.clarity!("event", name);
  window.uetq!.push("event", name, {});
  posthog.capture(name, params);
}

export function trackPageview(path: string) {
  if (typeof window === "undefined") return;
  ensureAnalyticsStubs();
  window.gtag!("event", "page_view", {
    page_path: path,
    page_location: window.location.origin + path,
    page_title: document.title,
  });
  window.uetq!.push("event", "page_view", { page_path: path });
  posthog.capture("$pageview", { $current_url: window.location.origin + path });
}
