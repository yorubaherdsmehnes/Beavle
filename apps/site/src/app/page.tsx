import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/config/site";
import { HomeHero } from "@/components/HomeHero";
import { StatsBar } from "@/components/StatsBar";
import { HeroCarousel } from "@/components/HeroCarousel";
import { GlowZone } from "@/components/GlowZone";
import { WithTm } from "@/components/Tm";
import { ENGINES, MODULES } from "@/config/landing";

export const metadata = pageMeta({
  title: `${SITE.name}: ${SITE.tagline}`,
  description: SITE.description,
  path: "/",
});

// The home page: main hero, numbers bar, the highlights carousel, then a way into each page. Solutions, modules, engines,
// adverts and the help desk each have their own page.
const EXPLORE = [
  { href: "/solutions", title: "Solutions", desc: "DIY and Enterprise solutions. Pick the one that fits your role.", cta: "See solutions" },
  { href: "/modules", title: "Suites & Modules", desc: `Three suites and ${MODULES.length} modules, one for each stage of the job. Backed by ${ENGINES.map((e) => e.name).join(", ")} engines on our servers.`, cta: "See suites & modules" },
  { href: "/adverts", title: "Adverts", desc: "Sponsorship tiers inside workflows, dossiers and rollout briefings.", cta: "See options" },
  { href: "/help", title: "Help", desc: "Contact the team, get support, or report a bug or a wrong number.", cta: "Get help" },
] as const;

export default function HomePage() {
  return (
    <div className="landing">
      <HomeHero />
      <StatsBar />
      <HeroCarousel />

      <GlowZone>
        <section id="explore" className="intent-section explore">
          <div className="wrap">
            <div className="section-label">EXPLORE BEAVLE</div>
            <h2 className="section-heading">Where to next?</h2>
            <p className="section-sub">Each part of Beavle has its own page.</p>
            <div className="intent-grid">
              {EXPLORE.map((e) => (
                <Link key={e.href} href={e.href} className="intent-card">
                  <div>
                    <div className="intent-title">{e.title}</div>
                    <p className="intent-desc"><WithTm text={e.desc} /></p>
                  </div>
                  <span className="intent-cta">{e.cta}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </GlowZone>
    </div>
  );
}
