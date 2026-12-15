"use client";

import { publicError } from "@/lib/errors/client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { demoFetch } from "@/lib/siteos/demoApi";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatKobo } from "@/domains/siteos/money";
import {
  adaptWorkspace,
  type AdaptedWorkspace,
  type DemoStatusChipLabel,
  type RawDemoWorkspaceResponse,
} from "@/lib/siteos/workspaceAdapter";

function StageIcon({ chip }: { chip: DemoStatusChipLabel }) {
  const common = { width: 24, height: 24, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (chip === "Certified" || chip === "Paid") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="var(--color-wave-green)" />
        <path d="m7 12.5 3.2 3.2L17 8.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (chip === "Waiting for you") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="var(--color-wave-amber)" />
        <path d="M12 7v6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="16.8" r="1.4" fill="#fff" />
      </svg>
    );
  }
  if (chip === "In progress") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" fill="none" stroke="var(--teal)" strokeWidth="2.4" />
        <path d="M12 2a10 10 0 0 1 0 20z" fill="var(--teal)" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="var(--line-strong)" strokeWidth="2.4" strokeDasharray="3.5 3.5" />
    </svg>
  );
}

function statusTextClass(chip: DemoStatusChipLabel): string {
  switch (chip) {
    case "Certified":
    case "Paid":
      return "text-emerald-900";
    case "Waiting for you":
      return "text-amber-900";
    case "In progress":
      return "text-wave-teal";
    default:
      return "text-wave-muted";
  }
}

// Short forms for narrow screens, so the four summary tiles can stay on one line.
function compactKobo(kobo: number): string {
  const naira = kobo / 100;
  const trim = (n: number) => String(Math.round(n * 10) / 10);
  if (naira >= 1_000_000) return `₦${trim(naira / 1_000_000)}M`;
  if (naira >= 1_000) return `₦${trim(naira / 1_000)}K`;
  return `₦${Math.round(naira)}`;
}

function shortDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${months[m - 1]} ${y}`;
}

export default function TryProjectHomePage() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<AdaptedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [fadeRight, setFadeRight] = useState(true);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await demoFetch("/api/try/workspace", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(publicError(data.error ?? `HTTP ${res.status}`, "siteos/project"));
        setLoading(false);
        return;
      }
      setWorkspace(adaptWorkspace(data as RawDemoWorkspaceResponse));
      setLoading(false);
    } catch (err) {
      setErrorMsg(publicError(err, "siteos/project"));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  async function handleStartOver() {
    setResetting(true);
    try {
      await demoFetch("/api/try/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: workspace?.projectId }),
      });
      router.push("/siteos");
    } catch (err) {
      setResetting(false);
      setErrorMsg(publicError(err, "siteos/project"));
    }
  }

  if (loading && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="rounded-2xl border border-wave-line bg-wave-card p-6 text-base font-medium">
          Working…
        </div>
      </main>
    );
  }

  if (errorMsg && !workspace) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-2xl bg-wave-bg px-4 py-8 text-wave-ink sm:px-6">
        <div className="space-y-4 rounded-2xl border border-wave-line bg-wave-card p-6">
          <p className="text-sm text-wave-ink">{errorMsg}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadWorkspace}
              className="min-h-12 rounded-full bg-wave-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wave-accent-dark transition-colors"
            >
              Retry
            </button>
            <Link
              href="/siteos"
              className="inline-flex min-h-12 items-center rounded-full px-4 py-2.5 text-sm font-semibold border border-wave-teal bg-transparent text-wave-teal hover:bg-wave-teal-tint transition-colors"
            >
              Back to start
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!workspace) return null;

  const commaAt = workspace.title.lastIndexOf(",");
  const projectName = commaAt > 0 ? workspace.title.slice(0, commaAt).trim() : workspace.title;
  const projectPlace = commaAt > 0 ? workspace.title.slice(commaAt + 1).trim() : null;
  const tabs = [
    { label: "Overview", href: "/siteos/project" },
    { label: "Budget", href: "/siteos/project/budget" },
    { label: "Schedule", href: "/siteos/project/schedule" },
    { label: "Record", href: "/siteos/project/record" },
    ...(workspace.allStagesCertifiedAndPaid
      ? [{ label: "Wrap up", href: "/siteos/project/wrap-up" }]
      : []),
  ];
  const primaryTabs = tabs.slice(0, 3);
  const moreTabs = tabs.slice(3);

  return (
    <>
    <div
      ref={menuRef}
      className="sticky top-[69px] z-10 border-b border-wave-line bg-wave-card"
    >
      <div className="mx-auto flex max-w-7xl items-stretch px-2 sm:px-4">
        <nav aria-label="Project sections" className="flex min-w-0 flex-1 items-stretch">
          {primaryTabs.map((tab, i) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={i === 0 ? "page" : undefined}
              className={`relative inline-flex min-h-12 items-center whitespace-nowrap px-3 text-sm font-semibold sm:px-4 ${
                i === 0
                  ? "text-wave-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-wave-teal"
                  : "text-wave-muted hover:bg-wave-bg hover:text-wave-ink"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="relative shrink-0">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`inline-flex h-full min-h-12 items-center gap-1 px-3 text-sm font-semibold hover:bg-wave-bg hover:text-wave-ink sm:px-4 ${
              menuOpen ? "bg-wave-bg text-wave-ink" : "text-wave-muted"
            }`}
          >
            More
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`transition-transform ${menuOpen ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {menuOpen ? (
            <div
              role="menu"
              aria-label="More"
              className="absolute right-0 top-full z-30 w-52 border border-t-0 border-wave-line bg-wave-card shadow-lg"
            >
              {moreTabs.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center px-4 text-sm font-medium text-wave-ink hover:bg-wave-bg"
                >
                  {tab.label}
                </Link>
              ))}
              <div className="h-px bg-wave-line" />
              <button
                type="button"
                role="menuitem"
                disabled={resetting}
                onClick={handleStartOver}
                className="flex min-h-12 w-full items-center px-4 text-left text-sm font-medium text-red-700 hover:bg-wave-bg disabled:opacity-60"
              >
                {resetting ? "Working…" : "Start over"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>

    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-7xl space-y-3 bg-wave-bg px-4 py-4 text-wave-ink sm:px-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold leading-tight text-wave-ink">
            {projectName}
          </h1>
          <p className="mt-0.5 text-sm text-wave-muted">
            {projectPlace ? `${projectPlace} · ` : ""}Demo contractor (simulated)
          </p>
        </div>

        <Link
          href="/siteos/project/cameras"
          aria-label="Live sites"
          title="Live sites"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-wave-line bg-wave-card text-wave-ink shadow-sm transition hover:border-wave-teal"
        >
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
          >
            <path d="M16.75 12h3.632a1 1 0 0 1 .894 1.447l-2.034 4.069a1 1 0 0 1-1.708.134l-2.124-2.97" />
            <path d="M17.106 9.053a1 1 0 0 1 .447 1.341l-3.106 6.211a1 1 0 0 1-1.342.447L3.61 12.3a2.92 2.92 0 0 1-1.3-3.91L3.69 5.6a2.92 2.92 0 0 1 3.92-1.3z" />
            <path d="M2 19h3.76a2 2 0 0 0 1.8-1.1L9 15" />
            <path d="M2 21v-4" />
            <path d="M7 9h.01" />
          </svg>
        </Link>
      </header>

      {workspace.runnerError ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {workspace.runnerError}
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-3">
        <section
          aria-label="Your next step"
          className="flex flex-col gap-3 rounded-2xl bg-wave-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:col-span-2"
        >
          <div className="min-w-0 space-y-2">
            <div className="text-sm font-semibold text-wave-accent">Your next step</div>
            {workspace.nextStep.title ? (
              <>
                <p className="text-lg font-bold leading-snug text-wave-ink">
                  {workspace.nextStep.title}
                </p>
                {workspace.nextStep.facts && workspace.nextStep.facts.length > 0 ? (
                  <div className="space-y-1">
                    {workspace.nextStep.facts.some((f) => f.label === "Amount") ? (
                      <div className="text-3xl font-bold leading-tight text-wave-ink">
                        {workspace.nextStep.facts.find((f) => f.label === "Amount")?.value}
                      </div>
                    ) : null}
                    <p className="text-sm text-wave-muted">
                      {workspace.nextStep.facts
                        .filter((f) => f.label !== "Amount")
                        .map((fact, i) => (
                          <span key={fact.label}>
                            {i > 0 ? <span aria-hidden="true">  ·  </span> : null}
                            {fact.label}{" "}
                            <span className="font-semibold text-wave-ink">{fact.value}</span>
                          </span>
                        ))}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-base font-semibold leading-snug text-wave-ink">
                {workspace.nextStep.sentence}
              </p>
            )}
          </div>
          <Link
            href={workspace.nextStep.href}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-full bg-wave-accent px-5 py-2 text-sm font-semibold text-white transition hover:bg-wave-accent-dark sm:w-auto"
          >
            {workspace.nextStep.buttonLabel}
          </Link>
        </section>

        <section
          aria-label="Overall progress"
          className="flex flex-col justify-center gap-2 rounded-2xl border border-wave-line bg-wave-card px-4 py-3 shadow-sm"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-wave-muted">Overall progress</span>
            <span className="text-xl font-bold leading-none text-wave-ink">
              {workspace.overallPct}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-wave-bg"
            role="progressbar"
            aria-valuenow={workspace.overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-wave-teal transition-all"
              style={{ width: `${Math.min(100, Math.max(0, workspace.overallPct))}%` }}
            />
          </div>
        </section>
      </div>

      <section
        aria-label="Project summary"
        className="flex gap-1.5 md:gap-3"
      >
        {[
          { short: "Budget", label: "Planned budget", compact: compactKobo(workspace.plannedKobo), value: formatKobo(workspace.plannedKobo) },
          { short: "Approved", label: "Approved", compact: compactKobo(workspace.committedKobo), value: formatKobo(workspace.committedKobo) },
          { short: "Paid", label: "Paid", compact: compactKobo(workspace.confirmedKobo), value: formatKobo(workspace.confirmedKobo) },
          { short: "Finish", label: "Planned finish", compact: shortDate(workspace.plannedFinishDate), value: workspace.plannedFinishDate ?? "—" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="min-w-0 flex-auto rounded-2xl border border-wave-line bg-wave-card px-2 py-2.5 shadow-sm md:flex-1 md:basis-0 md:p-4"
          >
            <span className="block whitespace-nowrap text-xs text-wave-muted md:text-sm">
              <span className="md:hidden">{kpi.short}</span>
              <span className="hidden md:inline">{kpi.label}</span>
            </span>
            <span className="mt-1 block whitespace-nowrap text-sm font-bold leading-tight text-wave-ink md:text-lg lg:text-2xl">
              <span className="md:hidden">{kpi.compact}</span>
              <span className="hidden md:inline">{kpi.value}</span>
            </span>
          </div>
        ))}
      </section>

      <section aria-label="Six build stages" className="space-y-2">
        <h2 className="text-lg font-bold text-wave-ink">Stages</h2>
        <div className="relative">
        <div className="-mx-4 flex scroll-pl-4 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-6 sm:scroll-pl-6 sm:px-6 lg:mx-0 lg:scroll-pl-0 lg:px-0"
          onScroll={(e) => {
            const el = e.currentTarget;
            setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
          }}
        >
          {workspace.stages.map((st, idx) => (
            <Link
              key={st.id}
              href={`/siteos/project/stage/${st.code.toLowerCase()}`}
              className={`group flex min-w-[calc((100vw-2.5rem)/2.5)] flex-1 basis-[calc((100vw-2.5rem)/2.5)] snap-start flex-col gap-2 rounded-2xl border p-2.5 shadow-sm sm:min-w-[10rem] sm:basis-[10rem] sm:gap-2.5 sm:p-3 transition hover:border-wave-teal ${
                st.chipLabel === "Waiting for you"
                  ? "border-amber-300 bg-amber-50"
                  : "border-wave-line bg-wave-card"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <StageIcon chip={st.chipLabel} />
                  <span className="text-xs font-semibold text-wave-muted">Stage {idx + 1}</span>
                </div>
                <span
                  aria-hidden="true"
                  className="text-lg leading-none text-wave-muted transition group-hover:translate-x-0.5 group-hover:text-wave-ink"
                >
                  ›
                </span>
              </div>

              <div>
                <div className="text-sm font-bold leading-snug text-wave-ink [overflow-wrap:anywhere] sm:text-base">{st.trade}</div>
                <div className={`mt-0.5 text-sm font-semibold ${statusTextClass(st.chipLabel)}`}>
                  {st.chipLabel}
                </div>
              </div>

              <div className="mt-auto flex items-center gap-2 pt-1">
                <span className="text-lg font-bold leading-none text-wave-ink">{st.progressPct}%</span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-wave-bg">
                  <div
                    className="h-full rounded-full bg-wave-teal transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, st.progressPct))}%` }}
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 -right-4 w-14 bg-linear-to-l from-wave-bg to-transparent transition-opacity duration-200 sm:-right-6 lg:hidden ${
            fadeRight ? "opacity-100" : "opacity-0"
          }`}
        />
        </div>
      </section>
    </main>
    </>
  );
}
