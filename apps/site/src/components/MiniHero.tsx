import Link from "next/link";
import type { ReactNode } from "react";
import { ArtDusk } from "./hero/ArtDusk";
import { ArtBridge } from "./hero/ArtBridge";
import { ArtSkyline } from "./hero/ArtSkyline";

export type MiniHeroTheme = "dusk" | "bridge" | "skyline";

const THEMES = {
  dusk: {
    sky: "bh-sky-dusk",
    glow: "bg-[var(--accent-terracotta)]/30",
    Art: ArtDusk,
  },
  bridge: {
    sky: "bh-sky-bridge",
    glow: "bg-[var(--accent-navy)]/45",
    Art: ArtBridge,
  },
  skyline: {
    sky: "bh-sky-skyline",
    glow: "bg-[var(--accent-teal)]/35",
    Art: ArtSkyline,
  },
} as const;

export function MiniHero({
  theme = "bridge",
  size = "page",
  variant = "default",
  id,
  title,
  sub,
  back,
  children,
}: {
  theme?: MiniHeroTheme;
  size?: "page" | "section";
  // "feature" gives the page hero a roomier layout with solid action buttons (see .mh-feature in hero.css).
  variant?: "default" | "feature";
  id?: string;
  kicker: string;
  title: ReactNode;
  sub?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  const t = THEMES[theme];
  const isPage = size === "page";
  const Heading = isPage ? "h1" : "h2";

  return (
    <section
      id={id}
      className={`on-charcoal mh ${isPage ? "mh-page" : "mh-section"}${variant === "feature" ? " mh-feature" : ""} relative overflow-hidden`}
    >
      <div className={`absolute inset-0 ${t.sky}`} aria-hidden="true">
        <div className="absolute inset-0 bh-grid" />
        <div className={`absolute -top-12 right-[8%] h-56 w-56 rounded-full blur-3xl sm:h-80 sm:w-80 ${t.glow}`} />
        <div className="mh-art">
          <t.Art />
        </div>
      </div>
      <div className={isPage ? "mh-fade-page absolute inset-0 h-[auto]" : "mh-fade-section absolute inset-0"} aria-hidden="true" />

      <div className={isPage ? "wrap mh-inner" : "mh-inner mh-inner-section"}>
        {back && (
          <Link href={back.href} className="mh-back bh-mono">
            <svg className="mh-back-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M13 8H3M7.5 3.5 3 8l4.5 4.5" />
            </svg>
            <span>{back.label}</span>
          </Link>
        )}
        <Heading className="bh-display mh-title">{title}</Heading>
        {sub && <p className="mh-sub">{sub}</p>}
        {children && <div className="mh-actions">{children}</div>}
      </div>
    </section>
  );
}
