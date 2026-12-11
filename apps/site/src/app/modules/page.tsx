import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { MiniHero } from "@/components/MiniHero";
import { WithTm } from "@/components/Tm";
import { ModuleWordmark } from "@/components/ModuleWordmark";
import { ENGINES, MODULES, NON_RELIANCE, moduleSlug } from "@/config/landing";
import { LIVE_DEMOS } from "@/config/site";

export const metadata = pageMeta({
  title: "Modules & Engines",
  description: "Six Beavle modules (iDRAW, EstimOS, LOC8d, WaVES, SiteOS, OrbitOS) and the NCID, DCID and BMED engines that run behind them on Beavle's servers.",
  path: "/modules",
});

export default function ModulesPage() {
  return (
    <SubPage
      theme="bridge"
      variant="feature"
      kicker="MODULES & ENGINES"
      title="Modules & Engines"
      sub={
        <>
          Six modules, one for each stage of the job, backed by three engines that run on our servers.
          <span className="mh-note">Open a module to see a preview.</span>
        </>
      }
      actions={
        <>
          <a href="#modules" className="mh-btn mh-btn-primary">{MODULES.length} Modules</a>
          <a href="#engines" className="mh-btn mh-btn-dark">{ENGINES.length} Engines</a>
        </>
      }
    >
      <MiniHero id="modules" size="section" theme="dusk" kicker="MODULES" title="Modules" />
      <div className="cards-grid-3 mod-grid" style={{ marginTop: 16 }}>
        {MODULES.map((m) => {
          const slug = moduleSlug(m.name);
          const demo = LIVE_DEMOS[slug];
          // The module name is the card's main link: its ::after stretches over the whole card, so a click anywhere on the
          // card opens /modules/<slug>. The "Try the demo" button sits above that and goes straight to the demo.
          return (
            <article key={m.name} className="surface-card mod-card">
              <h2 className="mod-name">
                <Link href={`/modules/${slug}`} className="mod-link"><WithTm text={m.name} /></Link>
              </h2>
              <p className="mod-desc">{m.desc}</p>
              {demo && <a href={demo} className="mod-cta" aria-label={`Try the ${m.name} demo`}>Try the demo</a>}
            </article>
          );
        })}
      </div>

      <div style={{ marginTop: 56 }}>
        <MiniHero
          id="engines"
          size="section"
          theme="skyline"
          kicker="BACKEND ENGINES"
          title="Internal engines"
        />
        <div className="intel-grid engine-grid" style={{ marginTop: 16 }}>
          {ENGINES.map((e) => (
            <div key={e.name} className="intel-item">
              <h2 className="engine-mark"><ModuleWordmark name={e.name} /></h2>
              <p>{e.desc}</p>
            </div>
          ))}
        </div>
        <div className="disclaimer-banner">
          <strong>Decision-Support &amp; Non-Reliance Notice:</strong> {NON_RELIANCE}
        </div>
      </div>
    </SubPage>
  );
}
