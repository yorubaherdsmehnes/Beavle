import type { ReactNode } from "react";
import { GlowZone } from "./GlowZone";
import { MiniHero, type MiniHeroTheme } from "./MiniHero";

// Shared frame for the inner pages: a mini hero in one of the three home page themes, then the content.
export function SubPage({
  kicker, title, sub, back, theme = "bridge", variant, actions, children,
}: {
  kicker: string;
  title: ReactNode;
  sub?: ReactNode;
  back?: { href: string; label: string };
  theme?: MiniHeroTheme;
  variant?: "default" | "feature";
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="landing sub-page">
      <MiniHero theme={theme} variant={variant} kicker={kicker} title={title} sub={sub} back={back}>{actions}</MiniHero>
      <GlowZone>
        <section className="intent-section explore">
          <div className="wrap">{children}</div>
        </section>
      </GlowZone>
    </div>
  );
}
