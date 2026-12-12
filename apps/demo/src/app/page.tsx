import Link from "next/link";
import { DEMOS } from "@/config/demos";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ModuleBadge } from "@/components/Wordmark";
import "./home.css";

export default function DemosRouter() {
  return (
    <div className="dh">
      <SiteNav />

      <main className="dh-wrap">
        <section className="dh-hero">
          <p className="dh-kicker">Free demos</p>
          <h1>Try Beavle before you build.</h1>
          <p className="dh-lede">Scaled-down versions of three modules. No sign-up. Pick one to start.</p>
        </section>

        <nav className="dh-grid" aria-label="Demos">
          {DEMOS.map((d) => (
            <article key={d.slug} className="dh-card" data-demo={d.slug}>
              <h2 className="dh-name"><ModuleBadge name={d.wordmark} /></h2>
              <p className="dh-blurb">{d.blurb}</p>
              <Link className="dh-open" href={d.href}>Try the demo</Link>
            </article>
          ))}
        </nav>
      </main>

      <SiteFooter />
    </div>
  );
}
