"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Logo } from "./Logo";
import { useDialog } from "@/hooks/useDialog";
import { COMPANY, HELP_TOPICS, helpSlug } from "@/config/landing";

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

// useLayoutEffect warns on the server, so fall back to useEffect there.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// The bar is clear over the ivory hero until the page is scrolled. That state is NOT React state: it is data-nav="top|scrolled"
// on <html>, which the inline script in layout.tsx sets before first paint and keeps current on every scroll. Driving it from
// React state made the bar wrong until hydration (refresh) and a beat behind the scroll reset (page change).
const syncNav = () => {
  document.documentElement.dataset.nav = window.scrollY > 20 ? "scrolled" : "top";
};

// Top bar: the logo and a menu button. Everything else is in the drawer.
export function Header() {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);

  useEffect(() => setMenu(false), [pathname]);

  // Re-check as soon as this page commits, and again after the router has reset the scroll position.
  useIsoLayoutEffect(() => {
    syncNav();
    const id = requestAnimationFrame(() => requestAnimationFrame(syncNav));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  // Fallback in case the inline script was blocked; writing the same value twice is harmless.
  useEffect(() => {
    window.addEventListener("scroll", syncNav, { passive: true });
    window.addEventListener("pageshow", syncNav);
    return () => {
      window.removeEventListener("scroll", syncNav);
      window.removeEventListener("pageshow", syncNav);
    };
  }, []);

  return (
    <>
      <header className="site-header sticky top-0 z-40 border-b border-[var(--border-subtle-dark)] bg-[var(--surface-charcoal)] text-[var(--ink-inverse)]">
        <div className="wrap flex h-[68px] items-center justify-between gap-3">
          <div className="flex items-center">
            <Logo className="h-5 w-[107px]" />
            <span className="brand-sub">{COMPANY}</span>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full bg-transparent text-[var(--ink-inverse)]"
              aria-expanded={menu}
              aria-controls="site-menu"
              aria-label="Open menu"
              onClick={() => setMenu(true)}
            >
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      {menu && <Drawer onClose={() => setMenu(false)} />}
    </>
  );
}

const DRAWER_LINKS = [
  { href: "/suites", label: "SUITES" },
  { href: "/modules", label: "MODULES & ENGINES" },
  { href: "/news", label: "NEWS" },
  { href: "/careers", label: "CAREERS" },
  { href: "/adverts", label: "ADVERTS" },
];

function Drawer({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [help, setHelp] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Closing plays the slide-out first; the drawer unmounts when the animation ends.
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(onClose, 480); // safety net if animationend never fires
  }, [onClose]);

  const ref = useDialog<HTMLElement>(requestClose);

  return (
    <div className={`drawer-backdrop open${closing ? " closing" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose(); }}>
      <aside
        id="site-menu"
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        className="drawer-panel on-charcoal"
        onAnimationEnd={(e) => { if (closing && e.target === e.currentTarget) onClose(); }}
      >
        {/* Same height, icon size and right inset as the page navbar, so the close button sits exactly where the menu button was. */}
        <div className="drawer-top">
          <Logo className="h-5 w-[107px]" />
          <button type="button" className="drawer-close" aria-label="Close menu" onClick={requestClose}><CloseIcon /></button>
        </div>

        <nav className="drawer-nav" aria-label="Site">
          {DRAWER_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="drawer-row" aria-current={isActive(l.href) ? "page" : undefined} onClick={requestClose}>
              <span>{l.label}</span>
            </Link>
          ))}

          <button type="button" className="drawer-row" aria-expanded={help} aria-controls="help-accordion" onClick={() => setHelp((v) => !v)}>
            <span>HELP</span>
            <svg viewBox="0 0 24 24" width="18" height="18" style={{ width: 18, height: 18, flex: "none" }} className="drawer-chevron" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div id="help-accordion" className={`accordion-body ${help ? "open" : ""}`}>
            {HELP_TOPICS.map((t) => (
              <Link key={t} href={`/help/${helpSlug(t)}`} className="sub-action-btn" onClick={requestClose}>
                <span>{t}</span><span aria-hidden="true">&#8594;</span>
              </Link>
            ))}
          </div>
        </nav>
      </aside>
    </div>
  );
}
