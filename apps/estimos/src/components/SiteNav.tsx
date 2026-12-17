"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { BeavleMark, ModuleBadge, ModuleWordmark } from "./Wordmark";
import type { WordmarkName } from "@/config/demos";
import { DEMOS, SITE_URL } from "@/config/demos";

// The navbar. It is sticky: ivory at the top, charcoal once the page scrolls. The Beavle mark on the left. On desktop (900px and up) the right side is a row of nav buttons:
// All demos, one per demo, and a link back to beavle.com. Below that there is no menu button, only the logo and module badge.
export function SiteNav({ module }: { module?: WordmarkName }) {
  const pathname = usePathname();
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

  return (
    <>
      <header className="site-nav" data-scrolled={scrolled}>
        <div className="site-nav-inner">
          <div className="site-nav-brand">
            <a href={SITE_URL} aria-label="Beavle home" className="site-nav-logo">
              <BeavleMark />
            </a>
            {module && (
              <>
                <span className="site-nav-divider" aria-hidden="true" />
                <span className="site-nav-badge"><ModuleBadge name={module} /></span>
              </>
            )}
          </div>

          <nav className="site-nav-links" aria-label="Main">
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
        </div>
      </header>
    </>
  );
}
