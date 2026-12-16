"use client";

import React, { useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { WithTm } from "@/components/Tm";

const WHAT_YOU_DO = [
  "Review site photos",
  "Approve or send back payment requests",
  "Record bank references",
  "Certify finished stages",
];

const ABOUT_THIS_DEMO: { label: string; value: string }[] = [
  { label: "Account", value: "None needed" },
  { label: "Currency", value: "Nigerian naira" },
  { label: "Where it runs", value: "In this browser. Nothing is sent to a server." },
  { label: "Saved for", value: "7 days, then cleared" },
  { label: "Contractor", value: "Simulated updates, pre-packaged sample photos" },
  { label: "Calendar", value: "Nigeria public calendar" },
];

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 shrink-0 text-wave-teal"
    >
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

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
    <main className="mx-auto w-full max-w-2xl bg-wave-bg px-5 pb-16 pt-10 text-wave-ink sm:px-6 sm:pt-16">
      <header>
        <h1 className="text-balance text-[2rem] font-bold leading-[1.15] tracking-tight text-wave-ink sm:text-[2.75rem]">
          Run a building project against its estimate, with proof.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-wave-muted">
          Step into the owner&apos;s seat for a <span className="whitespace-nowrap">2-bedroom</span> bungalow across six stages.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/siteos/setup"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-wave-accent px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-wave-accent-dark sm:w-auto"
          >
            Start a demo project
          </Link>

          {hasExistingSession ? (
            <Link
              href="/siteos/project"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-wave-teal bg-transparent px-6 py-3 text-base font-semibold text-wave-teal transition-colors hover:bg-wave-teal-tint sm:w-auto"
            >
              Continue current demo
            </Link>
          ) : null}
        </div>
      </header>

      <section aria-labelledby="demo-actions" className="mt-14">
        <h2 id="demo-actions" className="text-lg font-bold text-wave-ink">
          What you&apos;ll do
        </h2>
        <ul className="mt-3 divide-y divide-wave-line border-y border-wave-line">
          {WHAT_YOU_DO.map((item) => (
            <li key={item} className="flex items-start gap-3 py-3 text-base text-wave-ink">
              <CheckIcon />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="demo-facts" className="mt-12">
        <h2 id="demo-facts" className="text-lg font-bold text-wave-ink">
          About this demo
        </h2>
        <dl className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {ABOUT_THIS_DEMO.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-wave-muted">{label}</dt>
              <dd className="mt-0.5 text-base text-wave-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-12 border-l-2 border-wave-teal pl-4 text-base leading-relaxed text-wave-ink">
        <WithTm text="SiteOS never holds or moves money." />
      </p>
    </main>
  );
}
