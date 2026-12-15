"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { WithTm } from "@/components/Tm";
import { formatKobo } from "@/domains/siteos/money";
import {
  adaptWorkspace,
  type AdaptedWorkspace,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

// Short forms for narrow screens, so the four summary tiles stay on one line.
function compactKobo(kobo: number): string {
  const naira = kobo / 100;
  const trim = (n: number) => String(Math.round(n * 10) / 10);
  if (naira >= 1_000_000) return `₦${trim(naira / 1_000_000)}M`;
  if (naira >= 1_000) return `₦${trim(naira / 1_000)}K`;
  return `₦${Math.round(naira)}`;
}

export default function TryBudgetPage() {
  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBudget = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/budget"));
        setLoading(false);
        return;
      }
      setWorkspace(adaptWorkspace(data as RawDemoWorkspaceResponse));
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/budget"));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBudget();
  }, [loadBudget]);

  if (loading && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-3xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="rounded-2xl border border-wave-line bg-wave-card p-6">Working…</div>
      </main>
    );
  }

  if (errorMsg && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-3xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-6">
          <p className="text-sm">{errorMsg}</p>
          <button
            type="button"
            onClick={loadBudget}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  if (!workspace) return null;

  const stages = workspace.stages;
  const sum = (pick: (st: (typeof stages)[number]) => number) =>
    stages.reduce((total, st) => total + pick(st), 0);
  const totals = [
    { short: "Budget", label: "Planned budget", kobo: sum((st) => st.stageTotalKobo) },
    { short: "Approved", label: "Approved", kobo: sum((st) => st.committedKobo) },
    { short: "Paid", label: "Paid", kobo: sum((st) => st.confirmedKobo) },
    { short: "Left", label: "Left", kobo: sum((st) => st.remainingKobo) },
  ];

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-3xl space-y-4 bg-wave-bg px-4 py-4 text-wave-ink sm:px-6">
      <Link
        href="/siteos/project"
        className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-wave-accent bg-transparent px-4 py-2 text-sm font-semibold text-wave-accent transition-colors hover:bg-wave-accent/10 hover:text-wave-accent-dark"
      >
        ← Home
      </Link>

      <header>
        <h1 className="text-2xl font-bold leading-tight text-wave-ink">Budget</h1>
        <p className="mt-0.5 text-sm text-wave-muted">
          {workspace.title} · Demo contractor (simulated)
        </p>
      </header>

      <section aria-label="Budget summary" className="flex gap-1.5 md:gap-3">
        {totals.map((t) => (
          <div
            key={t.label}
            className="min-w-0 flex-auto rounded-2xl border border-wave-line bg-wave-card px-2 py-2.5 shadow-sm md:flex-1 md:basis-0 md:p-4"
          >
            <span className="block whitespace-nowrap text-xs text-wave-muted md:text-sm">
              <span className="md:hidden">{t.short}</span>
              <span className="hidden md:inline">{t.label}</span>
            </span>
            <span className="mt-1 block whitespace-nowrap text-sm font-bold leading-tight tabular-nums text-wave-ink md:text-lg">
              <span className="md:hidden">{compactKobo(t.kobo)}</span>
              <span className="hidden md:inline">{formatKobo(t.kobo)}</span>
            </span>
          </div>
        ))}
      </section>

      <section aria-label="Stages" className="space-y-3 pt-1">
        <h2 className="text-lg font-bold text-wave-ink">Stages</h2>
        <ul className="grid items-start gap-3 sm:grid-cols-2">
          {workspace.stages.map((st, index) => {
            const changeKobo = st.stageTotalKobo - st.originalPlannedKobo;
            const paidPct = st.stageTotalKobo > 0 ? Math.min(100, Math.round((st.confirmedKobo / st.stageTotalKobo) * 100)) : 0;
            const details: [string, string][] = [
              ["Original estimate", formatKobo(st.originalPlannedKobo)],
              ["Planned now", formatKobo(st.stageTotalKobo)],
              ["Change", changeKobo === 0 ? "—" : `${changeKobo > 0 ? "+" : ""}${formatKobo(changeKobo)}`],
              ["Approved unpaid", formatKobo(st.committedKobo)],
              ["Paid", formatKobo(st.confirmedKobo)],
            ];
            return (
              <li key={st.id}>
                {/* The first stage starts open; the rest are tucked away until tapped. */}
                <details
                  open={index === 0}
                  className="group rounded-2xl border border-wave-line bg-wave-card shadow-sm"
                >
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-2xl p-4 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0">
                      {st.trade !== st.code ? (
                        <span className="text-sm font-semibold text-wave-accent">{st.code}</span>
                      ) : null}
                      <p className="text-lg font-bold leading-snug text-wave-ink">{st.trade}</p>
                      <p className="mt-2 text-sm text-wave-muted">Left to pay</p>
                      <p className="text-xl font-bold leading-tight tabular-nums text-wave-ink">
                        {formatKobo(st.remainingKobo)}
                      </p>
                    </div>
                    <svg
                      viewBox="0 0 24 24"
                      width="22"
                      height="22"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="mt-1 shrink-0 text-wave-muted transition-transform group-open:rotate-180"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </summary>

                  <div className="px-4 pb-4">
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-wave-bg"
                      role="progressbar"
                      aria-label="Paid"
                      aria-valuenow={paidPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div className="h-full rounded-full bg-wave-teal" style={{ width: `${paidPct}%` }} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-wave-line pt-3">
                      {details.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="text-sm text-wave-muted">{label}</dt>
                          <dd className="text-sm font-medium tabular-nums text-wave-ink">{value}</dd>
                        </div>
                      ))}
                    </dl>

                    <Link
                      href={`/siteos/project/stage/${st.code.toLowerCase()}`}
                      className="mt-4 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-wave-accent px-4 py-2 text-sm font-semibold text-wave-accent transition-colors hover:bg-wave-accent/10 hover:text-wave-accent-dark"
                    >
                      Open stage ›
                    </Link>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="pt-1 text-sm text-wave-muted"><WithTm text="SiteOS never holds or moves money." /> Amounts are shown in naira.</p>
    </main>
  );
}
