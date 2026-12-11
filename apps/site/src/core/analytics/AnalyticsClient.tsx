"use client";

// Starts PostHog, reports a pageview on every route change, and sends Core
// Web Vitals to GA4.

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { initPostHog } from "./posthogClient";
import { ensureAnalyticsStubs, trackPageview } from "@/lib/analytics";

function Pageviews() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) trackPageview(pathname);
  }, [pathname]);
  return null;
}

export function AnalyticsClient() {
  useEffect(() => {
    initPostHog();
  }, []);

  useReportWebVitals((m) => {
    ensureAnalyticsStubs();
    window.gtag!("event", "web_vitals", {
      metric_name: m.name,
      metric_id: m.id,
      value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value),
      metric_rating: m.rating,
      non_interaction: true,
    });
  });

  return (
    <Suspense fallback={null}>
      <Pageviews />
    </Suspense>
  );
}
