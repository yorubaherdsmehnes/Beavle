"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { BeavleMark, ModuleBadge, ModuleWordmark } from "./Wordmark";
import type { WordmarkName } from "@/config/demos";
import { DEMOS, SITE_URL } from "@/config/demos";

// The one navbar for every demo route. It is sticky: ivory at the top, charcoal once the page scrolls. The Beavle mark on the left. On desktop (900px and up) the right side is a row of nav buttons:
// All demos, one per demo, and a link back to beavle.com. Below that it is a menu button that opens a slide-out drawer with the same
// links. Same bar height and inset in both, so the close button sits where the menu button was.
export function SiteNav({ module }: { module?: WordmarkName }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  // The bar is ivory at the top of the page and turns charcoal once the page is scrolled. It stays stuck to the top either way.
  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 8);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [pathname]);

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
      <header className="site-nav" data-scrolled={scrolled}>
        <div className="site-nav-inner">
          <div className="site-nav-brand">
            <Link href="/" aria-label="Beavle demos home" className="site-nav-logo">
              <BeavleMark />
            </Link>
            {module && (
              <>
                <span className="site-nav-divider" aria-hidden="true" />
                <span className="site-nav-badge"><ModuleBadge name={module} /></span>
              </>
            )}
            <sup className={`site-nav-sub${module ? " is-module" : ""}`}>DEMOS</sup>
          </div>

          <nav className="site-nav-links" aria-label="Demos">
            <Link href="/" className="site-nav-link" aria-current={isCurrent("/") ? "page" : undefined}>All demos</Link>
            {DEMOS.map((d) => (
              <Link key={d.slug} href={d.href} className="site-nav-link" aria-current={isCurrent(d.href) ? "page" : undefined}>
                <ModuleWordmark name={d.wordmark} />
              </Link>
            ))}
            <a href={SITE_URL} className="site-nav-link site-nav-ext">
              beavle.com
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </a>
          </nav>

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
              <Link href="/" className="site-drawer-row" aria-current={isCurrent("/") ? "page" : undefined}>
                <span className="site-drawer-label">All demos</span>
                <Chevron />
              </Link>
              {DEMOS.map((d) => (
                <Link key={d.slug} href={d.href} className="site-drawer-row" aria-current={isCurrent(d.href) ? "page" : undefined}>
                  <span className="site-drawer-wm"><ModuleBadge name={d.wordmark} /></span>
                  <Chevron />
                </Link>
              ))}
            </nav>

            <div className="site-drawer-foot">
              <a href={SITE_URL} className="site-drawer-back">Back to beavle.com<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg></a>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function Chevron() {
  return (
    <svg className="site-drawer-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
