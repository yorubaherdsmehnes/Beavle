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

type ChoiceOption<T extends string> = { value: T; label: string };

// Three-way choice drawn as radio buttons: keyboard arrows work, and the selected one is shown by border, tint and ring.
function ChoiceGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  hint,
}: {
  legend: string;
  name: string;
  options: ChoiceOption<T>[];
  value: T;
  onChange: (next: T) => void;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="text-base font-semibold text-wave-ink">{legend}</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {options.map((opt) => (
          <label key={opt.value} className="block cursor-pointer">
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 items-center justify-center rounded-xl border border-wave-line-strong bg-wave-card px-2 py-2 text-center text-sm font-semibold leading-tight text-wave-ink transition-colors hover:border-wave-teal peer-checked:border-wave-accent peer-checked:bg-wave-accent/10 peer-checked:ring-1 peer-checked:ring-wave-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-wave-teal">
              {opt.label}
            </span>
          </label>
        ))}
      </div>
      {hint ? <p className="mt-2 text-sm leading-snug text-wave-muted">{hint}</p> : null}
    </fieldset>
  );
}

// "2027-05-06" -> "6 May 2027". Anything that is not a plain date is shown as it came.
function formatDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

const FINISH_OPTIONS: ChoiceOption<DemoFinishLevel>[] = [
  { value: "basic", label: "Basic" },
  { value: "standard", label: "Standard" },
  { value: "premium", label: "Premium" },
];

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

  const locationOptions: ChoiceOption<DemoLocationKey>[] = (["abuja", "lagos", "port_harcourt"] as DemoLocationKey[]).map(
    (key) => ({ value: key, label: DEMO_LOCATIONS[key].locationLabel }),
  );

  return (
    <main className="mx-auto w-full max-w-2xl bg-wave-bg px-5 pb-10 pt-2 text-wave-ink sm:px-6 sm:pt-6">
      <Link
        href="/siteos"
        className="-ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-wave-muted hover:text-wave-ink"
      >
        ← Back
      </Link>

      <header>
        <h1 className="text-balance text-[1.5rem] font-bold leading-tight tracking-tight text-wave-ink sm:text-[2rem]">
          Set up your <span className="whitespace-nowrap">2-bedroom</span> bungalow
        </h1>
        <p className="mt-1.5 text-base leading-snug text-wave-muted">
          The estimate updates as you choose.
        </p>
      </header>

      <form onSubmit={handleCreate} className="mt-5 space-y-5">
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

        <ChoiceGroup legend="Finish level" name="finish-level" options={FINISH_OPTIONS} value={level} onChange={setLevel} />

        <ChoiceGroup
          legend="Location"
          name="location"
          options={locationOptions}
          value={location}
          onChange={setLocation}
          hint={`Demo assumption: ${preview.est.location.holidayNote}`}
        />

        <div>
          <label htmlFor="try-start-date" className="block text-base font-semibold text-wave-ink">
            Work starts
          </label>
          <input
            id="try-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-2 min-h-11 w-full rounded-xl border border-wave-line-strong bg-wave-card px-3.5 py-2 text-base text-wave-ink sm:max-w-xs"
          />
        </div>

        <dl className="divide-y divide-wave-line overflow-hidden rounded-2xl border border-wave-line bg-wave-card">
          <div className="px-4 py-3">
            <dt className="text-sm text-wave-muted">Estimated total</dt>
            <dd className="text-[1.5rem] font-bold leading-tight text-wave-ink">
              {formatKobo(preview.est.grandTotalKobo)}
            </dd>
            <dd className="text-sm text-wave-muted">Includes 5% supervision</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-4 py-2">
            <dt className="text-sm text-wave-muted">Planned finish</dt>
            <dd className="text-base font-semibold text-wave-ink">{preview.sched.finish ? formatDay(preview.sched.finish) : "Not set yet"}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-4 py-2">
            <dt className="text-sm text-wave-muted">Project</dt>
            <dd className="text-right text-base font-semibold text-wave-ink">{preview.est.title}</dd>
          </div>
        </dl>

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
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-wave-accent px-8 py-2.5 text-base font-semibold text-white transition-colors hover:bg-wave-accent-dark disabled:opacity-60 sm:w-auto"
        >
          {submitting ? "Working…" : "Create my project"}
        </button>
      </form>
    </main>
  );
}
