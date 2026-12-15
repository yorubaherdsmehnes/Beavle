"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { buildSchedule } from "@/domains/siteos/schedule";
import {
  adaptWorkspace,
  type AdaptedWorkspace,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

export default function TrySchedulePage() {
  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [holidayInput, setHolidayInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/schedule"));
        setLoading(false);
        return;
      }
      setWorkspace(adaptWorkspace(data as RawDemoWorkspaceResponse));
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/schedule"));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    if (!workspace) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await demoFetch("/api/try/schedule-holiday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: workspace.projectId,
          holidayDate: holidayInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project/schedule"));
        setSaving(false);
        return;
      }
      setHolidayInput("");
      setStatusMsg(`Holiday added (${data.holidayDate ?? "saved"}). Dates updated.`);
      await loadSchedule();
      setSaving(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project/schedule"));
      setSaving(false);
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
          <p className="text-sm">{errorMsg || "Schedule unavailable."}</p>
          <button
            type="button"
            onClick={loadSchedule}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const computed = buildSchedule(
    workspace.stages.map((st) => ({
      id: st.id,
      durationDays: st.durationDays,
      curingDays: st.curingDays,
      weatherSensitive: st.weatherSensitive,
      fixed: st.dbStatus === "certified" && st.startDate && st.dueDate ? { start: st.startDate, due: st.dueDate } : undefined,
    })),
    {
      startDate: workspace.scheduleStart ?? new Date().toISOString().slice(0, 10),
      rainyMonths: workspace.rainyMonths,
      weatherBufferPct: workspace.weatherBufferPct,
      extraHolidays: workspace.extraHolidays,
    },
  );

  const computedById = new Map(computed.stages.map((s) => [s.id, s]));

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl space-y-4 bg-wave-bg px-4 py-4 text-wave-ink sm:px-6">
      <Link
        href="/siteos/project"
        className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-wave-accent bg-transparent px-4 py-2 text-sm font-semibold text-wave-accent transition-colors hover:bg-wave-accent/10 hover:text-wave-accent-dark"
      >
        ← Home
      </Link>

      <header>
        <h1 className="text-2xl font-bold leading-tight text-wave-ink">Schedule</h1>
        <p className="mt-0.5 text-sm text-wave-muted">
          {workspace.title} · Mon–Sat work week
        </p>
      </header>

      <section aria-label="Schedule summary" className="flex gap-3">
        <div className="min-w-0 flex-1 rounded-2xl border border-wave-line bg-wave-card p-3 shadow-sm md:p-4">
          <span className="block text-sm text-wave-muted">Planned finish</span>
          <span className="mt-1 block text-lg font-bold leading-tight tabular-nums text-wave-ink">{computed.finish}</span>
        </div>
        <div className="min-w-0 flex-1 rounded-2xl border border-wave-line bg-wave-card p-3 shadow-sm md:p-4">
          <span className="block text-sm text-wave-muted">Rain buffer</span>
          <span className="mt-1 block text-lg font-bold leading-tight tabular-nums text-wave-ink">{workspace.weatherBufferPct}%</span>
        </div>
      </section>

      <form
        onSubmit={handleAddHoliday}
        className="space-y-3 rounded-2xl border border-wave-line bg-wave-card p-4 shadow-sm"
      >
        <div>
          <label htmlFor="extra-holiday-date" className="block text-base font-bold text-wave-ink">
            Add an extra holiday
          </label>
          <p className="mt-0.5 text-sm text-wave-muted">
            For moon-based days such as Eid, which are not added automatically. Later stages skip the date.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="extra-holiday-date"
            type="date"
            value={holidayInput}
            onChange={(e) => setHolidayInput(e.target.value)}
            className="min-h-12 flex-1 rounded-xl border border-wave-line-strong bg-wave-bg px-3 text-sm text-wave-ink"
          />
          <button
            type="submit"
            disabled={saving || !holidayInput}
            className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-wave-accent-dark disabled:opacity-50"
          >
            {saving ? "Working…" : "Add holiday"}
          </button>
        </div>
        {workspace.extraHolidays.length > 0 ? (
          <p className="text-sm text-wave-muted">
            Added holidays: <span className="font-medium text-wave-ink">{workspace.extraHolidays.join(", ")}</span>
          </p>
        ) : null}
      </form>

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      ) : null}

      {statusMsg ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          {statusMsg}
        </div>
      ) : null}

      <section aria-label="Stages" className="space-y-3 pt-1">
        <h2 className="text-lg font-bold text-wave-ink">Stages</h2>
        <ul className="space-y-3">
          {workspace.stages.map((st) => {
            const calc = computedById.get(st.id);
            const stats: [string, string | number][] = [
              ["Work days", st.durationDays],
              ["Rest days", calc?.restDaysInside ?? st.curingDays],
              ["Rain days", calc?.weatherDaysAdded ?? 0],
            ];
            return (
              <li key={st.id} className="rounded-2xl border border-wave-line bg-wave-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {st.trade !== st.code ? (
                      <span className="text-sm font-semibold text-wave-accent">{st.code}</span>
                    ) : null}
                    <p className="text-lg font-bold leading-snug text-wave-ink">{st.trade}</p>
                  </div>
                  {st.dbStatus === "certified" ? (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-semibold text-emerald-900">
                      Certified (locked)
                    </span>
                  ) : null}
                </div>

                <p className="mt-1 text-sm font-medium tabular-nums text-wave-ink">
                  {st.startDate ?? calc?.start ?? "—"} <span aria-hidden="true">→</span> {st.dueDate ?? calc?.due ?? "—"}
                </p>

                <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-wave-line pt-3">
                  {stats.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-sm text-wave-muted">{label}</dt>
                      <dd className="text-base font-semibold tabular-nums text-wave-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
