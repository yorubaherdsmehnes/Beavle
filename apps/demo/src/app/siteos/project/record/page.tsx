"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import {
  adaptWorkspace,
  type AdaptedWorkspace,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

interface ChainResultView {
  valid: boolean;
  checked: number;
  broken_at_seq: number | null;
  reason: string | null;
}

interface TamperResponse {
  mode: "verify_real" | "tamper_copy";
  controlPassed?: boolean;
  targetSeq?: number;
  real: ChainResultView;
  control?: ChainResultView;
  tamperedCopy?: ChainResultView | null;
}

export default function TryRecordPage() {
  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [realBanner, setRealBanner] = useState<string | null>(null);
  const [tamperBanner, setTamperBanner] = useState<string | null>(null);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/record"));
        setLoading(false);
        return;
      }
      setWorkspace(adaptWorkspace(data as RawDemoWorkspaceResponse));
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/record"));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  async function handleVerifyReal() {
    if (!workspace) return;
    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/tamper-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: workspace.projectId, mode: "verify_real" }),
      });
      const data = (await res.json().catch(() => ({}))) as TamperResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/record"));
        setChecking(false);
        return;
      }
      if (data.real?.valid) {
        setRealBanner(`All ${data.real.checked} entries check out. Nothing has been changed.`);
      } else {
        setRealBanner(
          `The record was altered at entry ${data.real?.broken_at_seq ?? "?"} (${data.real?.reason ?? "mismatch"}).`,
        );
      }
      setChecking(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/record"));
      setChecking(false);
    }
  }

  async function handleSeeTamperCopy() {
    if (!workspace) return;
    setChecking(true);
    setErrorMsg(null);
    setTamperBanner(null);

    try {
      const targetSeq = workspace.audit.length > 0 ? workspace.audit[0].seq : 1;
      const res = await demoFetch("/api/try/tamper-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: workspace.projectId,
          mode: "tamper_copy",
          targetSeq,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as TamperResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/record"));
        setChecking(false);
        return;
      }

      if (!data.controlPassed) {
        setErrorMsg(publicError("tamper control check did not pass", "siteos/project/record"));
        setChecking(false);
        return;
      }

      const brokenSeq = data.tamperedCopy?.broken_at_seq ?? targetSeq;
      const realStillOk = data.real?.valid
        ? `Real record still passes (${data.real.checked} entries checked).`
        : "Real record check needs attention.";

      setTamperBanner(
        `We changed one entry in a copy of the record. Verifying the copy fails at entry ${brokenSeq}. The real record is untouched. ${realStillOk}`,
      );
      setChecking(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/record"));
      setChecking(false);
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
          <p className="text-sm">{errorMsg || "Record unavailable."}</p>
          <button
            type="button"
            onClick={loadRecord}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl space-y-5 bg-wave-bg px-4 py-6 text-wave-ink sm:px-6">
      <header className="flex items-center justify-between">
        <Link
          href="/siteos/project"
          className="inline-flex min-h-12 items-center rounded-full px-4 py-2 text-sm font-semibold border-[1.5px] border-wave-accent bg-transparent text-wave-accent hover:bg-wave-accent/10 hover:text-wave-accent-dark transition-colors"
        >
          ← Home
        </Link>
        <span className="text-xs font-medium text-wave-muted">Append-only audit trail</span>
      </header>

      <section className="space-y-4">
        <h1 className="text-xl font-bold text-wave-ink">Record · {workspace.title}</h1>
        <p className="text-xs text-wave-muted">
          Every approval, rejection, schedule save, and certification is chained by hash.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={checking}
            onClick={handleVerifyReal}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 hover:bg-wave-accent-dark transition-colors"
          >
            {checking ? "Working…" : "Verify the record"}
          </button>

          <button
            type="button"
            disabled={checking}
            onClick={handleSeeTamperCopy}
            className="min-h-12 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50 border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
          >
            See what tampering looks like
          </button>
        </div>

        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
            {errorMsg}
          </div>
        ) : null}

        {realBanner ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
            {realBanner}
          </div>
        ) : null}

        {tamperBanner ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
            {tamperBanner}
          </div>
        ) : null}

        <div className="space-y-2.5 pt-2">
          {workspace.audit.map((entry) => (
            <div
              key={entry.seq}
              className="rounded-xl border border-wave-line bg-wave-bg p-3.5 text-xs sm:text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-wave-ink">
                  #{entry.seq} · {entry.actorLabel}
                </span>
                <span className="text-xs text-wave-muted">{entry.entityType}</span>
              </div>
              <p className="mt-1 text-wave-ink">{entry.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
