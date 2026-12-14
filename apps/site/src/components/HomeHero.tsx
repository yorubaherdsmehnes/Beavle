import Image from "next/image";
import { TrackedLink } from "./TrackedLink";
import { DEMO_URL } from "@/config/site";

// The main home hero. Sits under the transparent header (same -68px pull as the bar height), ivory, centred on phones and
// split copy / artwork from 1024px. The page's only h1. Styles: .hh in hero.css.
export function HomeHero() {
  return (
    <section id="hero" className="hh" aria-labelledby="hh-title">
      <div className="wrap hh-inner">
        <div className="hh-copy">
          <p className="hh-kicker">Pre-build due diligence &amp; viability</p>
          <h1 id="hh-title" className="hh-title">Design, Costing &amp; Execution Control</h1>
          <p className="hh-sub">
            Screen any location, stress-test project risk, and<br className="hh-br" /> manage delivery from initial floor plans and<br className="hh-br" /> material estimates down to every on-site<br className="hh-br" /> milestone.
          </p>
          <TrackedLink href={DEMO_URL} location="home-hero" label="Try the Demo" className="cta-primary hh-cta">
            Try the Demo
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 6 6 6-6 6M13 6l6 6-6 6" /></svg>
          </TrackedLink>
        </div>
        <div className="hh-art">
          <Image src="/hero/isometric-site.webp" alt="Animated sepia isometric drawing of a small neighbourhood with apartment blocks, tennis courts and tree-lined streets, and a floor plan drawn on one plot." width={960} height={540} priority unoptimized />
        </div>
      </div>
    </section>
  );
}
