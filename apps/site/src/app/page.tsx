import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/config/site";
import { HeroCarousel } from "@/components/HeroCarousel";
import { GlowZone } from "@/components/GlowZone";
import { ENGINES, MODULES, SUITES } from "@/config/landing";

export const metadata = pageMeta({
  title: `${SITE.name}: ${SITE.tagline}`,
  description: SITE.description,
  path: "/",
});

// The home page is now just the hero and a way into each page. Suites, modules, engines,
// adverts and the help desk each have their own page.
const EXPLORE = [
  { href: "/suites", tag: "SUITES & WORKFLOWS", title: "Suites", desc: `Pick the suite that fits your role. ${SUITES.length} suites, from ${SUITES[0].price}.`, cta: "See suites" },
  { href: "/modules", tag: "MODULES & ENGINES", title: "Modules & Engines", desc: `${MODULES.length} modules, one for each stage of the job, backed by ${ENGINES.map((e) => e.name).join(", ")} on our servers. You see the results, not the raw data.`, cta: "See modules & engines" },
  { href: "/adverts", tag: "RATES & SPONSORSHIPS", title: "Adverts", desc: "Sponsorship tiers inside workflows, dossiers and rollout briefings.", cta: "See rates" },
  { href: "/help", tag: "HELP DESK", title: "Help", desc: "Contact the team, get support, or report a bug or a wrong number.", cta: "Get help" },
] as const;

export default function HomePage() {
  return (
    <div className="landing">
      <HeroCarousel />

      <GlowZone>
        <section id="explore" className="intent-section">
          <div className="wrap">
            <div className="section-label">EXPLORE BEAVLE</div>
            <h2 className="section-heading">Where to next?</h2>
            <p className="section-sub">Each part of Beavle has its own page.</p>
            <div className="intent-grid">
              {EXPLORE.map((e) => (
                <Link key={e.href} href={e.href} className="intent-card">
                  <div>
                    <div className="intent-tag">{e.tag}</div>
                    <div className="intent-title">{e.title}</div>
                    <p className="intent-desc">{e.desc}</p>
                  </div>
                  <span className="intent-cta">{e.cta}<span className="intent-cta-arrow" aria-hidden="true">&#8594;</span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </GlowZone>
    </div>
  );
}
