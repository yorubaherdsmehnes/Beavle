"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { BeavleMark, ModuleBadge } from "./Wordmark";
import type { WordmarkName } from "@/config/demos";
import { DEMOS, SITE_URL } from "@/config/demos";

// The one navbar for every demo route. The Beavle mark on the left, a menu button on the right. The menu is a slide-out drawer
// listing the demos and linking back to beavle.com. Same bar height and inset in both, so the close button sits where the menu button was.
export function SiteNav({ module }: { module?: WordmarkName }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the drawer whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  // Escape closes, and the page behind does not scroll while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className="site-nav">
        <div className="site-nav-inner">
          <div className="site-nav-brand">
            <Link href="/" aria-label="Beavle demos home" className="site-nav-logo">
              <BeavleMark />
            </Link>
            {module ? (
              <>
                <span className="site-nav-divider" aria-hidden="true" />
                <span className="site-nav-badge"><ModuleBadge name={module} /></span>
              </>
            ) : (
              <span className="site-nav-sub">Demos</span>
            )}
          </div>
          <button
            type="button"
            className="site-nav-menu"
            aria-expanded={open}
            aria-controls="site-drawer"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </header>

      {open && (
        <div className="site-drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <aside id="site-drawer" role="dialog" aria-modal="true" aria-label="Demo menu" className="site-drawer">
            <div className="site-drawer-top">
              <BeavleMark />
              <button type="button" className="site-nav-menu" aria-label="Close menu" onClick={() => setOpen(false)}>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <nav className="site-drawer-nav" aria-label="Demos">
              <Link href="/" className="site-drawer-row" aria-current={pathname === "/" ? "page" : undefined}>
                <span>All demos</span>
              </Link>
              {DEMOS.map((d) => (
                <Link key={d.slug} href={d.href} className="site-drawer-row" aria-current={pathname === d.href ? "page" : undefined}>
                  <span className="site-drawer-wm"><ModuleBadge name={d.wordmark} /></span>
                </Link>
              ))}
            </nav>

            <div className="site-drawer-foot">
              <a href={SITE_URL} className="site-drawer-back">Back to beavle.com</a>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
