"use client";

import React, { useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { WithTm } from "@/components/Tm";

export default function TryLandingPage() {
  const [hasExistingSession, setHasExistingSession] = useState(false);

  useEffect(() => {
    let active = true;
    demoFetch("/api/try/workspace", { cache: "no-store" })
      .then((res) => {
        if (active && res.ok) {
          setHasExistingSession(true);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-69px)] w-full max-w-2xl flex-col justify-between bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
      <div className="space-y-6">
        <p className="text-sm font-semibold text-wave-accent">Free demo · Demo contractor (simulated)</p>

        <section className="space-y-4 rounded-2xl border border-wave-line bg-wave-card p-6 shadow-sm">
          <h1 className="text-2xl font-bold leading-snug text-wave-ink sm:text-3xl">
            Run a building project against its estimate, with proof.
          </h1>
          <p className="text-sm leading-relaxed text-wave-muted">
            Step into the owner&apos;s seat for a 2-bedroom bungalow across six stages. Review site
            photos, approve or send back payment requests, record bank references, and certify
            finished stages.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <Link
              href="/siteos/setup"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-wave-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-wave-accent-dark sm:w-auto"
            >
              Start a demo project
            </Link>

            {hasExistingSession ? (
              <Link
                href="/siteos/project"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 py-3 text-base font-semibold transition sm:w-auto border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
              >
                Continue current demo
              </Link>
            ) : null}
          </div>

          <p className="pt-2 text-xs leading-relaxed text-wave-muted">
            No account. Nigeria, naira. Everything runs in this browser and nothing is sent to a server. Your demo is cleared after 7 days.
          </p>
          <p className="text-xs leading-relaxed text-wave-muted">
            <WithTm text="SiteOS never holds or moves money." />
          </p>
        </section>
      </div>

      <footer className="mt-10 border-t border-wave-line pt-4 text-xs text-wave-muted">
        Simulated contractor updates · Pre-packaged sample photos · Nigeria public calendar
      </footer>
    </main>
  );
}
