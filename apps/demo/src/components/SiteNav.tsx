"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { BeavleMark, ModuleBadge, ModuleWordmark } from "./Wordmark";
import type { WordmarkName } from "@/config/demos";
import { DEMOS, SITE_URL } from "@/config/demos";

// The one navbar for every demo route. It is sticky: ivory at the top, charcoal once the page scrolls.
// The Beavle mark on the left always leads to the main Beavle site.
// Desktop (900px and up): the right side is a row of nav buttons (All demos, one per demo, beavle.com).
// Below that, on a demo page: the module badge (e.g. LOC8d DEMO) is a dropdown that switches between the demos, and the
// button on the right is a back arrow to the demos home. The home page has neither, since its cards already list the demos.
export function SiteNav({ module }: { module?: WordmarkName }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const switchRef = useRef<HTMLDivElement>(null);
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

  // Close the dropdown whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  // Escape or a tap outside closes the dropdown.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (switchRef.current && !switchRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <header className="site-nav" data-scrolled={scrolled}>
      <div className="site-nav-inner">
        <div className="site-nav-brand">
          <a href={SITE_URL} aria-label="Beavle home" className="site-nav-logo">
            <BeavleMark />
          </a>
          {module && (
            <>
              <span className="site-nav-divider" aria-hidden="true" />
              <div className="site-nav-badge site-nav-switch" ref={switchRef}>
                <button
                  type="button"
                  className="site-nav-switch-btn"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-controls="site-switch-menu"
                  aria-label={`${module} demo. Switch demo`}
                  onClick={() => setOpen((v) => !v)}
                >
                  <ModuleBadge name={module} />
                  <svg className="site-nav-switch-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {open && (
                  <div id="site-switch-menu" role="menu" aria-label="Switch demo" className="site-switch-menu">
                    {DEMOS.map((d) => (
                      <Link
                        key={d.slug}
                        href={d.href}
                        role="menuitem"
                        className="site-switch-row"
                        aria-current={isCurrent(d.href) ? "page" : undefined}
                        onClick={() => setOpen(false)}
                      >
                        <span className="site-switch-wm"><ModuleBadge name={d.wordmark} /></span>
                        <Chevron />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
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

        {/* Demo pages only, phones and tablets: "← Demos" goes back to the demos home (label hidden on the very narrowest phones). Desktop has the "All demos" button instead. */}
        {module && (
          <Link href="/" className="site-nav-back" aria-label="Back to all demos">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            <span className="site-nav-back-label">Demos</span>
          </Link>
        )}
      </div>
    </header>
  );
}

function Chevron() {
  return (
    <svg className="site-switch-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
