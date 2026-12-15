"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { WithTm } from "@/components/Tm";
import { DEMOS } from "@/config/demos";
import { useRouter } from "next/navigation";
import { formatKobo } from "@/domains/siteos/money";
import {
  adaptWorkspace,
  type AdaptedWorkspace,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

export default function TryWrapUpPage() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWrapUp = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/wrap-up"));
        setLoading(false);
        return;
      }
      setWorkspace(adaptWorkspace(data as RawDemoWorkspaceResponse));
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/wrap-up"));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWrapUp();
  }, [loadWrapUp]);

  async function handleStartOver() {
    setResetting(true);
    try {
      await demoFetch("/api/try/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: workspace?.projectId }),
      });
      router.push("/siteos/setup");
    } catch (err) {
      setResetting(false);
      setErrorMsg(publicError(err, "siteos/project/wrap-up"));
    }
  }

  if (loading && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="rounded-2xl border border-wave-line bg-wave-card p-6">Working…</div>
      </main>
    );
  }

  if (!workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-6">
          <p className="text-sm">{errorMsg || "Summary unavailable."}</p>
          <button
            type="button"
            onClick={loadWrapUp}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const certifiedCount = workspace.stages.filter(
    (s) => s.dbStatus === "certified" || s.dbStatus === "completed",
  ).length;
  // The demo has no sign-in route. The call to action points at the full SiteOS app (NEXT_PUBLIC_SITEOS_URL in config/demos.ts).
  const signupUrl = DEMOS.find((d) => d.slug === "siteos")?.fullAppUrl ?? null;

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl space-y-5 bg-wave-bg px-4 py-6 text-wave-ink sm:px-6">
      <header className="flex items-center justify-between">
        <Link
          href="/siteos/project"
          className="inline-flex min-h-12 items-center rounded-full px-4 py-2 text-sm font-semibold border-[1.5px] border-wave-accent bg-transparent text-wave-accent hover:bg-wave-accent/10 hover:text-wave-accent-dark transition-colors"
        >
          ← Home
        </Link>
        <span className="text-xs font-medium text-wave-muted">Demo contractor (simulated)</span>
      </header>

      <section className="space-y-4 rounded-2xl border border-wave-line bg-wave-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-wave-ink">Project wrap-up · {workspace.title}</h1>
        <p className="text-sm text-wave-muted">
          <WithTm text="SiteOS never moved any money." /> Here is where your demo project stands:
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-wave-line bg-wave-bg p-4">
            <span className="block text-xs text-wave-muted">Stages certified</span>
            <span className="text-lg font-bold text-wave-ink">{certifiedCount} of 6</span>
          </div>
          <div className="rounded-xl border border-wave-line bg-wave-bg p-4">
            <span className="block text-xs text-wave-muted">Total paid recorded</span>
            <span className="text-lg font-bold text-wave-ink">
              {formatKobo(workspace.confirmedKobo)}
            </span>
          </div>
          <div className="rounded-xl border border-wave-line bg-wave-bg p-4">
            <span className="block text-xs text-wave-muted">Planned finish</span>
            <span className="text-lg font-bold text-wave-ink">
              {workspace.plannedFinishDate ?? "—"}
            </span>
          </div>
          <div className="rounded-xl border border-wave-line bg-wave-bg p-4">
            <span className="block text-xs text-wave-muted">Audit entries</span>
            <span className="text-lg font-bold text-wave-ink">
              {workspace.audit.length} entries · record verified
            </span>
          </div>
        </div>

        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
            {errorMsg}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          {signupUrl ? (
            <a
              href={signupUrl}
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-wave-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-wave-accent-dark"
            >
              Run your real project
            </a>
          ) : null}
          <button
            type="button"
            disabled={resetting}
            onClick={handleStartOver}
            className="min-h-12 flex-1 rounded-full px-5 py-3 text-base font-semibold disabled:opacity-50 border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
          >
            {resetting ? "Working…" : "Start over with different choices"}
          </button>
        </div>
      </section>
    </main>
  );
}
