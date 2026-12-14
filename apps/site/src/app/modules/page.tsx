import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SubPage } from "@/components/SubPage";
import { MiniHero } from "@/components/MiniHero";
import { WithTm } from "@/components/Tm";
import { EngineCards } from "@/components/EngineCards";
import { ENGINES, MODULES, NON_RELIANCE, moduleSlug } from "@/config/landing";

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
          <span className="mh-note">Explore a module to see a preview.</span>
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
          // The card itself is not a link: only the button is. It opens the module page (/modules/<slug>), which has the
          // preview and the live demo.
          return (
            <article key={m.name} className="surface-card mod-card">
              <h2 className="mod-name"><WithTm text={m.name} /></h2>
              <p className="mod-desc">{m.desc}</p>
              <Link href={`/modules/${slug}`} className="mod-cta" aria-label={`Explore the ${m.name} module`}>Explore module</Link>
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
        <EngineCards />
        <div className="disclaimer-banner">
          <strong>Decision-Support &amp; Non-Reliance Notice</strong> {NON_RELIANCE}
        </div>
      </div>
    </SubPage>
  );
}
