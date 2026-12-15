"use client";

import { publicError } from "@/lib/errors/client";
import React, { useMemo, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatKobo } from "@/domains/siteos/money";
import { buildSchedule } from "@/domains/siteos/schedule";
import {
  buildDemoEstimate,
  DEMO_LOCATIONS,
  type DemoFinishLevel,
  type DemoLocationKey,
} from "@/domains/siteos/demoEstimate";

function getDefaultStartDate(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const daysUntilMonday = day === 1 ? 7 : (8 - day) % 7 || 7;
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMonday));
  return d.toISOString().slice(0, 10);
}

export default function TrySetupPage() {
  const router = useRouter();
  const [level, setLevel] = useState<DemoFinishLevel>("standard");
  const [location, setLocation] = useState<DemoLocationKey>("abuja");
  const [startDate, setStartDate] = useState<string>(() => getDefaultStartDate());
  const [honeypot, setHoneypot] = useState<string>("");
  const [startedAtMs] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const preview = useMemo(() => {
    const est = buildDemoEstimate(level, location);
    const sched = buildSchedule(
      est.stages.map((st, idx) => ({
        id: `${st.code}-${idx}`,
        durationDays: st.durationDays,
        curingDays: st.curingDays,
        weatherSensitive: st.weatherSensitive,
      })),
      {
        startDate,
        rainyMonths: est.location.rainyMonths,
        weatherBufferPct: est.location.weatherBufferPct,
        extraHolidays: [],
      },
    );
    return { est, sched };
  }, [level, location, startDate]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await demoFetch("/api/try/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level,
          location,
          startDate,
          website: honeypot,
          startedAtMs,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/setup"));
        setSubmitting(false);
        return;
      }
      router.push("/siteos/project");
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/setup"));
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-6 text-wave-ink sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/siteos"
          className="inline-flex min-h-12 items-center rounded-full px-2 text-sm font-semibold text-wave-muted hover:text-wave-ink"
        >
          ← Back
        </Link>
        <span className="text-xs font-medium text-wave-muted">Demo contractor (simulated)</span>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-6 rounded-2xl border border-wave-line bg-wave-card p-5 shadow-sm sm:p-6"
      >
        <div>
          <h1 className="text-xl font-bold text-wave-ink sm:text-2xl">
            Set up your 2-bedroom bungalow
          </h1>
          <p className="mt-1 text-sm text-wave-muted">
            Project title: <strong>{preview.est.title}</strong> · Six stages (SUB to EXT)
          </p>
        </div>

        <div className="hidden" aria-hidden="true">
          <label htmlFor="demo-website-field">Website</label>
          <input
            id="demo-website-field"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-wave-ink">1. Finish level</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(["basic", "standard", "premium"] as DemoFinishLevel[]).map((opt) => {
              const selected = level === opt;
              const label = opt === "basic" ? "Basic" : opt === "premium" ? "Premium" : "Standard";
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setLevel(opt)}
                  className={`min-h-12 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    selected
                      ? "border-wave-accent bg-wave-accent/10 text-wave-ink ring-1 ring-wave-accent"
                      : "border-wave-line-strong bg-wave-card text-wave-ink hover:border-wave-teal"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-wave-ink">2. Location</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(["abuja", "lagos", "port_harcourt"] as DemoLocationKey[]).map((locKey) => {
              const cfg = DEMO_LOCATIONS[locKey];
              const selected = location === locKey;
              return (
                <button
                  key={locKey}
                  type="button"
                  onClick={() => setLocation(locKey)}
                  className={`min-h-12 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    selected
                      ? "border-wave-accent bg-wave-accent/10 text-wave-ink ring-1 ring-wave-accent"
                      : "border-wave-line-strong bg-wave-card text-wave-ink hover:border-wave-teal"
                  }`}
                >
                  {cfg.locationLabel}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-wave-muted">
            Demo assumption: {preview.est.location.holidayNote}
          </p>
        </fieldset>

        <div className="space-y-2">
          <label htmlFor="try-start-date" className="block text-sm font-semibold text-wave-ink">
            3. Work starts
          </label>
          <input
            id="try-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3.5 py-2 text-sm text-wave-ink"
          />
        </div>

        <div className="space-y-1.5 rounded-xl border border-wave-line bg-wave-bg p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-wave-muted">Estimated total (incl. 5% supervision)</span>
            <span className="font-bold text-wave-ink">{formatKobo(preview.est.grandTotalKobo)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-wave-muted">Planned finish</span>
            <span className="font-semibold text-wave-ink">{preview.sched.finish}</span>
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            {errorMsg}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 w-full rounded-full bg-wave-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-wave-accent-dark disabled:opacity-60"
        >
          {submitting ? "Working…" : "Create my project"}
        </button>
      </form>
    </main>
  );
}
