import Link from "next/link";
import type { ReactNode } from "react";
import { ArtDusk } from "./hero/ArtDusk";
import { ArtBridge } from "./hero/ArtBridge";
import { ArtSkyline } from "./hero/ArtSkyline";

// A short version of the home page hero for inner pages: same colour themes, grid, glow and
// artwork as the three home slides, with a kicker pill, a title and an optional line of copy.
// "page" runs edge to edge under the top bar; "section" is a rounded band inside a page.

export type MiniHeroTheme = "dusk" | "bridge" | "skyline";

const THEMES = {
  dusk: {
    sky: "bh-sky-dusk",
    glow: "bg-[#E86A2A]/35",
    pill: "bg-[#E86A2A]/20 border-[#E86A2A]/45",
    dot: "bg-[#FDBA74]",
    text: "text-[#FDBA74]",
    Art: ArtDusk,
  },
  bridge: {
    sky: "bh-sky-bridge",
    glow: "bg-[#2563EB]/35",
    pill: "bg-[#2563EB]/25 border-[#60A5FA]/45",
    dot: "bg-[#93C5FD]",
    text: "text-[#93C5FD]",
    Art: ArtBridge,
  },
  skyline: {
    sky: "bh-sky-skyline",
    glow: "bg-[#10B981]/28",
    pill: "bg-[#10B981]/20 border-[#34D399]/45",
    dot: "bg-[#6EE7B7]",
    text: "text-[#6EE7B7]",
    Art: ArtSkyline,
  },
} as const;

export function MiniHero({
  theme = "bridge",
  size = "page",
  id,
  title,
  sub,
  back,
  children,
}: {
  theme?: MiniHeroTheme;
  size?: "page" | "section";
  id?: string;
  kicker: string;
  title: string;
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
      className={`mh ${isPage ? "mh-page" : "mh-section"} relative overflow-hidden bg-[#0B0B0D] text-white`}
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
            &#8592; {back.label}
          </Link>
        )}
        <Heading className="bh-display mh-title">{title}</Heading>
        {sub && <p className="mh-sub">{sub}</p>}
        {children && <div className="mh-actions">{children}</div>}
      </div>
    </section>
  );
}
