"use client";

import React from "react";
import Link from "next/link";
import LiveCameraFeeds from "@/components/LiveCameraFeeds";

export default function CamerasPage() {
  return (
    <main className="mx-auto min-h-[calc(100dvh-69px)] w-full max-w-3xl space-y-4 bg-wave-bg px-4 py-4 text-wave-ink sm:px-6">
      <Link
        href="/siteos/project"
        className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-wave-accent bg-transparent px-4 py-2 text-sm font-semibold text-wave-accent transition-colors hover:bg-wave-accent/10 hover:text-wave-accent-dark"
      >
        ← Home
      </Link>

      <header>
        <h1 className="text-2xl font-bold leading-tight text-wave-ink">Live sites</h1>
        <p className="mt-0.5 text-sm text-wave-muted">A live view from Abuja · Demo contractor (simulated)</p>
      </header>

      <LiveCameraFeeds />
    </main>
  );
}
