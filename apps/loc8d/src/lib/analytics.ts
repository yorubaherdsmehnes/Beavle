import { posthog } from "@/core/analytics/posthogClient";

declare global {
  interface Window {
    gtag: (...args: GtagArgs) => void;
  }
}

// gtag's actual call signature: a command string, a target/event name,
// and an optional params object. Narrower than `any[]` but still loose
// enough to match every gtag("event"|"config"|"js", ...) call shape
// without needing to model each one separately.
type GtagArgs = [command: string, targetOrEvent: string | Date, params?: Record<string, unknown>];

type EventParams = {
  category?: string;
  label?: string;
  value?: number;
  [key: string]: string | number | boolean | undefined;
};

/** Sends a custom event to PostHog and to Google (GTM if configured, else GA4 via gtag).
 * Each destination is a no-op if not configured, so this is safe to call anywhere on the client.
 * With GTM, the event lands in the dataLayer: create a GA4 Event tag in the container
 * triggered by a Custom Event trigger matching the event name. */
export const trackEvent = (eventName: string, params?: EventParams) => {
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_GTM_ID) {
    const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
    (w.dataLayer = w.dataLayer || []).push({ event: eventName, ...params });
  } else if (window.gtag) {
    window.gtag("event", eventName, params);
  }
  posthog.capture(eventName, params);
};
