import type { CSSProperties, ReactNode } from "react";
import { GlowZone } from "./GlowZone";
import { MiniHero, type MiniHeroTheme } from "./MiniHero";

// Shared frame for the inner pages: a mini hero in one of the three home page themes, then the content.
export function SubPage({
  kicker, title, sub, back, accent, theme = "bridge", variant, actions, dark, children,
}: {
  kicker: string;
  title: ReactNode;
  sub?: ReactNode;
  back?: { href: string; label: string };
  // Optional page colour (suite pages): recolours the back link. Without it the back link stays terracotta.
  accent?: { color: string; ink: string };
  theme?: MiniHeroTheme;
  variant?: "default" | "feature";
  actions?: ReactNode;
  // Enterprise solution pages: dark page, header and footer (see dark.css).
  dark?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`landing sub-page${dark ? " theme-dark" : ""}`}
      style={accent ? ({ "--page-accent": accent.color, "--page-accent-ink": accent.ink } as CSSProperties) : undefined}
    >
      <MiniHero theme={theme} variant={variant} kicker={kicker} title={title} sub={sub} back={back}>{actions}</MiniHero>
      <GlowZone>
        <section className="intent-section explore">
          <div className="wrap">{children}</div>
        </section>
      </GlowZone>
    </div>
  );
}
