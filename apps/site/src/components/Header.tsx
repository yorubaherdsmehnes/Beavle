"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Logo } from "./Logo";
import { useDialog } from "@/hooks/useDialog";
import { PAGES } from "@/config/site";
import { COMPANY, HELP_TOPICS, helpSlug } from "@/config/landing";

const NAV = PAGES.filter((p) => p.nav);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

// Top bar: the logo and a menu button. Everything else is in the drawer.
export function Header() {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setMenu(false), [pathname]);

  // On the home page the bar is clear over the hero until the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const clear = pathname === "/" && !scrolled;

  return (
    <>
      <header className={`sticky top-0 z-40 border-b border-[var(--border-subtle-dark)] bg-[var(--surface-charcoal)] text-[var(--ink-inverse)] ${clear ? "bh-header-clear" : ""}`}>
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

function Drawer({ onClose }: { onClose: () => void }) {
  const ref = useDialog<HTMLElement>(onClose);
  const [help, setHelp] = useState(false);

  return (
    <div className="drawer-backdrop open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside id="site-menu" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Site menu" className="drawer-panel on-charcoal">
        <div className="drawer-top">
          <Logo className="h-5 w-[107px]" />
          <button type="button" className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full bg-transparent text-[var(--ink-inverse)]" aria-label="Close menu" onClick={onClose}><CloseIcon /></button>
        </div>

        <Link href="/suites" className="drawer-row" onClick={onClose}>
          <span>SUITES</span>
        </Link>
        <Link href="/modules" className="drawer-row" onClick={onClose}>
          <span>MODULES & ENGINES</span>
        </Link>
        {NAV.map((p) => (
          <Link key={p.path} href={p.path} className="drawer-row" onClick={onClose}>
            <span>{p.label.toUpperCase()}</span>
          </Link>
        ))}
        <Link href="/news" className="drawer-row" onClick={onClose}>
          <span>NEWS</span>
        </Link>
        <Link href="/careers" className="drawer-row" onClick={onClose}>
          <span>CAREERS</span>
        </Link>
        <Link href="/adverts" className="drawer-row" onClick={onClose}>
          <span>ADVERTS</span>
        </Link>

        <button type="button" className="drawer-row" aria-expanded={help} aria-controls="help-accordion" onClick={() => setHelp((v) => !v)}>
          <span>HELP</span>
        </button>
        <div id="help-accordion" className={`accordion-body ${help ? "open" : ""}`}>
          {HELP_TOPICS.map((t) => (
            <Link key={t} href={`/help/${helpSlug(t)}`} className="sub-action-btn" onClick={onClose}>
              <span>{t}</span><span aria-hidden="true">&#8594;</span>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
