"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";

const ENTRANCE_COLLAPSE_MS = 4000;

// Floating "Install app" button, shown on every page and fixed to the bottom-left of the screen on phones and tablets and the bottom-right on desktop (1024px and up).
// It opens this site's own /install page (beavle.com/install), which lists every module as
// installable but greyed out until the app ships.
//
// Behaviour: the label "Install app" is shown for 4s, then slides shut to a round icon.
// It is hidden when the site is already running as an installed app. The footer leaves room at
// its bottom so the button never sits on text.
export function InstallAppButton() {
  const [open, setOpen] = useState(true);
  const [standalone, setStandalone] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) setStandalone(true);
    const t = window.setTimeout(() => setOpen(false), ENTRANCE_COLLAPSE_MS);
    return () => window.clearTimeout(t);
  }, []);

  // The button points at /install, so it is pointless on that page.
  if (standalone || pathname === "/install") return null;

  const href = "/install";

  return (
    <Link
      href={href}
      aria-label="Install the Beavle app"
      title="Install app"
      onClick={() => trackEvent("cta_click", { location: "install-fab", label: "Install app", destination: href })}
      className={`install-fab ${open ? "is-open" : ""}`}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4v11" />
        <path d="m7 11 5 5 5-5" />
        <path d="M5 20h14" />
      </svg>
      <span className="install-fab-label">Install app</span>
    </Link>
  );
}
